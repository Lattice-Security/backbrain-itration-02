# Task 5.2: Add Copy-to-Clipboard Export

# ========================================

# Copy this prompt to a new chat session in your IDE.

## YOUR ROLE

You are a Ralph Agent implementing Task 5.2: Adding copy-to-clipboard functionality.

## PROJECT CONTEXT

**Goal:** Enable copying security findings to clipboard with proper formatting.
**Location:** /home/v3idt/Documents/backbrain-itration-02
**Your Focus:** Enhance ide-export.ts with clipboard integration

## REQUIRED READING

Before making changes, read these files:

1. `.ralphy/AGENTS.md` - Codebase patterns
2. `.ralphy/progress.txt` - Prior findings (especially Phase 5)
3. `src/services/security/ide-export.ts` - Export service
4. VS Code API docs for clipboard

## YOUR TASK

**Enhance ide-export.ts with:**

1. **Clipboard Integration:**

    ```typescript
    import * as vscode from 'vscode'

    async copyToClipboard(content: string, format: 'cursor' | 'cline' | 'plain'): Promise<void> {
      await vscode.env.clipboard.writeText(content)

      vscode.window.showInformationMessage(
        `Copied ${format} format to clipboard`,
        'Open in IDE'
      ).then(selection => {
        if (selection === 'Open in IDE') {
          this.openInExternalIDE(format)
        }
      })
    }
    ```

2. **Format Selection:**

    - Auto-detect IDE from environment
    - Allow manual format selection
    - Remember user preference

3. **Notification Handling:**

    ```typescript
    private async showCopyNotification(format: string): Promise<void> {
      const action = await vscode.window.showInformationMessage(
        `Copied to clipboard (${format} format)`,
        'View', 'Dismiss'
      )

      if (action === 'View') {
        // Show preview of copied content
        this.showPreview()
      }
    }
    ```

4. **External IDE Detection:**

    ```typescript
    private detectExternalIDE(): string | null {
      // Check for Cursor
      if (process.env.CURSOR_PATH) return 'cursor'

      // Check for Windsurf
      if (process.env.WINDSURF_PATH) return 'windsurf'

      // Check for Cline
      if (fs.existsSync(path.join(os.homedir(), '.cline'))) return 'cline'

      return null
    }
    ```

## MESSAGE TYPES TO ADD

In `src/shared/WebviewMessage.ts`, add:

```typescript
// kilocode_change start
| { type: 'copyToClipboard', content: string, format: 'cursor' | 'cline' | 'plain' }
| { type: 'clipboardCopied', success: boolean }
// kilocode_change end
```

## WEBVIEW INTEGRATION

Add copy buttons to IssueList.tsx:

```tsx
<button
	className="px-3 py-1 text-sm bg-vscode-button-background hover:bg-vscode-button-hoverBackground rounded"
	onClick={() => handleCopy("cursor")}>
	Copy for Cursor
</button>
```

## DELIVERABLES

1. Enhanced `src/services/security/ide-export.ts` with clipboard methods
2. Updated message types in `src/shared/WebviewMessage.ts`
3. Updated `webview-ui/src/components/security/IssueList.tsx` with copy buttons
4. Tests in `src/services/security/__tests__/clipboard-export.spec.ts`

## WHEN DONE

Append to `.ralphy/progress.txt`:

```
## 2026-01-XX - Task: 5.2 Clipboard Export
**Findings:**
- [list what you implemented]

**Learnings for future agents:**
- [any new patterns discovered]
```

---

**BEGIN TASK NOW**
