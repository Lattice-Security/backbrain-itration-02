# Tasks: Remove Security Feature Mock Implementations

## Phase 1: Wire Up SecurityPanel to Backend

- [ ] 1.1 Implement real scan triggering

    - [ ] 1.1.1 Replace mock handleStartScan with vscode.postMessage
    - [ ] 1.1.2 Add fullScan parameter support
    - [ ] 1.1.3 Remove mock data array (lines 98-133)
    - [ ] 1.1.4 Remove setTimeout simulation (lines 97-138)
    - [ ] 1.1.5 Add scan state management (isScanning, scanProgress, error)

- [ ] 1.2 Implement message listener for scan responses

    - [ ] 1.2.1 Add useEffect for window message listener
    - [ ] 1.2.2 Handle securityScanComplete message
    - [ ] 1.2.3 Handle securityScanError message
    - [ ] 1.2.4 Handle securityScanProgress message
    - [ ] 1.2.5 Handle securityIssuesResponse message
    - [ ] 1.2.6 Update state based on message type

- [ ] 1.3 Implement initial issue loading

    - [ ] 1.3.1 Add useEffect to load issues on mount
    - [ ] 1.3.2 Send getSecurityIssues message
    - [ ] 1.3.3 Handle empty state gracefully

- [ ] 1.4 Implement issue navigation

    - [ ] 1.4.1 Update handleIssueClick to send navigateToSecurityIssue message
    - [ ] 1.4.2 Remove console.log statement
    - [ ] 1.4.3 Remove TODO comment (line 171)

- [ ] 1.5 Implement issue selection context

    - [ ] 1.5.1 Update handleIssueSelect to send selectSecurityIssues message
    - [ ] 1.5.2 Notify backend of selection changes

- [ ] 1.6 Add progress indicator UI

    - [ ] 1.6.1 Create progress bar component
    - [ ] 1.6.2 Display scan phase and message
    - [ ] 1.6.3 Show progress percentage
    - [ ] 1.6.4 Add smooth transitions

- [ ] 1.7 Add error handling UI

    - [ ] 1.7.1 Create error banner component
    - [ ] 1.7.2 Display error messages
    - [ ] 1.7.3 Add dismiss button
    - [ ] 1.7.4 Auto-clear errors after timeout

- [ ] 1.8 Add full scan option
    - [ ] 1.8.1 Add "Full Scan" button
    - [ ] 1.8.2 Pass fullScan: true parameter
    - [ ] 1.8.3 Add tooltip explaining difference

## Phase 2: Implement SecurityChat Integration

- [ ] 2.1 Implement "Fix Selected" functionality

    - [ ] 2.1.1 Format selected issues as structured context
    - [ ] 2.1.2 Create prompt with issue details
    - [ ] 2.1.3 Send newTask message to main chat
    - [ ] 2.1.4 Remove console.log statement
    - [ ] 2.1.5 Remove TODO comment (line 182)

- [ ] 2.2 Implement "Explain" functionality

    - [ ] 2.2.1 Format issues for explanation request
    - [ ] 2.2.2 Create detailed explanation prompt
    - [ ] 2.2.3 Send newTask message to main chat
    - [ ] 2.2.4 Remove console.log statement
    - [ ] 2.2.5 Remove TODO comment (line 188)

- [ ] 2.3 Implement "Export" functionality

    - [ ] 2.3.1 Send exportSecurityIssues message
    - [ ] 2.3.2 Pass selected issue IDs
    - [ ] 2.3.3 Handle export format selection
    - [ ] 2.3.4 Remove console.log statement
    - [ ] 2.3.5 Remove TODO comment (line 194)

- [ ] 2.4 Implement chat message sending

    - [ ] 2.4.1 Format security context for chat
    - [ ] 2.4.2 Include selected issues in prompt
    - [ ] 2.4.3 Send newTask message with context
    - [ ] 2.4.4 Clear input after sending
    - [ ] 2.4.5 Remove console.log statement
    - [ ] 2.4.6 Remove TODO comment (line 84)

- [ ] 2.5 Update chat UI integration
    - [ ] 2.5.1 Remove placeholder "Chat messages will appear here..."
    - [ ] 2.5.2 Remove TODO comment (line 205)
    - [ ] 2.5.3 Add note about switching to main chat view

## Phase 3: Complete Backend Implementation

- [ ] 3.1 Implement handleSelectIssues in SecurityService

    - [ ] 3.1.1 Add selectedIssueIds property to SecurityService
    - [ ] 3.1.2 Store selected issue IDs
    - [ ] 3.1.3 Remove TODO comment
    - [ ] 3.1.4 Add method to get selected issues

- [ ] 3.2 Implement handleExportIssues in SecurityService

    - [ ] 3.2.1 Filter issues by provided IDs
    - [ ] 3.2.2 Import ide-export utilities
    - [ ] 3.2.3 Format issues for selected IDE
    - [ ] 3.2.4 Copy to clipboard
    - [ ] 3.2.5 Return success/error response
    - [ ] 3.2.6 Remove TODO comment (line 196)

- [ ] 3.3 Implement checklist verification tracking
    - [ ] 3.3.1 Update buildResult in ScanOrchestrator
    - [ ] 3.3.2 Calculate verified checklist items
    - [ ] 3.3.3 Match issues to checklist items
    - [ ] 3.3.4 Update checklistItemsVerified count
    - [ ] 3.3.5 Remove TODO comment (line 270)

## Phase 4: Update Tests

