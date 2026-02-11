# Remove Security Feature Mock Implementations

## Overview

The security scanning feature has a fully functional backend implementation but the UI components are using mock data instead of communicating with the real backend services. This spec documents all mock implementations that need to be removed and replaced with real functionality.

## Current State Analysis

### Backend (✅ Fully Implemented)

The following backend services are complete and functional:

1. **SecurityService** (`src/services/security/security-service.ts`)

    - Handles all security-related webview messages
    - Orchestrates security scans
    - Manages scan state and progress
    - Navigates to issues in editor

2. **ScanOrchestrator** (`src/services/security/scan-orchestrator.ts`)

    - 7-phase security scan pipeline
    - Change detection, static analysis, product profiling
    - Threat modeling, Ralph Loop analysis, verification
    - Real file scanning and issue detection

3. **Message Protocol** (Fully wired in `src/core/webview/webviewMessageHandler.ts`)

    - `startSecurityScan` - Triggers security scan
    - `getSecurityIssues` - Retrieves current issues
    - `selectSecurityIssues` - Handles issue selection
    - `exportSecurityIssues` - Exports issues
    - `navigateToSecurityIssue` - Opens file at issue location
    - `copySecurityIssuesToClipboard` - Copies issues to clipboard

4. **Supporting Services**
    - ProductProfiler - Analyzes tech stack
    - ThreatModeler - Generates security checklists
    - ConfigRulesScanner - Static analysis
    - RalphLoop - AI-powered analysis
    - ScanStateManager - Persists scan results

### Frontend (❌ Using Mocks)

The following UI components have mock implementations:

1. **SecurityPanel** (`webview-ui/src/components/security/SecurityPanel.tsx`)

    - Lines 88-138: Mock scan with hardcoded issues
    - Line 94: TODO comment about sending message to extension
    - Line 171: TODO comment about navigating to file
    - Line 182: TODO comment about fixing issues
    - Line 188: TODO comment about explaining issues
    - Line 194: TODO comment about exporting issues

2. **SecurityChat** (`webview-ui/src/components/security/SecurityChat.tsx`)
    - Line 84: TODO comment about sending message with security context
    - Line 205: TODO comment about integrating with chat infrastructure
    - No actual message sending to extension

## Requirements

### 1. Wire Up SecurityPanel to Backend

**Acceptance Criteria:**

1.1. **Start Scan Button**

- When clicked, send `startSecurityScan` message to extension
- Handle `fullScan` parameter (default: false)
- Listen for `securityScanComplete` response
- Listen for `securityScanError` response
- Listen for `securityScanProgress` updates
- Update UI state based on responses
- Remove mock data timeout (lines 97-138)

    1.2. **Issue Navigation**

- When issue is clicked, send `navigateToSecurityIssue` message
- Pass issue ID to backend
- Backend will open file and navigate to line

    1.3. **Load Existing Issues on Mount**

- On component mount, send `getSecurityIssues` message
- Populate issues state with response
- Handle empty state gracefully

    1.4. **Scan Progress Updates**

- Listen for `securityScanProgress` messages
- Display progress indicator with phase and message
- Show progress percentage if available

    1.5. **Error Handling**

- Display error notifications for scan failures
- Handle "scan already in progress" errors
- Handle "no workspace" errors
- Clear error state appropriately

### 2. Implement Security Chat Integration

**Acceptance Criteria:**

2.1. **Fix Selected Issues**

- When "Fix Selected" clicked, create new task with security context
- Include selected issues in task prompt
- Switch to main chat view with pre-populated context
- Format issues as structured context for AI

    2.2. **Explain Issues**

- When "Explain" clicked, create task asking for explanation
- Include issue details, CWE references, and code context
- Switch to main chat view

    2.3. **Export Issues**

- When "Export" clicked, send `exportSecurityIssues` message
- Pass selected issue IDs and export format
- Handle export response

    2.4. **Chat Message Sending**

- When user sends message in security chat, create new task
- Include security context (selected issues, product profile)
- Integrate with existing chat infrastructure
- Maintain conversation history per issue selection

### 3. Remove All Mock Data and TODOs

**Acceptance Criteria:**

3.1. **Remove Mock Issues**

