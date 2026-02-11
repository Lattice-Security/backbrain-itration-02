# BackBrain Security Integration - Implementation Tasks

## Phase 1: Infrastructure Setup ✓

- [x] 1.1 Create PRD.yaml with task definitions
- [x] 1.2 Create AGENTS.md with codebase patterns
- [x] 1.3 Create Ralph/Ralphy prompts
- [x] 1.4 Create progress.txt for learning accumulation

## Phase 2: Security Panel UI ✓

- [x] 2.1 Add security tab to App.tsx

    - Add tab state management to App component
    - Create two tabs: "Security" (default) and "Agentic Development"
    - Persist tab state in localStorage
    - Ensure smooth transitions without remounting components
    - **Validates**: Requirements US-1.1, US-1.2, US-1.3, US-1.4

- [x] 2.2 Create SecurityPanel component

    - Create container component at `webview-ui/src/components/security/SecurityPanel.tsx`
    - Implement two-column layout: IssueList (left) + SecurityChat (right)
    - Add responsive design (collapse to single column on narrow screens)
    - Use existing VSCode theming
    - Add scan control buttons
    - **Validates**: Requirements US-3, US-4

- [x] 2.3 Create IssueList component

    - Create component at `webview-ui/src/components/security/IssueList.tsx`
    - Implement virtualized list for performance (react-window)
    - Add severity badges with color coding (Critical=red, High=orange, Medium=yellow, Low=blue)
    - Implement multi-select with checkboxes
    - Add filter controls: severity, type, file path
    - Add click-to-navigate functionality
    - **Validates**: Requirements US-3.1, US-3.2, US-3.3, US-3.4, US-3.5

- [x] 2.4 Create SecurityChat component

    - Create component at `webview-ui/src/components/security/SecurityChat.tsx`
    - Reuse existing chat components from `webview-ui/src/components/chat/`
    - Implement context-aware chat (selected issues in context)
    - Add action buttons: "Fix Selected", "Explain", "Export"
    - Implement message history per issue selection
    - **Validates**: Requirements US-4.1, US-4.2, US-4.3, US-4.4, US-4.5

- [ ] 2.5 Extend webview message protocol
    - Extend `src/shared/WebviewMessage.ts` with security message types
    - Add message handlers in extension
    - Wire up bidirectional communication
    - Test message flow end-to-end
    - **Validates**: Technical integration requirement

## Phase 3: Scan Engine Core ✓

- [x] 3.1 Create scan-state-manager.ts

    - Create service at `src/services/security/scan-state-manager.ts`
    - Implement git hash-object integration for file hashing
    - Create ScanState interface and storage in `.kiro/security/scan-state.json`
    - Implement load() and save() methods
    - Implement computeScanScope() for incremental scanning
    - Implement getFileHash() using git plumbing
    - Detect changed files, new files, deleted files, impacted files
    - **Validates**: Requirements US-2.2, US-2.3, US-9.1, US-9.2, US-9.3, US-9.4, US-9.5
    - **Property**: Property 1 (Incremental Scan Correctness)
    - **Property**: Property 6 (State Persistence)

- [x] 3.2 Create product-profiler.ts

    - Create service at `src/services/security/product-profiler.ts`
    - Implement ProductProfile interface
    - Implement analyze() method to detect tech stack
    - Implement detectFramework() from package.json
    - Implement detectAuth() from file patterns
    - Implement detectDatabase() from dependencies
    - Add caching mechanism for profile
    - **Validates**: Requirements US-6.1, US-6.2, US-6.3, US-6.4, US-6.5

- [x] 3.3 Create threat-modeler.ts

    - Create service at `src/services/security/threat-modeler.ts`
    - Implement SecurityChecklist and ChecklistItem interfaces
    - Implement generateChecklist() using AI (Karpathy method)
    - Implement proposeFlowGroups() based on codebase structure
    - Map checklist items to OWASP Top 10
    - Prioritize by risk level
    - **Validates**: Requirements US-7.1, US-7.2, US-7.3, US-7.4, US-7.5

