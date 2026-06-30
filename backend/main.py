import os
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Literal, Optional
from backend.app.models.history import init_db, save_history, list_history, get_history_by_id, HistoryItem
from backend.app.classifier.prompt_classifier import classify_prompt, ClassificationResult
from backend.app.generator.slot_extractor import extract_slots_build_spec, extract_slots_test_fix_loop
from backend.app.generator.template_renderer import render_build_spec, render_test_fix_loop

app = FastAPI(title="Loop Prompt Generator API")

# Enable CORS for local development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class ClassifyRequest(BaseModel):
    raw_prompt: str

class GenerateRequest(BaseModel):
    raw_prompt: str
    type: Literal["build_spec", "test_fix_loop", "ambiguous"]

class GenerateResponse(BaseModel):
    output: str

class SaveHistoryRequest(BaseModel):
    raw_prompt: str
    generated_output: str
    prompt_type: str

@app.on_event("startup")
def on_startup():
    init_db()

@app.post("/classify", response_model=ClassificationResult)
async def api_classify(req: ClassifyRequest):
    if not req.raw_prompt.strip():
        raise HTTPException(status_code=400, detail="raw_prompt cannot be empty")
    try:
        result = await classify_prompt(req.raw_prompt)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/generate", response_model=GenerateResponse)
async def api_generate(req: GenerateRequest):
    if not req.raw_prompt.strip():
        raise HTTPException(status_code=400, detail="raw_prompt cannot be empty")
    
    if req.type == "ambiguous":
        raise HTTPException(status_code=400, detail="Cannot generate loop prompt for ambiguous classification type. Please specify a type.")

    try:
        if req.type == "build_spec":
            extracted_data = await extract_slots_build_spec(req.raw_prompt)
            output = render_build_spec(extracted_data)
        elif req.type == "test_fix_loop":
            extracted_data = await extract_slots_test_fix_loop(req.raw_prompt)
            output = render_test_fix_loop(extracted_data)
        else:
            raise HTTPException(status_code=400, detail=f"Invalid prompt type: {req.type}")
            
        return GenerateResponse(output=output)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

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
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/history", response_model=List[HistoryItem])
def api_list_history():
    try:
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
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
