BUILD_SPEC_EXTRACTION_PROMPT = """You are a senior full-stack AI engineer. You will receive a raw, messy project idea/prompt.
Your job is to extract and infer the required slots to fill a structured Build Spec template.
Infer the tech stack and folder structure based on the project's domain (e.g. if it's a web app, use a modern React/FastAPI stack, if it's data science use Python/Pandas, etc.).
Break down the implementation into sequential, logical phases. You must create at least 5 phases and at most 13 phases based on complexity. Each phase must be concrete, with clear frontend/backend tasks and files to create. Do not use placeholders.

Raw prompt text:
---
{raw_prompt}
---

Output a valid JSON object ONLY. Do not wrap the output in markdown code blocks. The JSON must exactly match this schema:
{{
  "project_name": "A short, catchy name for the project",
  "project_overview": "Detailed description of the project, including goals, core features, and target user experience",
  "tech_stack": "List of core backend, frontend, database, and library technologies with versions or descriptions",
  "folder_structure": "A text representation of the folder structure (e.g. directory tree layout) matching the tech stack",
  "constraints": "List of known constraints, limitations, or explicit non-goals for this project (e.g. no authentication, no mobile support)",
  "success_criteria": "Measurable criteria that define when the project is complete and working correctly",
  "security_notes": "Security considerations relevant to this project (e.g. input validation, auth tokens, CORS, SQL injection prevention)",
  "edge_cases": "List of important edge cases and error scenarios the code must handle gracefully",
  "testing_strategy": "Testing approach: unit tests, integration tests, manual test plan, or end-to-end testing steps",
  "phases": [
    {{
      "phase_name": "Phase 1: ...",
      "phase_description": "A description of what is accomplished in this phase",
      "backend_tasks": [
        "Concrete task 1",
        "Concrete task 2"
      ],
      "frontend_tasks": [
        "Concrete task 1",
        "Concrete task 2"
      ],
      "files_to_create": [
        "full/path/to/file1.py",
        "full/path/to/file2.tsx"
      ]
    }}
  ]
}}
"""

TEST_FIX_LOOP_EXTRACTION_PROMPT = """You are a senior QA/testing full-stack AI engineer. You will receive a raw prompt describing an existing project/codebase that needs testing, debugging, or validation.
Your job is to extract and infer the required slots to fill a Test-Fix-Loop template.
Infer an appropriate testing persona (role description), how to boot/run the project, and realistic user journey steps based on the project description.

Raw prompt text:
---
{raw_prompt}
---

Output a valid JSON object ONLY. Do not wrap the output in markdown code blocks. The JSON must exactly match this schema:
{{
  "project_name": "Name of the project",
  "role_description": "The persona the AI agent should adopt (e.g., 'First-time user testing registration flow', 'QA automation engineer testing payment API')",
  "boot_steps": "Step-by-step instructions on how to install dependencies and run the existing project locally",
  "environment_checks": "Pre-flight checks to verify the environment is correctly set up before testing begins (e.g. check env vars, required services running, correct port bindings)",
  "user_journey_steps": [
    "Step 1: Description of what to do (e.g., Navigate to /login and verify form fields are visible)",
    "Step 2: Description of what to do next",
    "Step 3: Description of verification step"
  ],
  "regression_tests": "List of specific regression scenarios that should be re-tested after any fix is applied to ensure nothing was broken"
}}
"""
