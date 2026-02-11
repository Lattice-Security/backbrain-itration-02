# Task 5.1: Create IDE Export Service

# ====================================

# Copy this prompt to a new chat session in your IDE.

## YOUR ROLE

You are a Ralph Agent implementing Task 5.1: Creating the IDE export service.

## PROJECT CONTEXT

**Goal:** Format security findings for export to external IDEs and agentic tools.
**Location:** /home/v3idt/Documents/backbrain-itration-02
**Your Focus:** src/services/security/ide-export.ts

## REQUIRED READING

Before making changes, read these files:

1. `.ralphy/AGENTS.md` - Codebase patterns
2. `.ralphy/progress.txt` - Prior findings
3. `src/services/security/types.ts` - SecurityIssue types
4. Look at Cursor's `.cursorrules` format for reference

## YOUR TASK

**Create ide-export.ts with:**

1. **Export Formats:**

    - Cursor/Antigravity/Windsurf (markdown prompt)
    - Cline/Roo Code/Kilo Code (JSON with context)
    - Plain text (for clipboard)

2. **Core Methods:**

    ```typescript
    export class IdeExportService {
    	// Format single issue for explanation
    	formatExplanation(issue: SecurityIssue): ExportFormat

    	// Format single issue for fix request
    	formatFixRequest(issue: SecurityIssue): ExportFormat

    	// Format multiple issues for batch fix
    	formatBatchFix(issues: SecurityIssue[]): ExportFormat

    	// Copy to clipboard
    	copyToClipboard(content: string): Promise<void>
    }

    interface ExportFormat {
    	cursor: string // Markdown prompt for Cursor
    	cline: string // JSON for Cline-style tools
    	plain: string // Plain text
    }
    ```

3. **Prompt Templates:**

    **Explanation Template (Cursor/Antigravity):**

    ```markdown
    ## Security Issue Explanation Request

    **Issue:** [title]
    **Severity:** [severity]
    **Location:** [file:line]

    **Description:**
    [description]

    Please explain:

    1. Why is this a security concern?
    2. What is the potential impact?
    3. What is the recommended fix?
    ```

    **Fix Template (Cursor/Antigravity):**

    ```markdown
    ## Security Issue Fix Request

    **Issue:** [title]
    **Severity:** [severity]
    **Location:** [file:line]

    **Description:**
    [description]

    Please fix this security issue. After fixing:

    1. Explain what you changed
    2. Verify the fix doesn't break existing functionality
    ```

    **Cline/Kilo Format:**

    ```json
    {
      "task": "fix_security_issue",
      "context": {
        "issues": [...],
        "codebasePatterns": "...",
        "relevantFiles": [...]
      }
    }
    ```

4. **Clipboard Integration:**
    - Use VS Code API: `vscode.env.clipboard.writeText()`
    - Show notification after copy

## DELIVERABLES

1. New `src/services/security/ide-export.ts`
2. Tests in `src/services/security/__tests__/ide-export.spec.ts`
3. Add webview message handlers for export buttons

## WHEN DONE

Append to `.ralphy/progress.txt`:

```
## 2026-01-XX - Task: 5.1 IDE Export Service
**Findings:**
- [list what you implemented]

**Learnings for future agents:**
- [any new patterns discovered]
```

---

**BEGIN TASK NOW**
