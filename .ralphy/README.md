# Ralph/Ralphy Loop Infrastructure

This folder contains the multi-agent coordination infrastructure for developing
the BackBrain Security Integration into Kilo Code.

---

## Option 1: Real Ralphy CLI (If Available)

If you have Claude Code or the Ralphy CLI installed:

```bash
# Navigate to project root
cd /home/v3idt/Documents/backbrain-itration-02

# Run in interactive mode (pauses after each task)
ralphy run --config .ralphy/config.yaml --mode interactive

# Run a specific task
ralphy run --task 2.1

# Run all remaining tasks
ralphy run --mode auto

# Check status
ralphy status
```

**Config:** Edit `.ralphy/config.yaml` for model settings, token budgets, etc.

---

## Option 2: Manual Simulation (No CLI Access)

For each development session:

1. **Open a new chat** in your IDE (Antigravity, Cursor, OpenCode, Kilo Code CLI)
2. **Copy the appropriate prompt** from `prompts/`
3. **Let the agent complete** the task
4. **Append findings** to `progress.txt`
5. **Update patterns** in `AGENTS.md` if new ones are discovered
6. **Continue** to next task

---

## File Structure

```
.ralphy/
├── README.md          # This file
├── config.yaml        # CLI configuration (for Option 1)
├── prd.yaml           # Master task list with flow groups and priorities
├── AGENTS.md          # Codebase patterns (evolves over time)
├── progress.txt       # Append-only findings log
└── prompts/           # Ready-to-copy prompts
    ├── 00-master-prompt.md      # Generic template
    ├── 02-01-security-tab.md    # Add security tab to UI
    ├── 02-02-issue-list.md      # Create IssueList component
    ├── 03-01-scan-state.md      # Create scan state manager
    ├── 04-01-context-curator.md # Create context curator
    └── 05-01-ide-export.md      # Create IDE export service
```

## Workflow Order

Execute tasks in this order (respects dependencies):

### Phase 1: Setup (✅ Complete)

- [x] 1.1 Create PRD.yaml
- [x] 1.2 Create AGENTS.md
- [x] 1.3 Create prompts

### Phase 2: Security Panel UI

- [ ] 2.1 Add security tab to App.tsx → `02-01-security-tab.md`
- [ ] 2.2 Create IssueList component → `02-02-issue-list.md`
- [ ] 2.3 Create SecurityChat component (use existing chat as reference)

### Phase 3: Scan Engine Core

- [ ] 3.1 Create scan-state-manager.ts → `03-01-scan-state.md`
- [ ] 3.2 Create product-profiler.ts
- [ ] 3.3 Create threat-modeler.ts

### Phase 4: Ralph Loop

- [ ] 4.1 Create context-curator.ts → `04-01-context-curator.md`
- [ ] 4.2 Create ralph-loop.ts
- [ ] 4.3 Create security-analyst.ts

### Phase 5: IDE Export

- [ ] 5.1 Create ide-export.ts → `05-01-ide-export.md`

## Why This Works

The Ralph/Ralphy methodology achieves better results by:

1. **Fresh agents** - Each session starts with curated context, no context rot
2. **Accumulated learning** - Findings persist in progress.txt
3. **Pattern discovery** - AGENTS.md grows with codebase knowledge
4. **Focused tasks** - Each agent handles one manageable piece
5. **Token efficiency** - Context is curated, not everything dumped

## After Each Session

**Append to progress.txt:**

```
## 2026-XX-XX - Task: [Task ID] [Task Name]
**Findings:**
- [✓] What worked
- [!] Issues/blockers

**Learnings for future agents:**
- New patterns discovered
- Key files to reference
```

**Update AGENTS.md if you discovered:**

- New file locations
- New patterns or conventions
- Common gotchas