- [ ] 3.4 Create config-rules-scanner.ts
    - Create service at `src/services/security/config-rules-scanner.ts`
    - Implement ConfigRule interface
    - Create rule: hardcoded-secret detection
    - Create rule: debug-mode detection
    - Create rule: insecure-dependencies (CVE check)
    - Create rule: security-headers validation
    - Implement parallel scanning
    - **Validates**: Requirements US-10.1, US-10.2, US-10.3, US-10.4, US-10.5

## Phase 4: Ralph Loop Implementation ✓

- [x] 4.1 Create context-curator.ts

    - Create service at `src/services/security/context-curator.ts`
    - Implement CuratedContext interface
    - Implement curate() method with token budget enforcement (8000 tokens)
    - Implement priority-based context selection
    - Implement calculateRelevance() for findings
    - Implement enforceTokenBudget() to trim context
    - **Validates**: Requirements US-8.1
    - **Property**: Property 2 (Token Budget Enforcement)

- [x] 4.2 Create task-partitioner.ts

    - Create service at `src/services/security/task-partitioner.ts`
    - Implement AnalysisTask interface
    - Implement partition() method
    - Implement dependency resolution
    - Order tasks by flow group priority
    - **Validates**: Requirements US-8.5
    - **Property**: Property 4 (Flow Group Priority Ordering)

- [x] 4.3 Create ralph-loop.ts

    - Create service at `src/services/security/ralph-loop.ts`
    - Implement RalphLoop orchestrator
    - Implement execute() method for single loop processing
    - Implement processTask() with fresh agent spawning
    - Implement spawnFreshAgent() using agent-runtime
    - Implement appendToProgress() for findings accumulation
    - Implement consolidatePatterns() to update AGENTS.md
    - **Validates**: Requirements US-8.2, US-8.3, US-8.4

- [x] 4.4 Create security-analyst.ts
    - Create service at `src/services/security/security-analyst.ts`
    - Implement SecurityAnalyst agent class
    - Implement analyze() method for single task analysis
    - Implement analyzeForVibeCodeIssues()
    - Implement verifyChecklistItems()
    - Implement extractPatterns()
    - **Validates**: Requirements US-8 (Ralph Loop Analysis)

## Phase 5: Scan Orchestration

- [x] 5.1 Create scan-orchestrator.ts

    - Create service at `src/services/security/scan-orchestrator.ts`
    - Implement ScanOrchestrator class
    - Implement 7-phase scan pipeline
    - Implement progress event emission
    - Implement error handling and recovery
    - Coordinate all scan components
    - **Validates**: Requirements US-2.1, US-2.4, TR-2

- [ ] 5.2 Integrate scan orchestrator with extension
    - Add security commands to `src/extension.ts`
    - Register SecurityService in extension activation
    - Wire up scan orchestrator to webview messages
    - Implement progress forwarding to UI
    - Test end-to-end scan flow
    - **Validates**: Technical integration requirement

## Phase 6: IDE Export Integration ✓

- [x] 6.1 Create ide-export.ts

    - Create service at `src/services/security/ide-export.ts`
    - Implement ExportFormat types
    - Implement formatExplanation() method
    - Implement formatFixRequest() method
    - Implement formatBatchFix() method
    - Implement formatForCursor() (markdown format)
    - Implement formatForCline() (JSON format)
    - Implement formatForPlain() (plain text)
    - **Validates**: Requirements US-5.1, US-5.2, US-5.3, US-5.5
    - **Property**: Property 5 (Export Format Validity)

