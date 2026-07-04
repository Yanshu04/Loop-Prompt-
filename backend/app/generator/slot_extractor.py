import json
from typing import List, Literal, Any, Annotated, Optional
from pydantic import BaseModel, Field, BeforeValidator
from backend.app.classifier.prompt_classifier import clean_json_string
from backend.app.generator.extraction_prompts import (
    BUILD_SPEC_EXTRACTION_PROMPT,
    TEST_FIX_LOOP_EXTRACTION_PROMPT
)
from backend.app.utils.groq_client import call_groq_api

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

def coerce_list_of_strings(v: Any) -> List[str]:
    if isinstance(v, list):
        return [str(item) for item in v]
    if isinstance(v, str):
        return [v]
    return []

CoercedStringList = Annotated[List[str], BeforeValidator(coerce_list_of_strings)]

class BuildSpecPhase(BaseModel):
    phase_name: str
    phase_description: str
    backend_tasks: CoercedStringList
    frontend_tasks: CoercedStringList
    files_to_create: CoercedStringList

class BuildSpecExtraction(BaseModel):
    project_name: str
    project_overview: str
    tech_stack: CoercedString
    folder_structure: CoercedString
    phases: List[BuildSpecPhase]
    constraints: CoercedString = ""
    success_criteria: CoercedString = ""
    security_notes: CoercedString = ""
    edge_cases: CoercedString = ""
    testing_strategy: CoercedString = ""

class TestFixLoopExtraction(BaseModel):
    project_name: str
    role_description: str
    boot_steps: CoercedString
    user_journey_steps: CoercedStringList
    environment_checks: CoercedString = ""
    regression_tests: CoercedString = ""

async def extract_slots_build_spec(raw_prompt: str, model: Optional[str] = None) -> BuildSpecExtraction:
    prompt = BUILD_SPEC_EXTRACTION_PROMPT.format(raw_prompt=raw_prompt)
    
    last_error = None
    for attempt in range(3):
        try:
            response_text = await call_groq_api(prompt)
            cleaned_text = clean_json_string(response_text)
            data = json.loads(cleaned_text)
            return BuildSpecExtraction(**data)
        except Exception as e:
            last_error = e
            continue
                
    raise ValueError(f"Failed to extract Build Spec slots after 3 attempts. Last error: {last_error}")

async def extract_slots_test_fix_loop(raw_prompt: str, model: Optional[str] = None) -> TestFixLoopExtraction:
    prompt = TEST_FIX_LOOP_EXTRACTION_PROMPT.format(raw_prompt=raw_prompt)
    
    last_error = None
    for attempt in range(3):
        try:
            response_text = await call_groq_api(prompt)
            cleaned_text = clean_json_string(response_text)
            data = json.loads(cleaned_text)
            return TestFixLoopExtraction(**data)
        except Exception as e:
            last_error = e
            continue
                
    raise ValueError(f"Failed to extract Test-Fix-Loop slots after 3 attempts. Last error: {last_error}")

