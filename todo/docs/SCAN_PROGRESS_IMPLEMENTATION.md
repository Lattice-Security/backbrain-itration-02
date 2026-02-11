# Scan Progress in Side Panel - Implementation Plan

## Current State

- **Scan progress** is shown via VS Code notifications (`withProgress` with `ProgressLocation.Notification`)
- **Webview** already has progress display UI (batchProgress component in App.tsx)
- **SeverityPanelProvider** already sends `issuesUpdated` messages with batch info for workspace scans
- **File scans** don't send progress updates to the webview

## Goal

Move all scan progress display from notifications to the side panel/webview, making it the primary progress indicator.

## Implementation Tasks

### 1. Backend/Extension Side (TypeScript)

**Files to modify:**

- `packages/extension/src/commands/scan-file.ts`
- `packages/extension/src/commands/scan-workspace.ts`
- `packages/extension/src/views/severity-panel-provider.ts`

**Changes needed:**

1. Remove `withProgress` notifications from scan commands
2. Add progress reporting to webview via `SeverityPanelProvider`
3. Send `scanStarted` and progress updates (`scanProgress`) messages
4. Ensure side panel is revealed/visible during scans
5. Add file-by-file progress for workspace scans

### 2. Frontend/Webview Side (React + TypeScript)

**Files to modify:**

- `packages/extension/src/webview/App.tsx`
- `packages/extension/src/webview/messages.ts`
- `packages/extension/src/webview/components/ScanProgress.tsx` (may need enhancement)

**Changes needed:**

1. Enhance progress display component with:
    - Current file being scanned
    - File-by-file progress list
    - Estimated time remaining
    - Cancel button
2. Add smooth animations for progress updates
3. Show scan phase (file scan vs workspace scan)
4. Display scanner being used (Semgrep, Vibe, etc.)

### 3. Message Protocol Updates

**Files to modify:**

- `packages/extension/src/webview/messages.ts`

**New message types needed:**

```typescript
| { type: 'scanProgress';
    phase: 'file' | 'workspace' | 'batch';
    current: number;
    total: number;
    currentFile?: string;
    scanner?: string;
  }
```

## Recommended Team Structure

### Option 1: Small Team (2-3 people)

1. **Full-Stack Developer** (Primary)

    - Implements both backend and frontend changes
    - Updates message protocol
    - Tests end-to-end flow
    - **Time estimate:** 4-6 hours

2. **UI/UX Designer** (Support)
    - Designs progress display component
    - Ensures smooth animations
    - Reviews user experience
    - **Time estimate:** 2-3 hours

### Option 2: Specialized Team (3-4 people)

1. **Backend Developer** (Extension/TypeScript)

    - Modifies scan commands
    - Updates SeverityPanelProvider
    - Implements progress reporting logic
    - **Time estimate:** 3-4 hours

2. **Frontend Developer** (React/TypeScript)

    - Enhances progress UI component
    - Implements animations
    - Updates message handling
    - **Time estimate:** 3-4 hours

3. **UI/UX Designer** (Design)

    - Designs progress indicators
    - Creates mockups
    - Reviews implementation
    - **Time estimate:** 2-3 hours

4. **QA/Testing** (Optional)
    - Tests different scan scenarios
    - Verifies edge cases
    - Performance testing
    - **Time estimate:** 2-3 hours

## Implementation Steps

### Phase 1: Backend Progress Reporting (2-3 hours)

1. Update `SeverityPanelProvider` to send progress messages
2. Modify `scan-file.ts` to report progress to webview
3. Enhance `scan-workspace.ts` to send file-by-file progress
4. Add `reveal()` calls to show side panel during scans

### Phase 2: Frontend Progress Display (2-3 hours)

1. Create/enhance `ScanProgress` component
2. Add file list display
3. Implement cancel functionality
4. Add smooth animations

### Phase 3: Integration & Polish (1-2 hours)

1. Connect backend and frontend
2. Test all scan scenarios
3. Polish animations and UX
4. Remove old notification-based progress

## Key Implementation Details

### Backend Changes

```typescript
// In scan-file.ts - Replace withProgress with:
ctx.severityPanelProvider.reveal() // Show panel
ctx.severityPanelProvider.postMessage({
	type: "scanStarted",
})
// ... scan logic ...
ctx.severityPanelProvider.postMessage({
	type: "scanProgress",
	phase: "file",
	current: 1,
	total: 1,
	currentFile: filePath,
})
```

### Frontend Changes

```typescript
// Enhanced progress display with:
- File-by-file list
- Progress bar with percentage
- Current scanner indicator
- Cancel button
- Time estimates
```

## Success Criteria

- ✅ All scan progress shown in side panel (not notifications)
- ✅ File-by-file progress visible for workspace scans
- ✅ Smooth animations and transitions
- ✅ Cancel functionality works
- ✅ Panel automatically reveals during scans
- ✅ No notification popups for progress (only final results)

## Estimated Total Time

- **Small team:** 6-9 hours
- **Specialized team:** 8-12 hours (includes design review)
