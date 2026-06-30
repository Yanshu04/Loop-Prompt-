# Loop Prompt Generator

A production-ready web application that takes messy, raw user ideas/prompts and converts them into structured Loop Engineering prompts to drive AI coding agents.

## Project Structure
```
loop-prompt-generator/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   └── hooks/
│   ├── package.json
│   └── tailwind.config.ts
│
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── classifier/
│   │   ├── templates/
│   │   ├── generator/
│   │   └── models/
│   ├── main.py
│   └── requirements.txt
│
├── docker-compose.yml
└── README.md
```

---

## Getting Started: Docker (Recommended)

To run the entire stack inside Docker, follow these steps:

### 1. Start Containers
Build and run the Docker containers in the background:
```bash
docker-compose up -d --build
```
This launches:
- **Frontend** on `http://localhost:3000`
- **Backend** on `http://localhost:8000`
- **Ollama** on `http://localhost:11434`

### 2. Download LLM Model
Pull the required model (`qwen2.5:1.5b`) into the local Ollama container:
```bash
docker exec -it ollama ollama pull qwen2.5:1.5b
```

---

## Getting Started: Local Installation

If you prefer to run the services directly on your host machine:

### Prerequisites
- Python 3.10+
- Node.js 18+
- [Ollama](https://ollama.com/) installed and running on your host machine.

### 1. Setup Ollama Model
From your terminal, download the local LLM:
```bash
ollama pull qwen2.5:1.5b
```

### 2. Run the Backend
Navigate to the `backend` folder, install requirements, and start the FastAPI dev server:
```bash
# From loop-prompt-generator directory
pip install -r backend/requirements.txt
uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
```
The backend API will run on `http://localhost:8000`.

### 3. Run the Frontend
Navigate to the `frontend` folder, install dependencies, and start the Vite development server:
```bash
cd frontend
npm install
npm run dev
```
The frontend will run on `http://localhost:3000`.

---

## Features
- **Prompt Classification**: Uses a local qwen2.5:1.5b model to automatically classify input prompts into either `Build Spec` (new builds) or `Test-Fix-Loop` (debugging / QA / testing).
- **Ambiguity Detection**: Handles low confidence scores (<60%) by enabling manual template selection.
- **Fixed Formatting**: Structuring is strictly defined by Python templates and filled via validated Pydantic JSON slot extraction, ensuring clean outputs without model hallucinations.
- **History Tracker**: Maintains a list of previous generations using a local SQLite database file, enabling instant lookup.