- [x] 6.2 Add clipboard integration to ide-export.ts

    - Add copyToClipboard() method using VS Code clipboard API
    - Implement IDE auto-detection (Cursor, Windsurf, Cline)
    - Add format preference storage
    - Implement copy notification with "Open in IDE" action
    - Add preview functionality for copied content
    - Sanitize sensitive information before copying
    - **Validates**: Requirements US-5.4
    - **Details**:
        - Use `vscode.env.clipboard.writeText()` for clipboard operations
        - Detect external IDEs from environment variables (CURSOR_PATH, WINDSURF_PATH)
        - Check for Cline config in `~/.cline` directory
        - Store user's preferred format in workspace state
        - Show informational message with action buttons after copy

- [x] 6.3 Wire up export functionality to UI
    - Add export buttons to SecurityPanel (Copy for Cursor, Copy for Cline, Copy Plain Text)
    - Add format selection dropdown for manual override
    - Extend webview message protocol with copyToClipboard message type
    - Add message handlers in extension for clipboard operations
    - Add success/error notifications
    - Test all export formats and clipboard operations
    - **Validates**: Requirements US-5

## Phase 7: Testing and Validation

- [ ] 7.1 Write unit tests for scan-state-manager

    - Test file hash computation
    - Test incremental scan scope calculation
    - Test state persistence (load/save)
    - Test change detection (new, modified, deleted files)
    - **Property Test**: Property 1 (Incremental Scan Correctness)
    - **Property Test**: Property 6 (State Persistence)

- [ ] 7.2 Write unit tests for context-curator

    - Test token budget enforcement
    - Test priority-based context selection
    - Test relevance scoring
    - **Property Test**: Property 2 (Token Budget Enforcement)

- [ ] 7.3 Write unit tests for task-partitioner

    - Test flow group priority ordering
    - Test dependency resolution
    - **Property Test**: Property 4 (Flow Group Priority Ordering)

- [ ] 7.4 Write unit tests for ide-export

    - Test all export formats
    - Test issue inclusion in exports
    - Test sensitive data sanitization
    - **Property Test**: Property 5 (Export Format Validity)

- [ ] 7.5 Write unit tests for UI components

    - Test SecurityPanel rendering and state
    - Test IssueList filtering and selection
    - Test SecurityChat context handling
    - **Property Test**: Property 7 (Chat Context Completeness)

- [ ] 7.6 Write integration tests

    - Test full scan pipeline end-to-end
    - Test incremental scan with file changes
    - Test Ralph Loop with mock agents
    - Test webview message flow
    - Test export functionality

- [ ] 7.7 Write property-based tests
    - Implement Property 1: Incremental Scan Correctness
    - Implement Property 2: Token Budget Enforcement
    - Implement Property 3: Issue Deduplication
    - Implement Property 4: Flow Group Priority Ordering
    - Implement Property 5: Export Format Validity
    - Implement Property 6: State Persistence
    - Implement Property 7: Chat Context Completeness

## Phase 8: Polish and Documentation

- [ ] 8.1 Add VS Code settings

    - Add `kilocode.security.enabled` setting
    - Add `kilocode.security.defaultTab` setting
    - Add `kilocode.security.tokenBudget` setting
    - Update package.json with configuration schema

- [ ] 8.2 Performance optimization

    - Verify scan completes in <30s for typical projects
    - Verify incremental scan completes in <5s
    - Optimize UI rendering (virtualization, memoization)
    - Profile and optimize token budget usage

- [ ] 8.3 Error handling improvements

    - Add graceful degradation for scan failures
    - Add detailed error logging
    - Add user-friendly error messages
    - Add retry logic for transient failures

- [ ] 8.4 Documentation

    - Update README with security features
    - Add CHANGELOG entry
    - Create user guide for security scanning
    - Document export formats
    - Add developer documentation for extending scanners

- [ ] 8.5 Manual testing
    - Test on real projects with known vulnerabilities
    - Test all export formats with target IDEs
    - Test tab switching and state preservation
    - Test scan performance on large projects
    - Test error scenarios and recovery

## Notes

- All new files must use `// kilocode_change` markers
- Tests must be run from correct workspace directory
- Follow existing Kilo Code patterns and conventions
- Ensure no breaking changes to existing features
- Maintain >80% test coverage for new code
