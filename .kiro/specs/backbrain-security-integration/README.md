# BackBrain Security Integration - Spec Overview

This spec defines the integration of BackBrain's security scanning capabilities into Kilo Code.

## Spec Files

### 1. requirements.md

Defines **what** needs to be built:

- 10 user stories with 50+ acceptance criteria
- Technical requirements (architecture, performance, storage, security)
- Dependencies and scope boundaries
- Success metrics

**Key User Stories**:

- US-1: Security-First Interface (default tab)
- US-2: Security Issue Discovery (scanning)
- US-3: Issue Visualization (list with filters)
- US-4: Interactive Security Chat
- US-5: External IDE Export
- US-6-10: Backend capabilities (profiling, threat modeling, Ralph Loop, etc.)

### 2. design.md

Defines **how** it will be built:

- Component architecture and interfaces
- 9 core services with detailed APIs
- 7-phase scan pipeline
- Data flow diagrams
- Storage and state management
- 7 correctness properties for property-based testing

**Key Components**:

- **UI**: SecurityPanel, IssueList, SecurityChat
- **Services**: ScanStateManager, ProductProfiler, ThreatModeler, ContextCurator, RalphLoop, SecurityAnalyst, IDEExportService
- **Pipeline**: Change Detection → Static Analysis → Profiling → Threat Modeling → Ralph Loop → Verification → Report

### 3. tasks.md

Defines **implementation steps**:

- 24 phases with ~100 individual tasks
- Property-based tests for 7 correctness properties
- Integration tests and performance optimization
- Documentation and release preparation

**Phases**:

1. UI Foundation (tabs, panels, components)
2. Core Services (scan state, profiling, threat modeling)
3. Ralph Loop Implementation (context curator, task partitioner, agents)
4. Scan Pipeline Integration (orchestrator, verification)
5. Export and Integration (IDE export, extension wiring)
6. Testing and Polish (integration tests, PBT, performance)
7. Documentation and Release

## Architecture Highlights

### Ralph Loop

Single loop processing all flow groups with fresh agents:

- Context Curator builds curated context (8000 token budget)
- Fresh agent spawned for each task
- Findings accumulated in progress.txt
- Patterns consolidated to AGENTS.md

### Incremental Scanning

Git-based change detection without commits:

- Uses `git hash-object` for file hashing
- Tracks changed, new, deleted, and impacted files
- Fast incremental scans (<5 seconds)

### Security-First UI

- Security tab as default (configurable)
- Agentic development tab remains accessible
- Integrated chat for issue discussion
- Export to external IDEs (Cursor, Cline, etc.)

## Getting Started

To implement this spec:

1. **Start with Phase 1** (UI Foundation)
    - Create tab navigation
    - Build SecurityPanel, IssueList, SecurityChat components
2. **Move to Phase 2** (Core Services)
    - Implement ScanStateManager for incremental scanning
    - Build ProductProfiler and ThreatModeler
3. **Implement Phase 3** (Ralph Loop)

    - Create ContextCurator with token budget enforcement
    - Build RalphLoop orchestrator
    - Implement SecurityAnalyst agent

4. **Continue through remaining phases**
    - Follow task order in tasks.md
    - Run tests after each task
    - Mark tasks complete as you go

## Key Design Decisions

1. **Non-Breaking**: All existing Kilo Code features remain functional
2. **Integrated**: Reuses existing chat, webview, and provider infrastructure
3. **Modular**: Services are loosely coupled and independently testable
4. **Performant**: Incremental scanning, parallel analysis, virtualized UI
5. **Extensible**: Easy to add new scanners and export formats

## Success Criteria

Implementation complete when:

- ✅ All 10 user stories validated
- ✅ All 7 correctness properties tested
- ✅ Unit test coverage >80%
- ✅ Integration tests passing
- ✅ Performance targets met
- ✅ No breaking changes
- ✅ Documentation complete

## Estimated Timeline

**4-6 weeks** for full implementation:

- Week 1-2: UI Foundation + Core Services
- Week 3-4: Ralph Loop + Pipeline Integration
- Week 5: Export + Testing
- Week 6: Polish + Documentation

## Questions?

Refer to:

- `requirements.md` for user stories and acceptance criteria
- `design.md` for technical architecture and APIs
- `tasks.md` for step-by-step implementation guide
- `.ralphy/PRD.md` for original project context
- `.ralphy/scanner-architecture.md` for Ralph Loop details
