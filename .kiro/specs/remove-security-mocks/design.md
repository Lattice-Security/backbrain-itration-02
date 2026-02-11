# Design: Remove Security Feature Mock Implementations

## Overview

This document provides the technical design for removing all mock implementations from the security feature and wiring the UI components to the fully functional backend services.

## Architecture

### Current Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     SecurityPanel (UI)                       │
│  - Mock data (hardcoded issues)                             │
│  - setTimeout simulation                                     │
│  - console.log instead of real actions                       │
└─────────────────────────────────────────────────────────────┘
                              ❌ No connection
┌─────────────────────────────────────────────────────────────┐
│                  SecurityService (Backend)                   │
│  - Fully implemented                                         │
│  - ScanOrchestrator ready                                    │
│  - Message handlers wired up                                 │
└─────────────────────────────────────────────────────────────┘
```

### Target Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     SecurityPanel (UI)                       │
│  - vscode.postMessage() for all actions                     │
│  - window.addEventListener() for responses                   │
│  - Real state management                                     │
└──────────────────┬──────────────────────────────────────────┘
                   │ WebView Message Protocol
                   ↓
┌─────────────────────────────────────────────────────────────┐
│            webviewMessageHandler (Router)                    │
│  - Routes security messages to SecurityService              │
└──────────────────┬──────────────────────────────────────────┘
                   │
                   ↓
┌─────────────────────────────────────────────────────────────┐
│                  SecurityService (Backend)                   │
│  - Handles all security operations                          │
│  - Orchestrates scans                                        │
│  - Manages state                                             │
└──────────────────┬──────────────────────────────────────────┘
                   │
                   ↓
┌─────────────────────────────────────────────────────────────┐
│                  ScanOrchestrator                            │
│  - 7-phase scan pipeline                                     │
│  - Real file analysis                                        │
│  - Issue detection                                           │
└─────────────────────────────────────────────────────────────┘
```

## Component Design

### 1. SecurityPanel Component

#### State Management

```typescript
interface SecurityPanelState {
	issues: SecurityIssue[]
	selectedIssueIds: Set<string>
	isScanning: boolean
	scanProgress: ScanProgress | null
	showFormatMenu: boolean
	notification: Notification | null
	error: string | null
}

interface ScanProgress {
	phase: ScanPhase
	progress: number
	message: string
}

interface Notification {
	type: "success" | "error" | "info"
	message: string
}
```

#### Message Handlers

**Outgoing Messages (UI → Extension):**

```typescript
// Start scan
vscode.postMessage({
  type: "startSecurityScan",
  fullScan: boolean
})

// Get existing issues
vscode.postMessage({
  type: "getSecurityIssues"
})

// Navigate to issue
vscode.postMessage({
  type: "navigateToSecurityIssue",
  issueId: string
})

// Select issues (for context)
vscode.postMessage({
  type: "selectSecurityIssues",
  issueIds: string[]
})

// Export issues
vscode.postMessage({
  type: "exportSecurityIssues",
  issueIds: string[],
  exportFormat: ExportFormat
})

// Copy to clipboard
vscode.postMessage({
  type: "copySecurityIssuesToClipboard",
  payload: {
    format: ExportFormat,
    issues: SecurityIssue[]
  }
})
```

**Incoming Messages (Extension → UI):**

```typescript
// Scan complete
{
  type: "securityScanComplete",
  scanResult: {
    issues: SecurityIssue[],
    duration: number,
    filesScanned: number,
    timestamp: number
  }
}

// Scan error
{
  type: "securityScanError",
  error: string
}

// Scan progress
{
  type: "securityScanProgress",
  scanProgress: {
    phase: ScanPhase,
    progress: number,
    message: string
  }
}

// Issues response
{
  type: "securityIssuesResponse",
  securityIssues: SecurityIssue[]
}

// Clipboard success
{
  type: "securityClipboardCopySuccess",
  format: string,
  detectedIde?: { detected: boolean, name: string }
}

// Clipboard error
{
  type: "securityClipboardCopyError",
  error: string
}
```

#### Implementation Changes

**Remove (lines 88-138):**

```typescript
// DELETE THIS ENTIRE BLOCK
const handleStartScan = useCallback(() => {
	setIsScanning(true)
	console.log("Start scan clicked")

	// TODO: Send message to extension to start scan
	// For now, simulate scan with mock data
	setTimeout(() => {
		const mockIssues: SecurityIssue[] = [
			// ... hardcoded mock data
		]
		setIssues(mockIssues)
		setIsScanning(false)
	}, 2000)
}, [])
```

**Replace with:**

```typescript
const handleStartScan = useCallback((fullScan: boolean = false) => {
	setIsScanning(true)
	setScanProgress(null)
	setError(null)

	vscode.postMessage({
		type: "startSecurityScan",
		fullScan,
	})
}, [])
```

