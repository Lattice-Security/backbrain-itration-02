# Task 4.4: Create Security Analyst Agent

# ========================================

# Copy this prompt to a new chat session in your IDE.

## YOUR ROLE

You are a Ralph Agent implementing Task 4.4: Creating the security analyst agent interface.

## PROJECT CONTEXT

**Goal:** Agent interface for security analysis tasks within Ralph Loop.
**Location:** /home/v3idt/Documents/backbrain-itration-02
**Your Focus:** src/services/security/security-analyst.ts

## REQUIRED READING

Before making changes, read these files:

1. `.ralphy/AGENTS.md` - Codebase patterns
2. `.ralphy/progress.txt` - Prior findings (especially Phase 4)
3. `src/api/providers/` - AI provider integration
4. `src/core/tools/` - Available tools for agents
5. `todo/scanner-architecture.md` - Section 7: Security Analyst

## YOUR TASK

**Create security-analyst.ts with:**

1. **Agent Interface:**

    - Receive task + curated context
    - Analyze code for security issues
    - Return structured findings
    - Identify new patterns

2. **Core Methods:**

    ```typescript
    export class SecurityAnalyst {
    	constructor(private options: SecurityAnalystOptions) {}

    	async analyze(task: AnalysisTask): Promise<AnalysisResult>

    	private buildPrompt(task: AnalysisTask): string
    	private parseFindings(response: string): Finding[]
    	private extractPatterns(findings: Finding[]): Pattern[]
    }
    ```

3. **Analysis Prompt Template:**

    ```
    You are a security analyst reviewing code.

    Context:
    {curatedContext}

    Task:
    {taskDescription}

    Files to analyze:
    {fileContents}

    Analyze for:
    1. Security vulnerabilities
    2. Vibe-code issues (AI-generated code problems)
    3. Missing security controls
    4. Configuration issues

    For each finding, provide:
    - Severity (critical/high/medium/low)
    - Description
    - Location (file:line)
    - Recommended fix
    - Pattern (if new)

    Format as JSON.
    ```

4. **Finding Structure:**

    ```typescript
    interface Finding {
    	id: string
    	severity: "critical" | "high" | "medium" | "low"
    	title: string
    	description: string
    	filePath: string
    	line: number
    	category: string
    	fix?: string
    	pattern?: string
    	confidence: number
    }
    ```

5. **Pattern Extraction:**

    ```typescript
    private extractPatterns(findings: Finding[]): Pattern[] {
      const patterns: Pattern[] = []

      for (const finding of findings) {
        if (finding.pattern && finding.confidence > 0.8) {
          patterns.push({
            name: finding.pattern,
            description: finding.description,
            examples: [finding.filePath],
            severity: finding.severity
          })
        }
      }

      return patterns
    }
    ```

## INTEGRATION WITH TOOLS

Use existing Kilo Code tools:

```typescript
import { ReadFileTool } from "../../core/tools/ReadFile"
import { GrepSearchTool } from "../../core/tools/GrepSearch"

// Read file for analysis
const content = await this.readFileTool.execute({ path: filePath })

// Search for patterns
const results = await this.grepSearchTool.execute({
	query: "password\\s*=",
	includePattern: "**/*.ts",
})
```

## DELIVERABLES

1. New `src/services/security/security-analyst.ts`
2. Types in `src/services/security/types.ts`
3. Tests in `src/services/security/__tests__/security-analyst.spec.ts`

## WHEN DONE

Append to `.ralphy/progress.txt`:

```
## 2026-01-XX - Task: 4.4 Security Analyst
**Findings:**
- [list what you implemented]

**Learnings for future agents:**
- [any new patterns discovered]
```

---

**BEGIN TASK NOW**
