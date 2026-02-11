# Task 2.3: Create SecurityChat Component

# =========================================

# Copy this prompt to a new chat session in your IDE.

## YOUR ROLE

You are a Ralph Agent implementing Task 2.3: Creating the SecurityChat component.

## PROJECT CONTEXT

**Goal:** Integrate chat interface within security panel for issue discussion/fixing.
**Location:** /home/v3idt/Documents/backbrain-itration-02
**Your Focus:** webview-ui/src/components/security/SecurityChat.tsx

## REQUIRED READING

Before making changes, read these files:

1. `.ralphy/AGENTS.md` - Codebase patterns
2. `.ralphy/progress.txt` - Prior findings
3. `webview-ui/src/components/chat/ChatView.tsx` - Existing chat component to reuse
4. `webview-ui/src/components/chat/ChatInput.tsx` - Chat input component
5. `webview-ui/src/context/ExtensionStateContext.tsx` - State management

## YOUR TASK

**Create SecurityChat.tsx with:**

1. **Component Structure:**

    - Reuse existing ChatView and ChatInput components
    - Add security-specific context (selected issues)
    - Show selected issue details above chat

2. **Features:**

    - Display selected issues in chat context
    - Quick actions: "Explain this issue", "Fix this issue", "Show similar issues"
    - Chat history specific to security context
    - Integration with existing Kilo Code chat backend

3. **Core Implementation:**

    ```tsx
    interface SecurityChatProps {
    	selectedIssues: SecurityIssue[]
    	onIssueAction: (action: string, issueIds: string[]) => void
    }

    const SecurityChat: React.FC<SecurityChatProps> = ({ selectedIssues, onIssueAction }) => {
    	const { messages, sendMessage } = useExtensionState()

    	const handleQuickAction = (action: string) => {
    		const issueIds = selectedIssues.map((i) => i.id)
    		onIssueAction(action, issueIds)
    	}

    	return (
    		<div className="flex flex-col h-full">
    			{/* Selected issues context */}
    			{selectedIssues.length > 0 && (
    				<div className="p-2 bg-vscode-editor-inactiveSelectionBackground">
    					<div className="text-sm text-vscode-descriptionForeground">
    						{selectedIssues.length} issue(s) selected
    					</div>
    					{/* Quick action buttons */}
    				</div>
    			)}

    			{/* Existing chat components */}
    			<ChatView messages={messages} />
    			<ChatInput onSend={sendMessage} />
    		</div>
    	)
    }
    ```

4. **Quick Actions:**
    - "Explain Selected" - Send prompt to explain security issues
    - "Fix Selected" - Send prompt to fix issues
    - "Show Code" - Navigate to issue location
    - "Find Similar" - Search for similar patterns

## MESSAGE TYPES TO ADD

In `src/shared/WebviewMessage.ts`, add:

```typescript
// kilocode_change start
| { type: 'securityChatAction', action: 'explain' | 'fix' | 'similar', issueIds: string[] }
// kilocode_change end
```

## STYLING REFERENCE

```tsx
// Quick action buttons
<div className="flex gap-2 mt-2">
	<button
		className="px-3 py-1 text-sm bg-vscode-button-background text-vscode-button-foreground hover:bg-vscode-button-hoverBackground rounded"
		onClick={() => handleQuickAction("explain")}>
		Explain
	</button>
	<button
		className="px-3 py-1 text-sm bg-vscode-button-background text-vscode-button-foreground hover:bg-vscode-button-hoverBackground rounded"
		onClick={() => handleQuickAction("fix")}>
		Fix
	</button>
</div>
```

## DELIVERABLES

1. New `webview-ui/src/components/security/SecurityChat.tsx`
2. Updated message types in `src/shared/WebviewMessage.ts`
3. Tests in `webview-ui/src/components/security/__tests__/SecurityChat.spec.tsx`

## WHEN DONE

Append to `.ralphy/progress.txt`:

```
## 2026-01-XX - Task: 2.3 SecurityChat Component
**Findings:**
- [list what you implemented]

**Learnings for future agents:**
- [any new patterns discovered]
```

---

**BEGIN TASK NOW**
