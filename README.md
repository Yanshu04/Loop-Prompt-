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
│   └── README.md
```

## Getting Started

To run the application, follow these steps to configure the Groq API.

### Prerequisites & Account Setup

1. **Create a Groq Developer Account**: Register at [console.groq.com](https://console.groq.com/).
2. **Generate an API Key**: Obtain your API key from the API keys section in the console.
3. **Configure Environment Variables**:
   Create a file named `.env` in the `backend/` directory:

   ```env
   GROQ_API_KEY=your_groq_api_key_here
   ```

*Note: The `.env` file is ignored by Git to prevent exposing credentials.*

---

## Running with Docker (Recommended)

Start the services with Docker Compose (which loads `backend/.env` automatically):

```bash
docker-compose up -d --build
```

This launches:
- **Frontend** on `http://localhost:5173` (or the configured port)
- **Backend** on `http://localhost:8000`

---

## Running Locally

If you prefer running services directly on your host machine:

### Prerequisites
- Python 3.10+
- Node.js 18+

### 1. Run the Backend
Navigate to the `backend` folder, install requirements, and start the FastAPI server:

```bash
# From the project root
pip install -r backend/requirements.txt
uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
```

The backend API will run on `http://localhost:8000`.

### 2. Run the Frontend
Navigate to the `frontend` folder, install dependencies, and start the Vite development server:

```bash
cd frontend
npm install
npm run dev
```

The frontend will run on `http://localhost:5173`.

---

## Features
- **Prompt Classification**: Uses Groq `llama-3.1-8b-instant` to automatically classify input prompts into either `Build Spec` (new builds) or `Test-Fix-Loop` (debugging / QA / testing).
- **Rate Limit Resilience**: Robustly handles the Groq free tier limit (30 RPM and token ceilings) using backend queuing/serialization (`asyncio.Semaphore(1)`), preemptive 2-second rate-limit delays when thresholds drop below 5, and exponential backoffs/retries.
- **Ambiguity Detection**: Handles low confidence scores (<60%) by enabling manual template selection.
- **Fixed Formatting**: Structuring is strictly defined by Python templates and filled via validated Pydantic JSON slot extraction, ensuring clean outputs without model hallucinations.
- **History Tracker**: Maintains a list of previous generations using a local SQLite database file, enabling instant lookup.

