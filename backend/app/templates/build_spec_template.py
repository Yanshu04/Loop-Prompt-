BUILD_SPEC_TEMPLATE = """# {project_name} - Build Specification

## PROJECT OVERVIEW
{project_overview}

---

## TECH STACK
{tech_stack}

---

## FOLDER STRUCTURE
{folder_structure}

---

## DEVELOPMENT PHASES
{phases}

---

## RULES
{rules}

---

## OUTPUT FORMAT PER PHASE
{output_format}
"""

DEFAULT_RULES = """- No placeholder code. Every function, component, and endpoint must be fully implemented.
- No TODO comments.
- Maintain documentation and code comments.
- Do not import missing libraries; ensure all required packages are specified and installed.
- Ensure type safety (TypeScript, Python typing) where applicable."""

DEFAULT_OUTPUT_FORMAT = """For each phase, the user will request permission to proceed or you should output:
1. List of all files created or modified, with full paths.
2. Complete, untruncated code for each file.
3. Terminal commands to run/install dependencies.
4. The confirmation message: "Phase N complete. Ready for Phase N+1." (replacing N with the current phase number)."""
