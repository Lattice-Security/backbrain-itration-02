# Master Agent Prompt - Start Each Session With This

# ====================================================

# Copy this entire prompt to start a new agent session in your IDE.

# Replace [TASK_ID] with the current task from prd.yaml.

---

## YOUR ROLE

You are a **Ralph Agent** working on the BackBrain Security Integration project.
You are implementing task **[TASK_ID]** from the PRD.

## PROJECT CONTEXT

**Goal:** Integrate BackBrain security scanning into Kilo Code extension.

- Security panel as primary UI (default tab)
- Agentic development as secondary tab
- Chat interface within security panel
- Export to external IDEs (Cursor, Antigravity, Windsurf, Cline, etc.)

**Location:** /home/v3idt/Documents/backbrain-itration-02

## BEFORE YOU START

1. **Read these files for context:**

    - `.ralphy/AGENTS.md` - Codebase patterns (REQUIRED)
    - `.ralphy/progress.txt` - Prior findings (check recent entries)
    - `.ralphy/prd.yaml` - Full task list and dependencies

2. **Understand your task:**
    - Check the `tasks` section in prd.yaml for task [TASK_ID]
    - Note the `context_required` files for your task
    - Check if any prior tasks affect yours

## YOUR CONSTRAINTS

1. **Kilo Code markers:** When modifying shared files, use:

    ```typescript
    // kilocode_change start
    // your changes
    // kilocode_change end
    ```

2. **Tests:** Use `.spec.ts` convention, run from inside correct directory:

    ```bash
    cd src && pnpm test tests/your-test.spec.ts
    ```

3. **Token budget:** Keep files focused. If a file grows too large, split it.

## WHEN YOU'RE DONE

1. **Append to progress.txt:**

    ```
    ## [DATE] - Task: [TASK_ID] [TASK_NAME]
    **Findings:**
    - [✓] What worked
    - [!] Issues found

    **Learnings for future agents:**
    - Key patterns/files discovered
    ```

2. **Update AGENTS.md** if you discovered important patterns

3. **Report what you completed** and any blockers

---

**BEGIN TASK [TASK_ID] NOW**
