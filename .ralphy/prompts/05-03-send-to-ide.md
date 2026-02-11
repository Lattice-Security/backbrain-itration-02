# Task 5.3: Add "Send to IDE" Buttons

# ====================================

# Copy this prompt to a new chat session in your IDE.

## YOUR ROLE

You are a Ralph Agent implementing Task 5.3: Adding "Send to IDE" buttons in IssueList.

## PROJECT CONTEXT

**Goal:** Enable one-click export of issues to external IDEs.
**Location:** /home/v3idt/Documents/backbrain-itration-02
**Your Focus:** webview-ui/src/components/security/IssueList.tsx

## REQUIRED READING

Before making changes, read these files:

1. `.ralphy/AGENTS.md` - Codebase patterns
2. `.ralphy/progress.txt` - Prior findings (especially Phase 5)
3. `webview-ui/src/components/security/IssueList.tsx` - Issue list component
4. `src/services/security/ide-export.ts` - Export service

## YOUR TASK

**Add to IssueList.tsx:**

1. **Export Dropdown:**

    ```tsx
    <div className="flex gap-2">
    	<button
    		className="px-3 py-1 text-sm bg-vscode-button-background hover:bg-vscode-button-hoverBackground rounded"
    		onClick={() => setShowExportMenu(!showExportMenu)}>
    		Send to IDE ▼
    	</button>

    	{showExportMenu && (
    		<div className="absolute mt-8 bg-vscode-dropdown-background border border-vscode-dropdown-border rounded shadow-lg">
    			<button onClick={() => handleExport("cursor")}>Cursor</button>
    			<button onClick={() => handleExport("windsurf")}>Windsurf</button>
    			<button onClick={() => handleExport("cline")}>Cline</button>
    			<button onClick={() => handleExport("antigravity")}>Antigravity</button>
    		</div>
    	)}
    </div>
    ```

2. **Export Handler:**

    ```tsx
    const handleExport = async (ide: string) => {
    	const selectedIssues = issues.filter((i) => selectedIds.includes(i.id))

    	vscode.postMessage({
    		type: "exportToIDE",
    		ide: ide,
    		issueIds: selectedIds,
    	})

    	setShowExportMenu(false)
    }
    ```

3. **Bulk Actions Bar:**

    ```tsx
    {
    	selectedIds.length > 0 && (
    		<div className="sticky top-0 bg-vscode-editor-background border-b border-vscode-panel-border p-2 flex justify-between items-center">
    			<span className="text-sm text-vscode-descriptionForeground">
    				{selectedIds.length} issue(s) selected
    			</span>

    			<div className="flex gap-2">
    				<button onClick={handleExplain}>Explain</button>
    				<button onClick={handleFix}>Fix</button>
    				<button onClick={() => setShowExportMenu(true)}>Send to IDE</button>
    			</div>
    		</div>
    	)
    }
    ```

4. **IDE Icons (Optional):**
    ```tsx
    const ideIcons = {
    	cursor: "🎯",
    	windsurf: "🏄",
    	cline: "🤖",
    	antigravity: "🚀",
    }
    ```

## MESSAGE TYPES TO VERIFY

Ensure these are in `src/shared/WebviewMessage.ts`:

```typescript
// Webview → Extension
| { type: 'exportToIDE', ide: string, issueIds: string[] }

// Extension → Webview
| { type: 'exportComplete', ide: string, success: boolean }
```

## STYLING

Use existing VSCode theme variables:

```tsx
<div className="bg-vscode-dropdown-background border border-vscode-dropdown-border">
	<button className="w-full px-4 py-2 text-left hover:bg-vscode-list-hoverBackground">{ide}</button>
</div>
```

## DELIVERABLES

1. Updated `webview-ui/src/components/security/IssueList.tsx` with export UI
2. Updated message handlers in `src/core/Cline.ts`
3. Tests in `webview-ui/src/components/security/__tests__/IssueList.spec.tsx`

## WHEN DONE

Append to `.ralphy/progress.txt`:

```
## 2026-01-XX - Task: 5.3 Send to IDE Buttons
**Findings:**
- [list what you implemented]

**Learnings for future agents:**
- [any new patterns discovered]
```

---

**BEGIN TASK NOW**