**Add message listener:**

```typescript
useEffect(() => {
	const handleMessage = (event: MessageEvent) => {
		const message = event.data

		switch (message.type) {
			case "securityScanComplete":
				setIssues(message.scanResult.issues)
				setIsScanning(false)
				setScanProgress(null)
				setNotification({
					type: "success",
					message: `Scan complete: ${message.scanResult.issues.length} issues found`,
				})
				break

			case "securityScanError":
				setIsScanning(false)
				setScanProgress(null)
				setError(message.error)
				setNotification({
					type: "error",
					message: `Scan failed: ${message.error}`,
				})
				break

			case "securityScanProgress":
				setScanProgress(message.scanProgress)
				break

			case "securityIssuesResponse":
				setIssues(message.securityIssues)
				break

			case "securityClipboardCopySuccess":
				// ... existing clipboard handling
				break

			case "securityClipboardCopyError":
				// ... existing clipboard handling
				break
		}
	}

	window.addEventListener("message", handleMessage)
	return () => window.removeEventListener("message", handleMessage)
}, [])
```

**Add initial load:**

```typescript
useEffect(() => {
	// Load existing issues on mount
	vscode.postMessage({ type: "getSecurityIssues" })
}, [])
```

**Update issue click handler:**

```typescript
const handleIssueClick = useCallback((issue: SecurityIssue) => {
	vscode.postMessage({
		type: "navigateToSecurityIssue",
		issueId: issue.id,
	})
}, [])
```

**Update issue selection:**

```typescript
const handleIssueSelect = useCallback((issueIds: string[]) => {
	setSelectedIssueIds(new Set(issueIds))

	// Notify backend of selection for context
	vscode.postMessage({
		type: "selectSecurityIssues",
		issueIds,
	})
}, [])
```

### 2. SecurityChat Component

#### Integration with Main Chat

The SecurityChat component should integrate with the existing Kilo Code chat infrastructure rather than implementing its own chat system.

**Fix Selected Implementation:**

```typescript
const handleFixSelected = useCallback(() => {
	if (selectedIssues.length === 0) return

	// Format issues for AI context
	const issuesContext = selectedIssues
		.map(
			(issue) =>
				`### ${issue.severity.toUpperCase()}: ${issue.title}
**File:** ${issue.file}:${issue.line}
**Type:** ${issue.type}
**CWE:** ${issue.cwe}
**Description:** ${issue.description}
**Suggestion:** ${issue.fixSuggestion || "No suggestion available"}`,
		)
		.join("\n\n")

	const prompt = `I need help fixing the following security issues:

${issuesContext}

Please analyze these issues and provide fixes for each one.`

	// Send to main chat
	vscode.postMessage({
		type: "newTask",
		text: prompt,
	})

	onFixSelected?.()
}, [selectedIssues, onFixSelected])
```

**Explain Implementation:**

```typescript
const handleExplain = useCallback(() => {
	if (selectedIssues.length === 0) return

	const issuesContext = selectedIssues
		.map((issue) => `- **${issue.title}** (${issue.type}, ${issue.cwe}) in ${issue.file}:${issue.line}`)
		.join("\n")

	const prompt = `Please explain the following security issues in detail:

${issuesContext}

For each issue, explain:
1. What the vulnerability is
2. Why it's dangerous
3. How it could be exploited
4. Best practices to prevent it`

	vscode.postMessage({
		type: "newTask",
		text: prompt,
	})

	onExplain?.()
}, [selectedIssues, onExplain])
```

**Export Implementation:**

```typescript
const handleExport = useCallback(() => {
	if (selectedIssues.length === 0) return

	vscode.postMessage({
		type: "exportSecurityIssues",
		issueIds: selectedIssues.map((i) => i.id),
		exportFormat: "kilocode-cli", // or let user choose
	})

	onExport?.()
}, [selectedIssues, onExport])
```

**Chat Message Sending:**

```typescript
const handleSendMessage = useCallback(() => {
	if (!chatInput.trim()) return

	// Format security context
	const issuesContext = selectedIssues.map((issue) => `- ${issue.title} (${issue.file}:${issue.line})`).join("\n")

	const contextualPrompt = `${chatInput}

**Security Context:**
${issuesContext}`

	vscode.postMessage({
		type: "newTask",
		text: contextualPrompt,
	})

	setChatInput("")
}, [chatInput, selectedIssues])
```

### 3. Backend Updates

#### SecurityService Changes

**Implement handleSelectIssues:**

```typescript
private handleSelectIssues(issueIds: string[]): WebviewMessage | undefined {
  // Store selected issues for context
  this.selectedIssueIds = issueIds

  // Could return confirmation or undefined
  return undefined
}
```

