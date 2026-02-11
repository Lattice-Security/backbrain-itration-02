# Task 2.2: Create IssueList Component

# =====================================

# Copy this prompt to a new chat session in your IDE.

## YOUR ROLE

You are a Ralph Agent implementing Task 2.2: Creating the IssueList component.

## PROJECT CONTEXT

**Goal:** Display security findings with severity, filtering, and selection.
**Location:** /home/v3idt/Documents/backbrain-itration-02
**Your Focus:** webview-ui/src/components/security/IssueList.tsx

## REQUIRED READING

Before making changes, read these files:

1. `.ralphy/AGENTS.md` - Codebase patterns
2. `.ralphy/progress.txt` - Prior findings
3. `webview-ui/src/components/chat/ChatRow.tsx` - Pattern for list items
4. `webview-ui/src/components/ui/` - Common UI components
5. `src/shared/WebviewMessage.ts` - Message types to add

## YOUR TASK

**Create IssueList.tsx with:**

1. **Issue Data Types:**

    ```typescript
    interface SecurityIssue {
    	id: string
    	title: string
    	severity: "critical" | "high" | "medium" | "low" | "info"
    	filePath: string
    	line: number
    	description: string
    	fixAvailable: boolean
    	category: string // e.g., 'vibe-code', 'injection', 'auth'
    }
    ```

2. **List Features:**

    - Severity badge with color coding (red/orange/yellow/blue/gray)
    - File path and line number (clickable to navigate)
    - Checkbox for multi-select
    - Filter/sort by severity
    - Expandable detail view

3. **Selection Actions:**
    - "Fix Selected" button
    - "Explain Selected" button
    - "Dismiss Selected" button
    - Selected count indicator

## STYLING REFERENCE

```tsx
// Severity badge colors
const severityColors = {
	critical: "bg-red-600 text-white",
	high: "bg-orange-500 text-white",
	medium: "bg-yellow-500 text-black",
	low: "bg-blue-500 text-white",
	info: "bg-gray-500 text-white",
}
```

## MESSAGE TYPES TO ADD

In `src/shared/WebviewMessage.ts`, add:

```typescript
// kilocode_change start
| { type: 'securityIssues', issues: SecurityIssue[] }
| { type: 'fixIssues', issueIds: string[] }
| { type: 'explainIssue', issueId: string }
| { type: 'navigateToIssue', filePath: string, line: number }
// kilocode_change end
```

## DELIVERABLES

1. New `webview-ui/src/components/security/IssueList.tsx`
2. Updated message types in `src/shared/WebviewMessage.ts`
3. Types exported from `webview-ui/src/components/security/types.ts`

## WHEN DONE

Append to `.ralphy/progress.txt`:

```
## 2026-01-XX - Task: 2.2 IssueList Component
**Findings:**
- [list what you implemented]

**Learnings for future agents:**
- [any new patterns discovered]
```

---

**BEGIN TASK NOW**
