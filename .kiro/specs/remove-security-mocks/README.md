# Remove Security Feature Mock Implementations

## Summary

This spec documents the work required to remove all mock implementations from the security scanning feature and connect the UI components to the fully functional backend services.

## Problem Statement

The security scanning feature has a complete, production-ready backend implementation including:

- 7-phase security scan pipeline
- Real file analysis and issue detection
- Product profiling and threat modeling
- AI-powered security analysis (Ralph Loop)
- State persistence and change detection

However, the UI components (SecurityPanel and SecurityChat) are currently using hardcoded mock data and setTimeout simulations instead of communicating with the backend. This means:

- Scans don't actually analyze code
- Issues displayed are fake
- No real security vulnerabilities are detected
- The feature appears to work but provides no value

## Solution Overview

Wire up the UI components to the backend by:

1. **Replace mock scan** with real `vscode.postMessage()` calls
2. **Add message listeners** to receive scan results and progress
3. **Implement chat integration** to fix/explain issues with AI
4. **Complete backend features** (export, selection context)
5. **Remove all mock data** and TODO comments
6. **Update tests** to verify real message passing

## Key Files to Modify

### Frontend (UI)

- `webview-ui/src/components/security/SecurityPanel.tsx` - Main security panel
- `webview-ui/src/components/security/SecurityChat.tsx` - Chat interface

### Backend (Extension)

- `src/services/security/security-service.ts` - Message handler
- `src/services/security/scan-orchestrator.ts` - Scan pipeline

### Tests

- `webview-ui/src/components/security/__tests__/SecurityPanel.spec.tsx`
- `webview-ui/src/components/security/__tests__/SecurityChat.spec.tsx`
- `src/services/security/__tests__/security-service.spec.ts`
- `src/services/security/__tests__/scan-orchestrator.spec.ts`

## Mock Implementations to Remove

### SecurityPanel.tsx

**Lines 88-138: Mock scan simulation**

```typescript
// DELETE THIS
setTimeout(() => {
	const mockIssues: SecurityIssue[] = [
		{
			id: "1",
			severity: "critical",
			type: "SQL Injection",
			// ... hardcoded data
		},
		// ... more mock issues
	]
	setIssues(mockIssues)
	setIsScanning(false)
}, 2000)
```

**TODO Comments:**

- Line 94: "TODO: Send message to extension to start scan"
- Line 171: "TODO: Send message to extension to navigate to file location"
- Line 182: "TODO: Send message to extension to fix selected issues"
- Line 188: "TODO: Send message to extension to explain selected issues"
- Line 194: "TODO: Send message to extension to export selected issues"

### SecurityChat.tsx

**TODO Comments:**

- Line 84: "TODO: Send message to extension with security context"
- Line 205: "TODO: Integrate with existing chat infrastructure"

### Backend TODOs

**SecurityService.ts:**

- Line 186: "TODO: Implement issue selection logic"
- Line 196: "TODO: Implement export logic in future tasks (task 6.1)"

**ScanOrchestrator.ts:**

- Line 270: "TODO: Track verified checklist items"

## Message Protocol

### UI → Extension

```typescript
// Start scan
{ type: "startSecurityScan", fullScan: boolean }

// Get existing issues
{ type: "getSecurityIssues" }

// Navigate to issue
{ type: "navigateToSecurityIssue", issueId: string }

// Select issues
{ type: "selectSecurityIssues", issueIds: string[] }

// Export issues
{ type: "exportSecurityIssues", issueIds: string[], exportFormat: string }

// Create task with security context
{ type: "newTask", text: string }
```

### Extension → UI

```typescript
// Scan complete
{ type: "securityScanComplete", scanResult: {...} }

// Scan error
{ type: "securityScanError", error: string }

// Scan progress
{ type: "securityScanProgress", scanProgress: {...} }

// Issues response
{ type: "securityIssuesResponse", securityIssues: [...] }

// Clipboard success/error
{ type: "securityClipboardCopySuccess", format: string }
{ type: "securityClipboardCopyError", error: string }
```

