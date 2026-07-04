from backend.app.templates.build_spec_template import (
    BUILD_SPEC_TEMPLATE,
    DEFAULT_RULES,
    DEFAULT_OUTPUT_FORMAT
)
from backend.app.templates.test_fix_loop_template import (
    TEST_FIX_LOOP_TEMPLATE,
    DEFAULT_FIX_PROTOCOL,
    DEFAULT_REPORT_FORMAT
)
from backend.app.generator.slot_extractor import BuildSpecExtraction, TestFixLoopExtraction

def render_build_spec(data: BuildSpecExtraction) -> str:
    # Format phases list into markdown
    formatted_phases_list = []
    for idx, phase in enumerate(data.phases, 1):
        backend_tasks_str = "\n".join(f"- {task}" for task in phase.backend_tasks)
        frontend_tasks_str = "\n".join(f"- {task}" for task in phase.frontend_tasks)
        files_str = "\n".join(f"- `{f}`" for f in phase.files_to_create)
        
        phase_md = f"""### {phase.phase_name}
**Description**: {phase.phase_description}

**Backend Tasks**:
{backend_tasks_str}

**Frontend Tasks**:
{frontend_tasks_str}

**Files to Create/Modify**:
{files_str}"""
        formatted_phases_list.append(phase_md)
        
    phases_content = "\n\n---\n\n".join(formatted_phases_list)

    def _or_default(val: str, fallback: str) -> str:
        return val.strip() if val and val.strip() else fallback

    return BUILD_SPEC_TEMPLATE.format(
        project_name=data.project_name,
        project_overview=data.project_overview,
        tech_stack=data.tech_stack,
        folder_structure=data.folder_structure,
        constraints=_or_default(data.constraints, "_No explicit constraints defined._"),
        success_criteria=_or_default(data.success_criteria, "_Success criteria not specified._"),
        security_notes=_or_default(data.security_notes, "_No specific security notes provided._"),
        edge_cases=_or_default(data.edge_cases, "_Edge cases not specified._"),
        testing_strategy=_or_default(data.testing_strategy, "_Testing strategy not specified._"),
        phases=phases_content,
        rules=DEFAULT_RULES,
        output_format=DEFAULT_OUTPUT_FORMAT
    )

def render_test_fix_loop(data: TestFixLoopExtraction) -> str:
    # Format user journey steps into numbered markdown list
    steps_content = "\n".join(f"{idx}. {step}" for idx, step in enumerate(data.user_journey_steps, 1))

    def _or_default(val: str, fallback: str) -> str:
        return val.strip() if val and val.strip() else fallback

    return TEST_FIX_LOOP_TEMPLATE.format(
        project_name=data.project_name,
        role_description=data.role_description,
        environment_checks=_or_default(data.environment_checks, "_No pre-flight checks specified._"),
        boot_steps=data.boot_steps,
        user_journey_steps=steps_content,
        fix_protocol=DEFAULT_FIX_PROTOCOL,
        regression_tests=_or_default(data.regression_tests, "_No regression tests specified._"),
        report_format=DEFAULT_REPORT_FORMAT
    )
