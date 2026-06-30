import os
import json
import httpx
from pydantic import BaseModel, Field
from typing import Literal
from backend.app.classifier.classify_prompt import CLASSIFY_PROMPT_TEMPLATE

OLLAMA_HOST = os.getenv("OLLAMA_HOST", "http://localhost:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "qwen2.5:1.5b")

class ClassificationRaw(BaseModel):
    type: Literal["build_spec", "test_fix_loop"]
    confidence: int = Field(ge=0, le=100)
    reasoning: str

class ClassificationResult(BaseModel):
    type: Literal["build_spec", "test_fix_loop", "ambiguous"]
    confidence: int
    reasoning: str

def clean_json_string(raw_content: str) -> str:
    # Remove markdown code blocks if the LLM wrapped the response in them
    content = raw_content.strip()
    if content.startswith("```"):
        # Remove starting ```json or ```
        first_newline = content.find("\n")
        if first_newline != -1:
            content = content[first_newline:].strip()
        if content.endswith("```"):
            content = content[:-3].strip()
    return content

async def classify_prompt(raw_prompt: str) -> ClassificationResult:
    prompt = CLASSIFY_PROMPT_TEMPLATE.format(raw_prompt=raw_prompt)
    url = f"{OLLAMA_HOST}/api/generate"
    
    payload = {
        "model": OLLAMA_MODEL,
        "prompt": prompt,
        "stream": False,
        "options": {
            "temperature": 0.0
        }
    }
    
    # We will try up to 2 times in case of JSON parse failure
    last_error = None
    for attempt in range(2):
        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                response = await client.post(url, json=payload)
                response.raise_for_status()
                result_json = response.json()
                response_text = result_json.get("response", "").strip()
                
                cleaned_text = clean_json_string(response_text)
                data = json.loads(cleaned_text)
                
                # Validate with Pydantic
                raw_result = ClassificationRaw(**data)
                
                # Check confidence threshold
                final_type = raw_result.type
                if raw_result.confidence < 60:
                    final_type = "ambiguous"
                    
                return ClassificationResult(
                    type=final_type,
                    confidence=raw_result.confidence,
                    reasoning=raw_result.reasoning
                )
        except Exception as e:
            last_error = e
            if attempt == 0:
                # On first failure, retry
                continue
                
    # If we get here, both attempts failed. Fail loudly.
    raise ValueError(f"Failed to classify prompt using Ollama model {OLLAMA_MODEL} after 2 attempts. Error: {last_error}")
