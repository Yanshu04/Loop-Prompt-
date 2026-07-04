import sqlite3
import os
from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime

# DATABASE_URL is automatically set by Render or Railway when connecting PostgreSQL
DATABASE_URL = os.getenv("DATABASE_URL")

# Check if we should use PostgreSQL
IS_POSTGRES = DATABASE_URL is not None and (
    DATABASE_URL.startswith("postgres://") or DATABASE_URL.startswith("postgresql://")
)

class HistoryItem(BaseModel):
    id: Optional[int] = None
    raw_prompt: str
    generated_output: str
    prompt_type: str
    timestamp: Optional[str] = None

def get_db_connection():
    if IS_POSTGRES:
        import psycopg2
        # Render database URLs sometimes start with postgres:// which is standard,
        # but Python's newer client libraries are fully compatible.
        return psycopg2.connect(DATABASE_URL)
    else:
        DB_PATH = os.getenv("DATABASE_PATH", "history.db")
        conn = sqlite3.connect(DB_PATH)
        conn.row_factory = sqlite3.Row
        return conn

def get_cursor(conn):
    if IS_POSTGRES:
        import psycopg2.extras
        # Use RealDictCursor to access database row values by column name as dictionaries
        return conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor)
    else:
        return conn.cursor()

def get_placeholder(sql: str) -> str:
    """Replaces SQLite '?' with PostgreSQL '%s' placeholders if in Postgres mode."""
    if IS_POSTGRES:
        return sql.replace("?", "%s")
    return sql

def serialize_timestamp(val) -> Optional[str]:
    """Coerces both string and datetime values into standard ISO string format."""
    if val is None:
        return None
    if isinstance(val, datetime):
        return val.isoformat()
    return str(val)

def init_db():
    conn = get_db_connection()
    cursor = get_cursor(conn)
    if IS_POSTGRES:
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS history (
                id SERIAL PRIMARY KEY,
                raw_prompt TEXT NOT NULL,
                generated_output TEXT NOT NULL,
                prompt_type TEXT NOT NULL,
                timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
    else:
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
    cursor = get_cursor(conn)
    if IS_POSTGRES:
        sql = "INSERT INTO history (raw_prompt, generated_output, prompt_type) VALUES (%s, %s, %s) RETURNING id"
        cursor.execute(sql, (raw_prompt, generated_output, prompt_type))
        last_id = cursor.fetchone()["id"]
    else:
        sql = "INSERT INTO history (raw_prompt, generated_output, prompt_type) VALUES (?, ?, ?)"
        cursor.execute(sql, (raw_prompt, generated_output, prompt_type))
        last_id = cursor.lastrowid
    conn.commit()
    conn.close()
    return last_id

def list_history() -> List[HistoryItem]:
    conn = get_db_connection()
    cursor = get_cursor(conn)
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
            timestamp=serialize_timestamp(row["timestamp"])
        ))
    return items

def search_history(query: str) -> List[HistoryItem]:
    conn = get_db_connection()
    cursor = get_cursor(conn)
    like_query = f"%{query}%"
    sql = get_placeholder(
        """SELECT id, raw_prompt, generated_output, prompt_type, timestamp
           FROM history
           WHERE raw_prompt LIKE ? OR generated_output LIKE ?
           ORDER BY timestamp DESC"""
    )
    cursor.execute(sql, (like_query, like_query))
    rows = cursor.fetchall()
    conn.close()

    items = []
    for row in rows:
        items.append(HistoryItem(
            id=row["id"],
            raw_prompt=row["raw_prompt"],
            generated_output=row["generated_output"],
            prompt_type=row["prompt_type"],
            timestamp=serialize_timestamp(row["timestamp"])
        ))
    return items

def get_history_by_id(item_id: int) -> Optional[HistoryItem]:
    conn = get_db_connection()
    cursor = get_cursor(conn)
    sql = get_placeholder("SELECT id, raw_prompt, generated_output, prompt_type, timestamp FROM history WHERE id = ?")
    cursor.execute(sql, (item_id,))
    row = cursor.fetchone()
    conn.close()
    
    if row:
        return HistoryItem(
            id=row["id"],
            raw_prompt=row["raw_prompt"],
            generated_output=row["generated_output"],
            prompt_type=row["prompt_type"],
            timestamp=serialize_timestamp(row["timestamp"])
        )
    return None

def delete_history(item_id: int) -> bool:
    conn = get_db_connection()
    cursor = get_cursor(conn)
    sql = get_placeholder("DELETE FROM history WHERE id = ?")
    cursor.execute(sql, (item_id,))
    conn.commit()
    deleted = cursor.rowcount > 0
    conn.close()
    return deleted
