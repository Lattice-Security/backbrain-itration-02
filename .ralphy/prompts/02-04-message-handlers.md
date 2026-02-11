# Task 2.4: Wire Up Webview Message Handlers

# ============================================

# Copy this prompt to a new chat session in your IDE.

## YOUR ROLE

You are a Ralph Agent implementing Task 2.4: Wiring up webview message handlers for security actions.

## PROJECT CONTEXT

**Goal:** Connect security UI to extension backend with proper message handling.
**Location:** /home/v3idt/Documents/backbrain-itration-02
**Your Focus:** src/extension.ts and webview message handlers

## REQUIRED READING

Before making changes, read these files:

1. `.ralphy/AGENTS.md` - Codebase patterns
2. `.ralphy/progress.txt` - Prior findings (especially Phase 2)
3. `src/extension.ts` - Extension entry point
4. `src/core/Cline.ts` - Main agent class
5. `src/shared/WebviewMessage.ts` - Message types

## YOUR TASK

**Wire up message handlers for:**

1. **Security Scan Actions:**

    ```typescript
    // kilocode_change start
    case 'startSecurityScan':
      await this.handleSecurityScan(message.fullScan)
      break
    case 'stopSecurityScan':
      await this.handleStopScan()
      break
    // kilocode_change end
    ```

2. **Issue Actions:**

    ```typescript
    // kilocode_change start
    case 'fixIssues':
      await this.handleFixIssues(message.issueIds)
      break
    case 'explainIssue':
      await this.handleExplainIssue(message.issueId)
      break
    case 'navigateToIssue':
      await this.handleNavigateToIssue(message.filePath, message.line)
      break
    // kilocode_change end
    ```

3. **Chat Actions:**

    ```typescript
    // kilocode_change start
    case 'securityChatAction':
      await this.handleSecurityChatAction(message.action, message.issueIds)
      break
    // kilocode_change end
    ```

4. **Export Actions:**
    ```typescript
    // kilocode_change start
    case 'exportToIDE':
      await this.handleExportToIDE(message.format, message.issueIds)
      break
    // kilocode_change end
    ```

## IMPLEMENTATION PATTERN

Follow existing pattern in `src/core/Cline.ts`:

```typescript
// kilocode_change start
private async handleSecurityScan(fullScan?: boolean): Promise<void> {
  try {
    // Send progress update
    await this.postMessageToWebview({
      type: 'securityScanProgress',
      phase: 'starting',
      progress: 0
    })

    // TODO: Integrate with scan-state-manager (Phase 3)
    // For now, send mock data
    const mockIssues: SecurityIssue[] = [
      {
        id: '1',
        title: 'Missing authentication middleware',
        severity: 'high',
        filePath: 'src/routes/api.ts',
        line: 42,
        description: 'Route handler missing auth check',
        fixAvailable: true,
        category: 'auth'
      }
    ]

    await this.postMessageToWebview({
      type: 'securityIssues',
      issues: mockIssues
    })

    await this.postMessageToWebview({
      type: 'securityScanProgress',
      phase: 'complete',
      progress: 100
    })
  } catch (error) {
    console.error('Security scan failed:', error)
    await this.postMessageToWebview({
      type: 'error',
      message: 'Security scan failed'
    })
  }
}
// kilocode_change end
```

## MESSAGE TYPES TO VERIFY

Ensure these are in `src/shared/WebviewMessage.ts`:

```typescript
// Extension → Webview
type ExtensionMessage =
	| { type: "securityIssues"; issues: SecurityIssue[] }
	| { type: "securityScanProgress"; phase: string; progress: number }
	| { type: "error"; message: string }

// Webview → Extension
type WebviewMessage =
	| { type: "startSecurityScan"; fullScan?: boolean }
	| { type: "stopSecurityScan" }
	| { type: "fixIssues"; issueIds: string[] }
	| { type: "explainIssue"; issueId: string }
	| { type: "navigateToIssue"; filePath: string; line: number }
	| { type: "securityChatAction"; action: string; issueIds: string[] }
	| { type: "exportToIDE"; format: string; issueIds: string[] }
```

## DELIVERABLES

1. Updated `src/core/Cline.ts` with security message handlers (use kilocode_change markers)
2. Updated `src/shared/WebviewMessage.ts` with all security message types (use kilocode_change markers)
3. Mock data for testing UI (will be replaced in Phase 3)
4. Tests in `src/core/__tests__/security-handlers.spec.ts`

## TESTING

Test each handler:

```bash
cd src && pnpm test core/__tests__/security-handlers.spec.ts
```

## WHEN DONE

Append to `.ralphy/progress.txt`:

```
## 2026-01-XX - Task: 2.4 Message Handlers
**Findings:**
- [list what you implemented]

**Learnings for future agents:**
- [any new patterns discovered]
```

---

**BEGIN TASK NOW**
