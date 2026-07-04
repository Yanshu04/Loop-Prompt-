import asyncio
import logging
from fastapi import HTTPException
import openai
from openai import AsyncOpenAI
from backend.app.config import GROQ_API_KEY, GROQ_BASE_URL, GROQ_MODEL

logger = logging.getLogger("groq_client")

# Create AsyncOpenAI client targeting Groq
client = AsyncOpenAI(api_key=GROQ_API_KEY, base_url=GROQ_BASE_URL)

# Semaphore to serialize all outgoing Groq calls to enforce max 1 concurrent request
_groq_semaphore = asyncio.Semaphore(1)

# Time until which we must delay preemptively (local event loop time)
_preemptive_delay_until = 0.0

async def call_groq_api(prompt: str) -> str:
    """
    Centralized wrapper to call Groq API.
    Serializes requests using a Semaphore(1), parses rate-limit remaining headers,
    enforces a preemptive 2s delay if limits drop below 5, and handles rate limits
    (HTTP 429) with exponential backoff and retry mechanism (up to 3 retries).
    """
    global _preemptive_delay_until

    async with _groq_semaphore:
        max_retries = 3
        for attempt in range(max_retries + 1):
            try:
                # Check preemptive delay before request
                now = asyncio.get_event_loop().time()
                if now < _preemptive_delay_until:
                    delay = _preemptive_delay_until - now
                    logger.info(f"Enforcing preemptive rate-limit delay of {delay:.2f} seconds before making call.")
                    await asyncio.sleep(delay)

                logger.info(f"Sending request to Groq API (attempt {attempt + 1}/{max_retries + 1})...")
                
                raw_response = await client.chat.completions.with_raw_response.create(
                    model=GROQ_MODEL,
                    messages=[{"role": "user", "content": prompt}],
                    timeout=20
                )
                
                completion = raw_response.parse()
                result = completion.choices[0].message.content
                
                # Parse rate limit headers
                headers = raw_response.headers
                try:
                    remaining_requests_str = headers.get("x-ratelimit-remaining-requests")
                    remaining_tokens_str = headers.get("x-ratelimit-remaining-tokens")
                    logger.info(f"Groq Rate Limits - Remaining Requests: {remaining_requests_str}, Remaining Tokens: {remaining_tokens_str}")
                    
                    # If remaining requests or tokens drop below 5, enforce a preemptive delay of 2s before the next call
                    now = asyncio.get_event_loop().time()
                    if remaining_requests_str is not None:
                        rem_req = int(remaining_requests_str)
                        if rem_req < 5:
                            logger.warning("Groq remaining requests < 5. Scheduling preemptive 2s delay for the next call.")
                            _preemptive_delay_until = max(_preemptive_delay_until, now + 2.0)
                            
                    if remaining_tokens_str is not None:
                        rem_tok = int(remaining_tokens_str)
                        if rem_tok < 5:
                            logger.warning("Groq remaining tokens < 5. Scheduling preemptive 2s delay for the next call.")
                            _preemptive_delay_until = max(_preemptive_delay_until, now + 2.0)
                except Exception as ex:
                    logger.error(f"Failed to parse Groq rate limit headers: {ex}")
                
                logger.info("Groq API request completed successfully.")
                return result

            except openai.RateLimitError as e:
                logger.warning(f"Rate limit hit (HTTP 429) on attempt {attempt + 1}: {str(e)}")
                if attempt < max_retries:
                    backoff = 2.0 * (2 ** attempt)  # 2s, 4s, 8s backoff
                    logger.info(f"Retrying in {backoff} seconds due to rate limit...")
                    await asyncio.sleep(backoff)
                else:
                    logger.error("Max retries exceeded for Groq Rate Limit.")
                    raise HTTPException(
                        status_code=429,
                        detail="Groq API rate limit exceeded. Please try again in a few seconds."
                    )
            except (openai.APITimeoutError, openai.APIConnectionError) as e:
                logger.warning(f"Network/timeout error on attempt {attempt + 1}: {str(e)}")
                if attempt < max_retries:
                    backoff = 1.5 * (2 ** attempt)
                    logger.info(f"Retrying in {backoff} seconds...")
                    await asyncio.sleep(backoff)
                else:
                    raise HTTPException(
                        status_code=504,
                        detail=f"Gateway Timeout/Connection error connecting to Groq API: {str(e)}"
                    )
            except openai.APIStatusError as e:
                logger.error(f"Groq API Status Error: {e.status_code} - {e.message}")
                detail_msg = f"Groq API error (HTTP {e.status_code}): {e.message}"
                raise HTTPException(status_code=e.status_code, detail=detail_msg)
            except Exception as e:
                logger.error(f"Unexpected error calling Groq API: {str(e)}")
                raise HTTPException(
                    status_code=500,
                    detail=f"An unexpected error occurred while calling the Groq API: {str(e)}"
                )
