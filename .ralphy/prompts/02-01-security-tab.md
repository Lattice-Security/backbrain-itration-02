# Task 2.1: Add Security Tab to App.tsx

# =======================================

# Copy this prompt to a new chat session in your IDE.

## YOUR ROLE

You are a Ralph Agent implementing Task 2.1: Adding a security tab to the main UI.

## PROJECT CONTEXT

**Goal:** Integrate BackBrain security scanning into Kilo Code extension.
**Location:** /home/v3idt/Documents/backbrain-itration-02
**Your Focus:** webview-ui/src/App.tsx

## REQUIRED READING

Before making changes, read these files:

1. `.ralphy/AGENTS.md` - Codebase patterns
2. `.ralphy/progress.txt` - Prior findings
3. `webview-ui/src/App.tsx` - Current UI structure
4. `webview-ui/src/components/chat/` - Existing chat components to reuse

## YOUR TASK

**Add a two-tab structure to App.tsx:**

1. **Security Panel Tab (Default)**

    - This will contain the issue list and security chat
    - Should be the first/default tab when extension opens

2. **Agentic Development Tab**
    - Move existing chat and task UI to this tab
    - Preserve all current functionality

**Technical Requirements:**

- Use existing component patterns from `webview-ui/src/components/ui/`
- Use Tailwind + VSCode CSS variables for styling
- Add tab state to React context if needed
- Ensure tab switching doesn't lose state

## STYLING REFERENCE

```tsx
// Use VSCode theming
<div className="bg-vscode-editor-background text-vscode-foreground">
	// Tab bar
	<div className="flex border-b border-vscode-panel-border">
		<button className="px-4 py-2 border-b-2 border-vscode-focusBorder">Security</button>
		<button className="px-4 py-2 border-b-2 border-transparent">Development</button>
	</div>
</div>
```

## DELIVERABLES

1. Modified `webview-ui/src/App.tsx` with tab navigation
2. Test that tabs switch correctly
3. Ensure no existing functionality is broken

## WHEN DONE

Append to `.ralphy/progress.txt`:

```
## 2026-01-XX - Task: 2.1 Add Security Tab
**Findings:**
- [list what you implemented]

**Learnings for future agents:**
- [any new patterns discovered]
```

---

**BEGIN TASK NOW**
