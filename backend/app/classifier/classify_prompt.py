CLASSIFY_PROMPT_TEMPLATE = """You are a senior full-stack AI engineer. Your task is to classify a raw user prompt into one of two categories:
1. "build_spec" - If the user is proposing a new project, feature, or app to build from scratch (e.g., "I want to build a...", "create an app that...", "build a website for...").
2. "test_fix_loop" - If the user is referring to an existing codebase, repository, or project that they want to test, debug, verify, or fix (e.g., "test my existing project", "check if my login works", "verify my app", "fix errors in my script").

Raw prompt text from the user:
---
{raw_prompt}
---

You must respond with a valid JSON object ONLY. Do not wrap the JSON in markdown code blocks. Do not add any introductory or concluding text. The output must be directly parseable as JSON.

JSON schema:
{{
  "type": "build_spec" or "test_fix_loop",
  "confidence": <integer from 0 to 100>,
  "reasoning": "<short explanation of your classification>"
}}
"""