**Implement handleExportIssues:**

```typescript
private async handleExportIssues(issueIds: string[], format: ExportFormat): Promise<WebviewMessage> {
  try {
    const issuesToExport = issueIds.length > 0
      ? this.currentIssues.filter(i => issueIds.includes(i.id))
      : this.currentIssues

    if (issuesToExport.length === 0) {
      return {
        type: "securityScanError",
        error: "No issues to export"
      }
    }

    // Use existing IDE export utilities
    const { formatIssuesForIDE } = await import("./ide-export")
    const formatted = formatIssuesForIDE(issuesToExport, format)

    // Copy to clipboard
    await vscode.env.clipboard.writeText(formatted)

    return {
      type: "securityClipboardCopySuccess",
      format,
      detectedIde: { detected: false, name: format }
    }
  } catch (error) {
    return {
      type: "securityClipboardCopyError",
      error: error instanceof Error ? error.message : "Export failed"
    }
  }
}
```

#### ScanOrchestrator Changes

**Track checklist verification:**

```typescript
private buildResult(
  issues: SecurityIssue[],
  productProfile: ProductProfile,
  checklist: SecurityChecklist,
  startTime: number,
  filesScanned: number,
): ExtendedScanResult {
  const duration = Date.now() - startTime

  // Calculate verified checklist items
  const verifiedItems = checklist.categories.reduce((count, category) => {
    return count + category.checks.filter(check => {
      // Check if any issue addresses this check
      return issues.some(issue =>
        issue.type === check.name ||
        issue.cwe === check.cwe
      )
    }).length
  }, 0)

  const verificationReport: VerificationReport = {
    totalIssues: issues.length,
    criticalIssues: issues.filter((i) => i.severity === "critical").length,
    highIssues: issues.filter((i) => i.severity === "high").length,
    mediumIssues: issues.filter((i) => i.severity === "medium").length,
    lowIssues: issues.filter((i) => i.severity === "low").length,
    filesScanned,
    checklistItemsVerified: verifiedItems,
    checklistItemsTotal: checklist.totalChecks,
  }

  return {
    issues,
    productProfile,
    checklist,
    verificationReport,
    duration,
    filesScanned,
    timestamp: Date.now(),
  }
}
```

## UI/UX Enhancements

### Progress Indicator

Add a progress bar during scanning:

```typescript
{isScanning && scanProgress && (
  <div className="px-4 py-2 bg-vscode-editor-background border-b border-vscode-panel-border">
    <div className="flex items-center justify-between mb-1">
      <span className="text-xs text-vscode-descriptionForeground">
        {scanProgress.phase}: {scanProgress.message}
      </span>
      <span className="text-xs text-vscode-descriptionForeground">
        {scanProgress.progress}%
      </span>
    </div>
    <div className="w-full bg-vscode-progressBar-background rounded-full h-1.5">
      <div
        className="bg-vscode-progressBar-foreground h-1.5 rounded-full transition-all duration-300"
        style={{ width: `${scanProgress.progress}%` }}
      />
    </div>
  </div>
)}
```

### Error Display

Add error banner:

```typescript
{error && (
  <div className="px-4 py-2 bg-red-600 text-white flex items-center justify-between">
    <span className="text-sm">{error}</span>
    <button
      onClick={() => setError(null)}
      className="p-1 hover:bg-red-700 rounded">
      <X size={14} />
    </button>
  </div>
)}
```

### Full Scan Option

Add full scan button:

```typescript
<button
  className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-vscode-button-foreground bg-vscode-button-secondaryBackground hover:bg-vscode-button-secondaryHoverBackground rounded disabled:opacity-50"
  onClick={() => handleStartScan(true)}
  disabled={isScanning}
  title="Scan all files (ignores change detection)">
  <Play size={14} />
  Full Scan
</button>
```

## Testing Strategy

### Unit Tests

**SecurityPanel.spec.tsx:**

```typescript
describe("SecurityPanel - Real Backend Integration", () => {
  it("should send startSecurityScan message when scan button clicked", () => {
    const postMessage = vi.fn()
    vi.stubGlobal("vscode", { postMessage })

    render(<SecurityPanel />)
    fireEvent.click(screen.getByText("Start Scan"))

    expect(postMessage).toHaveBeenCalledWith({
      type: "startSecurityScan",
      fullScan: false
    })
  })

  it("should update issues when securityScanComplete received", () => {
    render(<SecurityPanel />)

    const mockIssues = [/* ... */]
    act(() => {
      window.postMessage({
        type: "securityScanComplete",
        scanResult: { issues: mockIssues, duration: 1000, filesScanned: 10, timestamp: Date.now() }
      }, "*")
    })

    expect(screen.getByText(`${mockIssues.length} issues found`)).toBeInTheDocument()
  })

  it("should send navigateToSecurityIssue when issue clicked", () => {
    const postMessage = vi.fn()
    vi.stubGlobal("vscode", { postMessage })

    const mockIssue = { id: "1", /* ... */ }
    render(<SecurityPanel />)

    // Simulate having issues
    act(() => {
      window.postMessage({
        type: "securityIssuesResponse",
        securityIssues: [mockIssue]
      }, "*")
    })

    fireEvent.click(screen.getByText(mockIssue.title))

    expect(postMessage).toHaveBeenCalledWith({
      type: "navigateToSecurityIssue",
      issueId: "1"
    })
  })
})
```

