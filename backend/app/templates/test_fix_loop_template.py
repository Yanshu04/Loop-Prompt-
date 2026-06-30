TEST_FIX_LOOP_TEMPLATE = """# {project_name} - Test-Fix-Loop Verification

## ROLE DESCRIPTION
{role_description}

---

## BOOT STEPS
{boot_steps}

---

## USER JOURNEY STEPS
{user_journey_steps}

---

## FIX PROTOCOL
{fix_protocol}

---

## REPORT FORMAT
{report_format}
"""

DEFAULT_FIX_PROTOCOL = """When a step fails:
1. Capture/Record the failure (terminal output, logs, or error messages).
2. Trace the root cause: examine imports, configuration, code syntax, and database states.
3. Formulate the fix: modify the file with complete, production-ready code.
4. Retest: execute the step again to verify the fix works before moving on."""

DEFAULT_REPORT_FORMAT = """At the end of each test loop run, provide a report containing:
1. Tested Items: A checklist of the user journey steps that were executed.
2. What Worked: Features and pages that loaded and behaved correctly.
3. What Broke / Root Cause: Detailed description of any errors encountered and how they occurred.
4. Fixes Applied: The exact code changes or configuration changes made.
5. Final Verdict: A pass/fail or readiness verdict for the project."""
