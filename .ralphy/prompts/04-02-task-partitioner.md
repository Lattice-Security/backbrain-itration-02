# Task 4.2: Create Task Partitioner

# ==================================

# Copy this prompt to a new chat session in your IDE.

## YOUR ROLE

You are a Ralph Agent implementing Task 4.2: Creating the task partitioner.

## PROJECT CONTEXT

**Goal:** Order flow groups and partition tasks for Ralph Loop execution.
**Location:** /home/v3idt/Documents/backbrain-itration-02
**Your Focus:** src/services/security/task-partitioner.ts

## REQUIRED READING

Before making changes, read these files:

1. `.ralphy/AGENTS.md` - Codebase patterns
2. `.ralphy/progress.txt` - Prior findings (especially Phase 4)
3. `.ralphy/prd.yaml` - Flow groups and task definitions
4. `todo/scanner-architecture.md` - Section 6: Ralph Loop

## YOUR TASK

**Create task-partitioner.ts with:**

1. **Flow Group Ordering:**

    - Read flow groups from prd.yaml
    - Order by priority
    - Respect dependencies between flows

2. **Task Partitioning:**

    - Break flows into individual tasks
    - Identify task dependencies
    - Create execution order

3. **Core Methods:**

    ```typescript
    export class TaskPartitioner {
    	constructor(private prdPath: string) {}

    	async partition(): Promise<ExecutionPlan>

    	private loadFlowGroups(): FlowGroup[]
    	private orderFlows(flows: FlowGroup[]): FlowGroup[]
    	private extractTasks(flow: FlowGroup): Task[]
    	private resolveDependencies(tasks: Task[]): Task[]
    }
    ```

4. **Execution Plan Structure:**

    ```typescript
    interface ExecutionPlan {
    	flows: OrderedFlow[]
    	totalTasks: number
    	estimatedTime: string
    }

    interface OrderedFlow {
    	name: string
    	priority: number
    	tasks: Task[]
    	dependencies: string[] // Flow names this depends on
    }

    interface Task {
    	id: string
    	name: string
    	flowName: string
    	contextRequired: string[]
    	dependencies: string[] // Task IDs this depends on
    	estimatedTime: string
    }
    ```

5. **Dependency Resolution:**

    ```typescript
    // Example: Task 2.2 depends on 2.1
    private resolveDependencies(tasks: Task[]): Task[] {
      const ordered: Task[] = []
      const completed = new Set<string>()

      while (ordered.length < tasks.length) {
        for (const task of tasks) {
          if (completed.has(task.id)) continue

          const depsComplete = task.dependencies.every(dep => completed.has(dep))
          if (depsComplete) {
            ordered.push(task)
            completed.add(task.id)
          }
        }
      }

      return ordered
    }
    ```

## YAML PARSING

Use existing YAML parser:

```typescript
import * as yaml from 'js-yaml'
import * as fs from 'fs'

private loadFlowGroups(): FlowGroup[] {
  const content = fs.readFileSync(this.prdPath, 'utf8')
  const prd = yaml.load(content) as PRDConfig
  return prd.flows
}
```

## DELIVERABLES

1. New `src/services/security/task-partitioner.ts`
2. Types in `src/services/security/types.ts`
3. Tests in `src/services/security/__tests__/task-partitioner.spec.ts`

## TESTING

Test with .ralphy/prd.yaml:

```bash
cd src && pnpm test services/security/__tests__/task-partitioner.spec.ts
```

## WHEN DONE

Append to `.ralphy/progress.txt`:

```
## 2026-01-XX - Task: 4.2 Task Partitioner
**Findings:**
- [list what you implemented]
- [dependency resolution notes]

**Learnings for future agents:**
- [any new patterns discovered]
```

---

**BEGIN TASK NOW**
