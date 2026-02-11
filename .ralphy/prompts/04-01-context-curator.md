# Task 4.1: Create Context Curator

# =================================

# Copy this prompt to a new chat session in your IDE.

## YOUR ROLE

You are a Ralph Agent implementing Task 4.1: Creating the context curator.

## PROJECT CONTEXT

**Goal:** Smart context selection for fresh agents with token budget enforcement.
**Location:** /home/v3idt/Documents/backbrain-itration-02
**Your Focus:** src/services/security/context-curator.ts

## REQUIRED READING

Before making changes, read these files:

1. `.ralphy/AGENTS.md` - Codebase patterns
2. `.ralphy/progress.txt` - Prior findings (especially Phase 3)
3. `todo/scanner-architecture.md` - Section 4: Context Curator
4. `src/api/providers/` - How Kilo Code handles tokens

## YOUR TASK

**Create context-curator.ts with:**

1. **Context Selection Logic:**

    ```
    INPUT:
    ├── progress.txt (full file)
    ├── Current task info (which file, which flow)
    ├── All prior findings
    └── Token budget limit

    OUTPUT (Curated Context):
    ├── ALWAYS: Codebase Patterns section from progress.txt
    ├── ALWAYS: Current flow's checklist items
    ├── ALWAYS: Vibe-code examples for current file type
    ├── SELECTIVE: Prior findings relevant to current task
    └── CONTROLLED: Stays within token budget
    ```

2. **Relevance Scoring:**

    - If current task imports file X → include findings from X (high relevance)
    - If current task is in same flow → include flow findings (medium)
    - If prior task found related pattern → include pattern (low)

3. **Core Methods:**

    ```typescript
    export class ContextCurator {
    	constructor(private options: ContextCuratorOptions) {}

    	async curate(task: TaskInfo): Promise<CuratedContext>
    	private calculateRelevance(finding: Finding, task: TaskInfo): number
    	private enforceTokenBudget(items: ContextItem[]): ContextItem[]
    }
    ```

4. **Token Counting:**
    - Use simple heuristic: ~4 chars per token
    - Or integrate with existing tokenizer in Kilo Code

## REFERENCE ARCHITECTURE

From `todo/scanner-architecture.md`:

```
LOGIC:
├── If current task imports file X → include findings from X
├── If current task is in same flow → include flow findings
├── If prior task found related pattern → include pattern
└── Prioritize by relevance score, trim if over budget
```

## TYPE DEFINITIONS

```typescript
interface ContextCuratorOptions {
	progressFile: string // Path to progress.txt
	agentsFile: string // Path to AGENTS.md
	maxTokens: number // Token budget
}

interface CuratedContext {
	codebasePatterns: string // From AGENTS.md
	flowChecklist: string[] // Current flow items
	vibeCodeExamples: string // Relevant examples
	priorFindings: Finding[] // Relevant findings
	totalTokens: number // Actual token count
}

interface TaskInfo {
	id: string
	flowName: string
	filePath: string
	imports: string[] // Files this task's file imports
}
```

## DELIVERABLES

1. New `src/services/security/context-curator.ts`
2. Tests in `src/services/security/__tests__/context-curator.spec.ts`

## WHEN DONE

Append to `.ralphy/progress.txt`:

```
## 2026-01-XX - Task: 4.1 Context Curator
**Findings:**
- [list what you implemented]

**Learnings for future agents:**
- [any new patterns discovered]
```

---

**BEGIN TASK NOW**
