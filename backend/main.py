from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Literal, Optional
from backend.app.models.history import (
    init_db, save_history, list_history, search_history,
    get_history_by_id, delete_history, HistoryItem
)
from backend.app.classifier.prompt_classifier import classify_prompt, ClassificationResult
from backend.app.generator.slot_extractor import extract_slots_build_spec, extract_slots_test_fix_loop
from backend.app.generator.template_renderer import render_build_spec, render_test_fix_loop
from backend.app.config import GROQ_API_KEY, GROQ_MODEL

app = FastAPI(title="Loop Prompt Generator API", version="2.0.0")

# Enable CORS for local development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Request / Response Models ────────────────────────────────────────────────

class ClassifyRequest(BaseModel):
    raw_prompt: str
    model: Optional[str] = None

class GenerateRequest(BaseModel):
    raw_prompt: str
    type: Literal["build_spec", "test_fix_loop", "ambiguous"]
    model: Optional[str] = None

class GenerateResponse(BaseModel):
    output: str

class SaveHistoryRequest(BaseModel):
    raw_prompt: str
    generated_output: str
    prompt_type: str

class OllamaModel(BaseModel):
    name: str
    size: Optional[int] = None
    modified_at: Optional[str] = None

class ModelsResponse(BaseModel):
    models: List[OllamaModel]

class HealthResponse(BaseModel):
    status: Literal["ok", "error"]
    groq_configured: bool
    message: str

# ─── Lifecycle ────────────────────────────────────────────────────────────────

@app.on_event("startup")
def on_startup():
    init_db()

# ─── Health ───────────────────────────────────────────────────────────────────

@app.get("/health", response_model=HealthResponse)
async def api_health():
    """Check if the backend is configured with Groq API key."""
    if GROQ_API_KEY:
        return HealthResponse(
            status="ok",
            groq_configured=True,
            message="Groq API is configured."
        )
    else:
        return HealthResponse(
            status="error",
            groq_configured=False,
            message="Groq API key is missing. Please set GROQ_API_KEY in .env"
        )

# ─── Models ───────────────────────────────────────────────────────────────────

@app.get("/models", response_model=ModelsResponse)
async def api_models():
    """List available Groq models."""
    return ModelsResponse(models=[
        OllamaModel(
            name=GROQ_MODEL,
            size=None,
            modified_at=None
        )
    ])




# ─── Classify ─────────────────────────────────────────────────────────────────

@app.post("/classify", response_model=ClassificationResult)
async def api_classify(req: ClassifyRequest):
    if not req.raw_prompt.strip():
        raise HTTPException(status_code=400, detail="raw_prompt cannot be empty")
    if len(req.raw_prompt) > 8000:
        raise HTTPException(status_code=400, detail="raw_prompt exceeds maximum length of 8000 characters")
    try:
        result = await classify_prompt(req.raw_prompt, model=req.model)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ─── Generate ─────────────────────────────────────────────────────────────────

@app.post("/generate", response_model=GenerateResponse)
async def api_generate(req: GenerateRequest):
    if not req.raw_prompt.strip():
        raise HTTPException(status_code=400, detail="raw_prompt cannot be empty")
    if len(req.raw_prompt) > 8000:
        raise HTTPException(status_code=400, detail="raw_prompt exceeds maximum length of 8000 characters")
    if req.type == "ambiguous":
        raise HTTPException(
            status_code=400,
            detail="Cannot generate for ambiguous type. Please select a specific template type."
        )
    try:
        if req.type == "build_spec":
            extracted_data = await extract_slots_build_spec(req.raw_prompt, model=req.model)
            output = render_build_spec(extracted_data)
        elif req.type == "test_fix_loop":
            extracted_data = await extract_slots_test_fix_loop(req.raw_prompt, model=req.model)
            output = render_test_fix_loop(extracted_data)
        else:
            raise HTTPException(status_code=400, detail=f"Invalid prompt type: {req.type}")
            
        return GenerateResponse(output=output)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ─── History ──────────────────────────────────────────────────────────────────

@app.post("/history", response_model=HistoryItem)
def api_save_history(req: SaveHistoryRequest):
    try:
        last_id = save_history(
            raw_prompt=req.raw_prompt,
            generated_output=req.generated_output,
            prompt_type=req.prompt_type
        )
        saved_item = get_history_by_id(last_id)
        if not saved_item:
            raise HTTPException(status_code=500, detail="Failed to retrieve saved history item")
        return saved_item
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/history", response_model=List[HistoryItem])
def api_list_history(q: Optional[str] = None):
    """List history. Pass ?q=search_term to filter."""
    try:
        if q and q.strip():
            return search_history(q.strip())
        return list_history()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/history/{item_id}", response_model=HistoryItem)
def api_get_history(item_id: int):
    try:
        item = get_history_by_id(item_id)
        if not item:
            raise HTTPException(status_code=404, detail="History item not found")
        return item
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.delete("/history/{item_id}")
def api_delete_history(item_id: int):
    """Delete a history item by ID."""
    try:
        deleted = delete_history(item_id)
        if not deleted:
            raise HTTPException(status_code=404, detail="History item not found")
        return {"message": f"History item {item_id} deleted successfully"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