- Delete hardcoded mock issues array (lines 98-133 in SecurityPanel.tsx)
- Delete setTimeout mock scan simulation (lines 97-138)
- Remove all console.log statements used for debugging mocks

    3.2. **Remove TODO Comments**

- SecurityPanel.tsx: Lines 94, 171, 182, 188, 194
- SecurityChat.tsx: Lines 84, 205
- Replace with actual implementations

    3.3. **Update Tests**

- Update SecurityPanel tests to mock vscode.postMessage
- Update SecurityChat tests to verify message sending
- Add integration tests for message flow

### 4. Implement Missing Backend Features

**Acceptance Criteria:**

4.1. **Issue Selection Context**

- Implement `handleSelectIssues` in SecurityService (currently returns undefined)
- Store selected issue IDs in service state
- Provide selected issues to chat context

    4.2. **Export Implementation**

- Implement `handleExportIssues` in SecurityService (currently stubbed)
- Support all export formats (cursor, windsurf, cline, roo-code, kilocode-cli, plain)
- Use existing IDE export utilities

    4.3. **Checklist Verification Tracking**

- Track which checklist items have been verified
- Update `checklistItemsVerified` in VerificationReport (currently hardcoded to 0)

## User Stories

### US-1: Developer Runs Security Scan

**As a** developer  
**I want to** run a security scan on my codebase  
**So that** I can identify potential security vulnerabilities

**Acceptance Criteria:**

- Click "Start Scan" button triggers real security scan
- See progress updates during scan
- View real security issues found in codebase
- Issues are persisted and reloaded on next session

### US-2: Developer Navigates to Issue

**As a** developer  
**I want to** click on a security issue  
**So that** I can see the problematic code in my editor

**Acceptance Criteria:**

- Clicking issue opens the file in editor
- Cursor is positioned at the issue line
- Issue line is highlighted/centered in view

### US-3: Developer Fixes Issues with AI

**As a** developer  
**I want to** ask AI to fix selected security issues  
**So that** I can quickly remediate vulnerabilities

**Acceptance Criteria:**

- Select one or more issues
- Click "Fix Selected" button
- AI receives full context about issues
- AI proposes fixes in main chat
- Can apply fixes directly to code

### US-4: Developer Exports Issues

**As a** developer  
**I want to** export security issues to other IDEs  
**So that** I can share findings with my team

**Acceptance Criteria:**

- Select issues to export (or export all)
- Choose export format from dropdown
- Issues are copied to clipboard in correct format
- See confirmation notification

## Technical Notes

### Message Flow

```
UI (SecurityPanel)
  ↓ vscode.postMessage({ type: "startSecurityScan", fullScan: false })
Extension (webviewMessageHandler)
  ↓ routes to SecurityService.handleMessage()
SecurityService
  ↓ creates ScanOrchestrator
ScanOrchestrator
  ↓ runs 7-phase scan pipeline
  ↓ emits progress events
SecurityService
  ↓ forwards progress to webview
  ↓ returns scan results
Extension
  ↓ postMessageToWebview({ type: "securityScanComplete", scanResult: {...} })
UI (SecurityPanel)
  ↓ updates state with real issues
```

### Integration Points

1. **Existing Chat Infrastructure**

    - Use `createTask()` method from ClineProvider
    - Pass security context in task prompt
    - Format issues as structured markdown

2. **IDE Export**

    - Use existing `ide-export.ts` utilities
    - Support all IDE formats already implemented
    - Clipboard integration already working

3. **File Navigation**
    - Use VSCode API (already implemented in SecurityService)
    - `vscode.workspace.openTextDocument()`
    - `vscode.window.showTextDocument()`

## Out of Scope

The following are NOT part of this spec:

- Implementing new security scanning algorithms
- Adding new export formats
- Changing the UI design or layout
- Adding new security rules or checks
- Modifying the Ralph Loop analysis logic

## Dependencies

- All backend services are already implemented
- Message protocol is already wired up
- VSCode extension APIs are available
- Clipboard integration is working

## Success Criteria

1. No mock data remains in any security-related component
2. All TODO comments related to mocking are removed
3. Security scans use real backend services
4. Issues displayed are from actual code analysis
5. All user interactions trigger real backend operations
6. Tests verify real message passing (not mocks)
7. Error handling works for all failure scenarios
8. Progress updates display during scans