### Integration Tests

**extension-integration.spec.ts:**

```typescript
describe("Security Feature Integration", () => {
	it("should complete full scan workflow", async () => {
		const provider = createMockProvider()
		const securityService = provider.getSecurityService()

		// Start scan
		const scanMessage = { type: "startSecurityScan", fullScan: false }
		const response = await securityService.handleMessage(scanMessage)

		expect(response.type).toBe("securityScanComplete")
		expect(response.scanResult.issues).toBeInstanceOf(Array)
	})

	it("should navigate to issue location", async () => {
		const provider = createMockProvider()
		const securityService = provider.getSecurityService()

		// Add mock issue
		securityService.currentIssues = [mockIssue]

		const navMessage = { type: "navigateToSecurityIssue", issueId: "1" }
		await securityService.handleMessage(navMessage)

		// Verify VSCode API was called
		expect(vscode.workspace.openTextDocument).toHaveBeenCalled()
	})
})
```

## Migration Plan

### Phase 1: Wire Up Basic Scanning

1. Update SecurityPanel to send startSecurityScan message
2. Add message listener for scan responses
3. Remove mock data and setTimeout
4. Test basic scan workflow

### Phase 2: Implement Navigation

1. Update handleIssueClick to send message
2. Test file navigation
3. Verify cursor positioning

### Phase 3: Implement Chat Integration

1. Update SecurityChat action handlers
2. Format prompts with security context
3. Test task creation with context

### Phase 4: Complete Export Feature

1. Implement handleExportIssues in backend
2. Test all export formats
3. Verify clipboard integration

### Phase 5: Polish and Testing

1. Add progress indicators
2. Add error handling
3. Update all tests
4. Remove all TODO comments

## Correctness Properties

### Property 1: Message Round-Trip Integrity

**Validates: Requirements 1.1, 1.2, 1.3**

For any security message sent from UI to extension, the response must be received and processed correctly.

```typescript
// Test
it("should maintain message integrity for scan workflow", async () => {
	const sentMessage = { type: "startSecurityScan", fullScan: false }
	vscode.postMessage(sentMessage)

	// Wait for response
	const response = await waitForMessage("securityScanComplete")

	expect(response).toBeDefined()
	expect(response.scanResult).toBeDefined()
	expect(response.scanResult.issues).toBeInstanceOf(Array)
})
```

### Property 2: State Consistency

**Validates: Requirements 1.1, 1.4**

UI state must always reflect the actual backend state.

```typescript
// Test
it("should keep UI state consistent with backend", async () => {
  // Start scan
  handleStartScan()
  expect(isScanning).toBe(true)

  // Receive completion
  receiveMessage({ type: "securityScanComplete", scanResult: {...} })
  expect(isScanning).toBe(false)
  expect(issues.length).toBeGreaterThan(0)
})
```

### Property 3: No Mock Data in Production

**Validates: Requirements 3.1, 3.2**

No hardcoded mock data should exist in production code.

```typescript
// Test
it("should not contain mock data", () => {
	const source = fs.readFileSync("SecurityPanel.tsx", "utf-8")
	expect(source).not.toContain("mockIssues")
	expect(source).not.toContain("setTimeout")
	expect(source).not.toContain("TODO:")
})
```

## Performance Considerations

1. **Debounce Scan Requests**: Prevent multiple simultaneous scans
2. **Lazy Load Issues**: Only load issues when security tab is active
3. **Progress Throttling**: Limit progress update frequency to avoid UI jank
4. **Message Batching**: Batch multiple issue selections into single message

## Security Considerations

1. **Input Validation**: Validate all message payloads
2. **Error Sanitization**: Don't expose sensitive paths in error messages
3. **Rate Limiting**: Prevent scan spam
4. **Context Isolation**: Ensure security context doesn't leak between tasks

## Rollback Plan

If issues arise:

1. Feature flag to enable/disable real backend
2. Fallback to mock data if backend fails
3. Graceful degradation for missing features
4. Clear error messages for users
