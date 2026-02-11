# Task 4.3: Create Ralph Loop Orchestrator

# =========================================

# Copy this prompt to a new chat session in your IDE.

## YOUR ROLE

You are a Ralph Agent implementing Task 4.3: Creating the Ralph Loop orchestrator.

## PROJECT CONTEXT

**Goal:** Orchestrate iterative security analysis with fresh agents per task.
**Location:** /home/v3idt/Documents/backbrain-itration-02
**Your Focus:** src/services/security/ralph-loop.ts

## REQUIRED READING

Before making changes, read these files:

1. `.ralphy/AGENTS.md` - Codebase patterns
2. `.ralphy/progress.txt` - Prior findings (especially Phase 4)
3. `packages/agent-runtime/` - Agent spawning infrastructure
4. `src/services/security/context-curator.ts` - Context curation
5. `src/services/security/task-partitioner.ts` - Task ordering
6. `todo/scanner-architecture.md` - Section 6: Ralph Loop

## YOUR TASK

**Create ralph-loop.ts with:**

1. **Loop Orchestration:**

    ```
    For each task in execution plan:
    ├── Curate context (via ContextCurator)
    ├── Spawn fresh agent (via agent-runtime)
    ├── Send task + context to agent
    ├── Collect findings
    ├── Update progress.txt
    └── Update AGENTS.md if new patterns found
    ```

2. **Core Methods:**

    ```typescript
    export class RalphLoop {
    	constructor(private options: RalphLoopOptions) {}

    	async run(): Promise<RalphLoopResult>

    	private async executeTask(task: Task): Promise<TaskResult>
    	private async spawnAgent(task: Task, context: CuratedContext): Promise<Agent>
    	private async collectFindings(agent: Agent): Promise<Finding[]>
    	private async updateProgress(task: Task, findings: Finding[]): Promise<void>
    	private async updateAgentsMd(patterns: Pattern[]): Promise<void>
    }
    ```

3. **Agent Spawning:**

    ```typescript
    import { fork } from 'child_process'

    private async spawnAgent(task: Task, context: CuratedContext): Promise<Agent> {
      const agent = fork(
        require.resolve('@kilocode/agent-runtime/process'),
        [],
        {
          env: {
            AGENT_CONFIG: JSON.stringify({
              workspace: this.options.cwd,
              providerSettings: this.options.providerSettings,
              mode: 'code',
              autoApprove: false,
              context: context
            })
          },
          stdio: ['pipe', 'pipe', 'pipe', 'ipc']
        }
      )

      return new Promise((resolve, reject) => {
        agent.on('message', (msg) => {
          if (msg.type === 'ready') {
            resolve(agent)
          }
        })
        agent.on('error', reject)
      })
    }
    ```

4. **Progress Tracking:**
    ```typescript
    private async updateProgress(task: Task, findings: Finding[]): Promise<void> {
      const entry = `
    ```

## ${new Date().toISOString().split('T')[0]} - Task: ${task.id} ${task.name}

**Findings:**
${findings.map(f => `- [${f.severity}] ${f.description}`).join('\n')}

**Learnings for future agents:**
${findings.filter(f => f.pattern).map(f => `- ${f.pattern}`).join('\n')}
`
await fs.appendFile(this.options.progressFile, entry)
}

````

## TYPE DEFINITIONS

```typescript
interface RalphLoopOptions {
cwd: string
progressFile: string
agentsFile: string
providerSettings: ProviderSettings
maxIterations?: number
}

interface RalphLoopResult {
tasksCompleted: number
totalFindings: number
patterns: Pattern[]
duration: number
}

interface TaskResult {
task: Task
findings: Finding[]
patterns: Pattern[]
duration: number
success: boolean
}
````

## DELIVERABLES

1. New `src/services/security/ralph-loop.ts`
2. Types in `src/services/security/types.ts`
3. Tests in `src/services/security/__tests__/ralph-loop.spec.ts`

## WHEN DONE

Append to `.ralphy/progress.txt`:

```
## 2026-01-XX - Task: 4.3 Ralph Loop
**Findings:**
- [list what you implemented]

**Learnings for future agents:**
- [any new patterns discovered]
```

---

**BEGIN TASK NOW**
