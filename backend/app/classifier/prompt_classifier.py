import json
from pydantic import BaseModel, Field
from typing import Literal, Optional
from backend.app.classifier.classify_prompt import CLASSIFY_PROMPT_TEMPLATE
from backend.app.utils.groq_client import call_groq_api

class ClassificationRaw(BaseModel):
    type: Literal["build_spec", "test_fix_loop"]
    confidence: int = Field(ge=0, le=100)
    reasoning: str

class ClassificationResult(BaseModel):
    type: Literal["build_spec", "test_fix_loop", "ambiguous"]
    confidence: int
    reasoning: str

def clean_json_string(raw_content: str) -> str:
    """Strip markdown fences and extract the first valid JSON object."""
    content = raw_content.strip()
    # Remove markdown code blocks
    if content.startswith("```"):
        first_newline = content.find("\n")
        if first_newline != -1:
            content = content[first_newline:].strip()
        if content.endswith("```"):
            content = content[:-3].strip()
    # Attempt to find first { ... } block in case the model adds preamble text
    start = content.find("{")
    end = content.rfind("}")
    if start != -1 and end != -1 and end > start:
        content = content[start:end + 1]
    return content

async def classify_prompt(raw_prompt: str, model: Optional[str] = None) -> ClassificationResult:
    prompt = CLASSIFY_PROMPT_TEMPLATE.format(raw_prompt=raw_prompt)
    
    response_text = await call_groq_api(prompt)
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

