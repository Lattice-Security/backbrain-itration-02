# Ralph/Ralphy Agent Prompts

This directory contains task-specific prompts for the BackBrain Security Integration project.

## Prompt Structure

Each prompt follows this format:

1. **Role Definition** - What agent is doing
2. **Project Context** - Goal and location
3. **Required Reading** - Files to read before starting
4. **Task Details** - Specific implementation requirements
5. **Code Examples** - Patterns and templates
6. **Deliverables** - What to create
7. **Testing** - How to verify
8. **Progress Update** - Template for progress.txt

## Available Prompts

### Master Prompt

- `00-master-prompt.md` - Start each session with this (replace [TASK_ID])

### Phase 1: Infrastructure (✅ Complete)

- Task 1.1: PRD.yaml ✅
- Task 1.2: AGENTS.md ✅
- Task 1.3: Prompts ✅

### Phase 2: Security Panel UI

- `02-01-security-tab.md` - Add security tab to App.tsx
- `02-02-issue-list.md` - Create IssueList component
- `02-03-security-chat.md` - Create SecurityChat component
- `02-04-message-handlers.md` - Wire up webview message handlers

### Phase 3: Scan Engine Core

- `03-01-scan-state.md` - Create scan-state-manager.ts
- `03-02-product-profiler.md` - Create product-profiler.ts
- `03-03-threat-modeler.md` - Create threat-modeler.ts
- `03-04-config-scanner.md` - Create config-rules-scanner.ts

### Phase 4: Ralph Loop Implementation

- `04-01-context-curator.md` - Create context-curator.ts
- `04-02-task-partitioner.md` - Create task-partitioner.ts
- `04-03-ralph-loop.md` - Create ralph-loop.ts
- `04-04-security-analyst.md` - Create security-analyst.ts

### Phase 5: IDE Export Integration

- `05-01-ide-export.md` - Create ide-export.ts
- `05-02-clipboard-export.md` - Add copy-to-clipboard
- `05-03-send-to-ide.md` - Add "Send to IDE" buttons

## Usage

1. **Start a new session:**

    - Copy `00-master-prompt.md` to your IDE chat
    - Replace `[TASK_ID]` with the task you're working on (e.g., "2.1")

2. **Use task-specific prompt:**

    - Copy the corresponding prompt file (e.g., `02-01-security-tab.md`)
    - Follow the instructions in order

3. **Update progress:**
    - Append findings to `.ralphy/progress.txt`
    - Update `.ralphy/AGENTS.md` if you discover new patterns

## Prompt Conventions

- **Required Reading**: Always read AGENTS.md and progress.txt first
- **kilocode_change markers**: Use when modifying shared code
- **Testing**: Run tests from inside correct workspace directory
- **Progress**: Always update progress.txt when done
