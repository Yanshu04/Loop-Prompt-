import sqlite3
import os
from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime

DB_PATH = os.getenv("DATABASE_PATH", "history.db")

class HistoryItem(BaseModel):
    id: Optional[int] = None
    raw_prompt: str
    generated_output: str
    prompt_type: str
    timestamp: Optional[str] = None

def get_db_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            raw_prompt TEXT NOT NULL,
            generated_output TEXT NOT NULL,
            prompt_type TEXT NOT NULL,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)
    conn.commit()
    conn.close()

def save_history(raw_prompt: str, generated_output: str, prompt_type: str) -> int:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO history (raw_prompt, generated_output, prompt_type) VALUES (?, ?, ?)",
        (raw_prompt, generated_output, prompt_type)
    )
    conn.commit()
    last_id = cursor.lastrowid
    conn.close()
    return last_id

def list_history() -> List[HistoryItem]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT id, raw_prompt, generated_output, prompt_type, timestamp FROM history ORDER BY timestamp DESC")
    rows = cursor.fetchall()
    conn.close()
    
    items = []
    for row in rows:
        items.append(HistoryItem(
            id=row["id"],
            raw_prompt=row["raw_prompt"],
            generated_output=row["generated_output"],
            prompt_type=row["prompt_type"],
            timestamp=row["timestamp"]
        ))
    return items

def get_history_by_id(item_id: int) -> Optional[HistoryItem]:
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT id, raw_prompt, generated_output, prompt_type, timestamp FROM history WHERE id = ?", (item_id,))
    row = cursor.fetchone()
    conn.close()
    
    if row:
        return HistoryItem(
            id=row["id"],
            raw_prompt=row["raw_prompt"],
            generated_output=row["generated_output"],
            prompt_type=row["prompt_type"],
            timestamp=row["timestamp"]
        )
    return None