- [ ] 4.1 Update SecurityPanel tests

    - [ ] 4.1.1 Mock vscode.postMessage
    - [ ] 4.1.2 Test scan message sending
    - [ ] 4.1.3 Test message listener responses
    - [ ] 4.1.4 Test issue navigation
    - [ ] 4.1.5 Test issue selection
    - [ ] 4.1.6 Test error handling
    - [ ] 4.1.7 Test progress updates

- [ ] 4.2 Update SecurityChat tests

    - [ ] 4.2.1 Test "Fix Selected" message sending
    - [ ] 4.2.2 Test "Explain" message sending
    - [ ] 4.2.3 Test "Export" message sending
    - [ ] 4.2.4 Test chat message sending with context
    - [ ] 4.2.5 Verify prompt formatting

- [ ] 4.3 Update SecurityService tests

    - [ ] 4.3.1 Test handleSelectIssues implementation
    - [ ] 4.3.2 Test handleExportIssues implementation
    - [ ] 4.3.3 Test all export formats
    - [ ] 4.3.4 Test error scenarios

- [ ] 4.4 Update ScanOrchestrator tests

    - [ ] 4.4.1 Test checklist verification calculation
    - [ ] 4.4.2 Test issue-to-checklist matching
    - [ ] 4.4.3 Verify verification report accuracy

- [ ] 4.5 Add integration tests
    - [ ] 4.5.1 Test full scan workflow end-to-end
    - [ ] 4.5.2 Test issue navigation workflow
    - [ ] 4.5.3 Test chat integration workflow
    - [ ] 4.5.4 Test export workflow

## Phase 5: Code Cleanup

- [ ] 5.1 Remove all mock data

    - [ ] 5.1.1 Verify no mockIssues arrays remain
    - [ ] 5.1.2 Verify no setTimeout simulations remain
    - [ ] 5.1.3 Remove all debugging console.log statements

- [ ] 5.2 Remove all TODO comments

    - [ ] 5.2.1 SecurityPanel.tsx line 94
    - [ ] 5.2.2 SecurityPanel.tsx line 171
    - [ ] 5.2.3 SecurityPanel.tsx line 182
    - [ ] 5.2.4 SecurityPanel.tsx line 188
    - [ ] 5.2.5 SecurityPanel.tsx line 194
    - [ ] 5.2.6 SecurityChat.tsx line 84
    - [ ] 5.2.7 SecurityChat.tsx line 205
    - [ ] 5.2.8 SecurityService.ts line 186
    - [ ] 5.2.9 SecurityService.ts line 196
    - [ ] 5.2.10 ScanOrchestrator.ts line 270

- [ ] 5.3 Code quality improvements

    - [ ] 5.3.1 Add JSDoc comments for new functions
    - [ ] 5.3.2 Ensure consistent error handling
    - [ ] 5.3.3 Add input validation where needed
    - [ ] 5.3.4 Optimize re-renders with useMemo/useCallback

- [ ] 5.4 Documentation updates
    - [ ] 5.4.1 Update component documentation
    - [ ] 5.4.2 Document message protocol
    - [ ] 5.4.3 Add usage examples
    - [ ] 5.4.4 Update README if needed

## Phase 6: Testing and Validation

- [ ] 6.1 Manual testing

    - [ ] 6.1.1 Test scan on real codebase
    - [ ] 6.1.2 Test issue navigation
    - [ ] 6.1.3 Test "Fix Selected" workflow
    - [ ] 6.1.4 Test "Explain" workflow
    - [ ] 6.1.5 Test export to all formats
    - [ ] 6.1.6 Test error scenarios
    - [ ] 6.1.7 Test progress updates

- [ ] 6.2 Automated testing

    - [ ] 6.2.1 Run all unit tests
    - [ ] 6.2.2 Run all integration tests
    - [ ] 6.2.3 Verify test coverage
    - [ ] 6.2.4 Fix any failing tests

- [ ] 6.3 Performance testing

    - [ ] 6.3.1 Test scan on large codebase
    - [ ] 6.3.2 Verify progress updates don't cause jank
    - [ ] 6.3.3 Test with many issues (100+)
    - [ ] 6.3.4 Verify memory usage is reasonable

- [ ] 6.4 Edge case testing
    - [ ] 6.4.1 Test with no workspace open
    - [ ] 6.4.2 Test with no issues found
    - [ ] 6.4.3 Test concurrent scan attempts
    - [ ] 6.4.4 Test with invalid issue IDs
    - [ ] 6.4.5 Test clipboard failures

## Phase 7: Final Review

- [ ] 7.1 Code review

    - [ ] 7.1.1 Review all changed files
    - [ ] 7.1.2 Verify no mock data remains
    - [ ] 7.1.3 Verify all TODOs removed
    - [ ] 7.1.4 Check for code quality issues

- [ ] 7.2 Documentation review

    - [ ] 7.2.1 Verify all docs are up to date
    - [ ] 7.2.2 Check for broken links
    - [ ] 7.2.3 Verify examples work

- [ ] 7.3 Final validation

    - [ ] 7.3.1 Run full test suite
    - [ ] 7.3.2 Build extension
    - [ ] 7.3.3 Test in clean environment
    - [ ] 7.3.4 Verify no regressions

- [ ] 7.4 Deployment preparation
    - [ ] 7.4.1 Update changelog
    - [ ] 7.4.2 Update version number
    - [ ] 7.4.3 Create release notes
    - [ ] 7.4.4 Tag release