## Implementation Phases

### Phase 1: Basic Scanning (Priority: High)

- Wire up scan button to backend
- Add message listeners
- Remove mock data
- Display real issues

### Phase 2: Navigation (Priority: High)

- Implement issue click navigation
- Test file opening and cursor positioning

### Phase 3: Chat Integration (Priority: Medium)

- Implement "Fix Selected" functionality
- Implement "Explain" functionality
- Format security context for AI

### Phase 4: Export (Priority: Medium)

- Complete backend export implementation
- Test all export formats

### Phase 5: Polish (Priority: Low)

- Add progress indicators
- Improve error handling
- Update documentation

### Phase 6: Testing (Priority: High)

- Update all tests
- Add integration tests
- Manual testing on real codebases

### Phase 7: Cleanup (Priority: High)

- Remove all TODOs
- Remove console.log statements
- Code review and documentation

## Success Criteria

✅ No mock data in any security component  
✅ All TODO comments removed  
✅ Security scans analyze real code  
✅ Issues displayed are from actual analysis  
✅ Issue navigation opens correct files  
✅ Chat integration creates tasks with context  
✅ Export works for all formats  
✅ All tests pass  
✅ No regressions in existing functionality

## Testing Strategy

### Unit Tests

- Mock vscode.postMessage
- Verify message sending
- Test state updates
- Test error handling

### Integration Tests

- Test full scan workflow
- Test navigation workflow
- Test chat integration
- Test export workflow

### Manual Testing

- Run scan on real codebase
- Verify issues are accurate
- Test all user interactions
- Test error scenarios

## Risks and Mitigations

### Risk: Backend not fully functional

**Mitigation:** Backend is already implemented and tested. Message protocol is wired up.

### Risk: Breaking existing functionality

**Mitigation:** Comprehensive test coverage. Feature flag for rollback if needed.

### Risk: Performance issues with large codebases

**Mitigation:** Backend already handles incremental scanning. Progress updates keep UI responsive.

### Risk: UI/UX issues during long scans

**Mitigation:** Add progress indicators, allow cancellation, show estimated time.

## Dependencies

- ✅ SecurityService fully implemented
- ✅ ScanOrchestrator fully implemented
- ✅ Message protocol wired up in webviewMessageHandler
- ✅ VSCode extension APIs available
- ✅ Clipboard integration working
- ⚠️ Need to complete export implementation
- ⚠️ Need to complete selection context

## Timeline Estimate

- Phase 1 (Basic Scanning): 2-3 hours
- Phase 2 (Navigation): 1 hour
- Phase 3 (Chat Integration): 2-3 hours
- Phase 4 (Export): 2 hours
- Phase 5 (Polish): 2 hours
- Phase 6 (Testing): 3-4 hours
- Phase 7 (Cleanup): 1 hour

**Total: 13-16 hours**

## Related Documentation

- [Requirements](./requirements.md) - Detailed requirements and user stories
- [Design](./design.md) - Technical design and architecture
- [Tasks](./tasks.md) - Detailed task breakdown

## Questions and Answers

**Q: Why wasn't this wired up initially?**  
A: The backend was implemented first to ensure the architecture was solid. The UI was built with mocks to allow parallel development and testing of the UI/UX.

**Q: Will this break anything?**  
A: No. The security feature is new and the mock data is isolated to the security components. No existing functionality depends on it.

**Q: How do we test this?**  
A: Unit tests will mock the message passing. Integration tests will test the full workflow. Manual testing will verify real scans work correctly.

**Q: What if the backend has bugs?**  
A: The backend is already tested and working. If issues are found, they can be fixed independently of the UI wiring.

**Q: Can we roll back if needed?**  
A: Yes. We can add a feature flag to switch between mock and real data if needed. However, this shouldn't be necessary given the backend is already functional.
