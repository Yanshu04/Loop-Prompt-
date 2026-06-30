import os
import json
import httpx
from typing import List, Literal, Any, Annotated
from pydantic import BaseModel, Field, BeforeValidator
from backend.app.classifier.prompt_classifier import clean_json_string
from backend.app.generator.extraction_prompts import (
    BUILD_SPEC_EXTRACTION_PROMPT,
    TEST_FIX_LOOP_EXTRACTION_PROMPT
)

OLLAMA_HOST = os.getenv("OLLAMA_HOST", "http://localhost:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "qwen2.5:1.5b")

def coerce_to_string(v: Any) -> str:
    if isinstance(v, str):
        return v
    if isinstance(v, list):
        return "\n".join(f"- {item}" for item in v)
    if isinstance(v, dict):
        try:
            lines = []
            for key, val in v.items():
                if isinstance(val, list):
                    val_str = ", ".join(str(x) for x in val)
                elif isinstance(val, dict):
                    val_str = json.dumps(val)
                else:
                    val_str = str(val)
                lines.append(f"- {key}: {val_str}")
            return "\n".join(lines)
        except Exception:
            try:
                return json.dumps(v, indent=2)
            except Exception:
                return str(v)
    return str(v)

CoercedString = Annotated[str, BeforeValidator(coerce_to_string)]

class BuildSpecPhase(BaseModel):
    phase_name: str
    phase_description: str
    backend_tasks: List[str]
    frontend_tasks: List[str]
    files_to_create: List[str]

class BuildSpecExtraction(BaseModel):
    project_name: str
    project_overview: str
    tech_stack: CoercedString
    folder_structure: CoercedString
    phases: List[BuildSpecPhase]

class TestFixLoopExtraction(BaseModel):
    project_name: str
    role_description: str
    boot_steps: CoercedString
    user_journey_steps: List[str]

async def extract_slots_build_spec(raw_prompt: str) -> BuildSpecExtraction:
    prompt = BUILD_SPEC_EXTRACTION_PROMPT.format(raw_prompt=raw_prompt)
    url = f"{OLLAMA_HOST}/api/generate"
    
    payload = {
        "model": OLLAMA_MODEL,
        "prompt": prompt,
        "stream": False,
        "options": {
            "temperature": 0.2
        }
    }
    
    last_error = None
    for attempt in range(2):
        try:
            async with httpx.AsyncClient(timeout=90.0) as client:
                response = await client.post(url, json=payload)
                response.raise_for_status()
                result_json = response.json()
                response_text = result_json.get("response", "").strip()
                
                cleaned_text = clean_json_string(response_text)
                data = json.loads(cleaned_text)
                
                # Validate with Pydantic
                return BuildSpecExtraction(**data)
        except Exception as e:
            last_error = e
            if attempt == 0:
                continue
                
    raise ValueError(f"Failed to extract slots for Build Spec after 2 attempts. Error: {last_error}")

async def extract_slots_test_fix_loop(raw_prompt: str) -> TestFixLoopExtraction:
    prompt = TEST_FIX_LOOP_EXTRACTION_PROMPT.format(raw_prompt=raw_prompt)
    url = f"{OLLAMA_HOST}/api/generate"
    
    payload = {
        "model": OLLAMA_MODEL,
        "prompt": prompt,
        "stream": False,
        "options": {
            "temperature": 0.2
        }
    }
    
    last_error = None
    for attempt in range(2):
        try:
            async with httpx.AsyncClient(timeout=90.0) as client:
                response = await client.post(url, json=payload)
                response.raise_for_status()
                result_json = response.json()
                response_text = result_json.get("response", "").strip()
                
                cleaned_text = clean_json_string(response_text)
                data = json.loads(cleaned_text)
                
                # Validate with Pydantic
                return TestFixLoopExtraction(**data)
        except Exception as e:
            last_error = e
            if attempt == 0:
                continue
                
    raise ValueError(f"Failed to extract slots for Test-Fix-Loop after 2 attempts. Error: {last_error}")
