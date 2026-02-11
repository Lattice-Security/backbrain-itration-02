# BackBrain Scan Engine v2 - Implementation PRD

## Project Overview

Implement the security scan engine v2 for BackBrain, featuring:

- Single Ralph Loop with flow groups
- Context Curator for smart context passing
- Threat modeling and checklist generation
- Remotely updatable vibe-code patterns
- Git-based incremental scanning

**Branch**: `feature/scan-engine-v2`
**Location**: `/home/v3idt/Documents/BackBrain`

---

## Tasks

### Phase 1: Core Infrastructure

- [x] **1.1 Create scan state manager**

    - Create `packages/core/src/services/scan-state-manager.ts`
    - Implement: `load()`, `save()`, `computeScanScope()`
    - Use `git hash-object` for file hashing (no commits needed)
    - Use `git diff --no-index` for diff content
    - Store state in `.backbrain/scan-state.json`
    - Tests: `tests/scan-state-manager.test.ts`

- [x] **1.2 Create progress file manager**

    - Create `packages/core/src/services/progress-manager.ts`
    - File location: `.backbrain/progress.txt`
    - Implement: `appendFinding()`, `appendLearning()`, `getCodebasePatterns()`, `consolidatePattern()`
    - Format: "Codebase Patterns" section at top, dated entries below
    - Tests: `tests/progress-manager.test.ts`

- [ ] **1.3 Create agents.md manager**
    - Create `packages/core/src/services/agents-md-manager.ts`
    - File location: `.backbrain/AGENTS.md`
    - Implement: `addPattern()`, `getPatterns()`, `getPatternsForFlow()`
    - Tests: `tests/agents-md-manager.test.ts`

---

### Phase 2: Pattern System

- [x] **2.1 Create pattern loader with remote fetch**

    - Create `packages/core/src/services/pattern-loader.ts`
    - Remote URL: configurable, default `https://patterns.backbrain.dev/v1/patterns.json`
    - Local cache: `.backbrain/cache/patterns.json` with 24h TTL
    - User patterns: `~/.backbrain/patterns.json`
    - Implement: `loadPatterns()`, `mergePatterns()`, `refreshFromRemote()`
    - Fallback: bundled patterns if fetch fails
    - Tests: `tests/pattern-loader.test.ts`

- [ ] **2.2 Define pattern types and bundled patterns**
    - Create `packages/core/src/types/patterns.ts`
    - Interface: `VibePattern { id, name, description, category, detection_hint, example, severity }`
    - Create `packages/core/src/config/bundled-patterns.ts` with initial patterns:
        - Auth inconsistency pattern
        - Hallucinated import pattern
        - Missing middleware pattern
        - Hardcoded secrets pattern
        - Debug mode enabled pattern

---

### Phase 3: Product Understanding

- [x] **3.1 Create product profiler**

    - Create `packages/core/src/agents/product-profiler.ts`
    - Reads: package.json, README, tsconfig, directory structure
    - Identifies: framework, auth method, database, deployment target
    - Output: `ProductProfile` interface
    - Should detect common stacks: Next.js, Express, Nest.js, etc.
    - Tests: `tests/product-profiler.test.ts`

- [x] **3.2 Create threat modeler**
    - Create `packages/core/src/agents/threat-modeler.ts`
    - Input: ProductProfile
    - Uses Karpathy method: simulate panel of security experts
    - Generates: SecurityChecklist with items per development phase
    - Proposes: FlowGroups based on codebase structure
    - Tests: `tests/threat-modeler.test.ts`

---

### Phase 4: Context Curator

- [x] **4.1 Create context curator service**

    - Create `packages/core/src/services/context-curator.ts`
    - Input: progress.txt, current task, all prior findings, token budget
    - Output: CuratedContext object
    - Logic:
        - ALWAYS include: Codebase Patterns section
        - ALWAYS include: Current flow checklist items
        - ALWAYS include: Relevant vibe-code examples
        - SELECTIVE: Prior findings relevant to current task (import relationships)
    - Implement relevance scoring
    - Implement token budget enforcement
    - Tests: `tests/context-curator.test.ts`

- [x] **4.2 Create task partitioner**
    - Create `packages/core/src/services/task-partitioner.ts`
    - Input: FlowGroups, files to scan
    - Output: Ordered list of tasks with flow assignments
    - Respects flow group priorities
    - Each task = one file or small set of related files
    - Tests: `tests/task-partitioner.test.ts`

---

### Phase 5: Ralph Loop Implementation

- [x] **5.1 Create ralph loop orchestrator**

    - Create `packages/core/src/services/ralph-loop.ts`
    - Single loop processing all flow groups
    - Each iteration:
        1. Call Context Curator for curated context
        2. Spawn fresh agent with curated context
        3. Agent analyzes ONE task
        4. Append findings to progress.txt
        5. Check if patterns should be consolidated
        6. Move to next task
    - Stop condition: all tasks complete
    - Tests: `tests/ralph-loop.test.ts`

- [x] **5.2 Create security analyst agent**
    - Create `packages/core/src/agents/security-analyst.ts`
    - Receives: CuratedContext
    - Analyzes: Single file/task for security issues
    - Returns: Findings + learnings
    - Uses vibe-code examples from context
    - Checks against checklist items
    - Tests: `tests/security-analyst.test.ts`

---

### Phase 6: Static Analysis Integration

- [ ] **6.1 Create Joern adapter**

    - Create `packages/core/src/adapters/joern-scanner.ts`
    - Auto-install Joern if not present
    - Implement: `initialize()`, `generateCPG()`, `runSecurityScan()`, `runQuery()`
    - Parse Joern JSON output to SecurityIssue format
    - Tests: `tests/joern-scanner.test.ts`

- [x] **6.2 Create deterministic config rules**
    - Create `packages/core/src/adapters/config-rules-scanner.ts`
    - Rules: DEBUG=true, permissive CORS, hardcoded secrets, NODE_ENV checks
    - Fast, no AI needed
    - Tests: `tests/config-rules-scanner.test.ts`

---

### Phase 7: Pipeline Integration

- [ ] **7.1 Update scan orchestrator**

    - Modify `packages/core/src/services/scan-orchestrator.ts`
    - Add new phases: Change Detection, Product Understanding, Threat Modeling
    - Integrate Ralph Loop
    - Wire up all new components
    - Emit events for each phase
    - Tests: Update `tests/scan-orchestrator.test.ts`

- [x] **7.2 Create final verification phase**
    - Create `packages/core/src/services/verification-service.ts`
    - Input: SecurityChecklist, all findings
    - Check each checklist item: implemented? correct? consistent?
    - Output: VerificationReport with gaps
    - Tests: `tests/verification-service.test.ts`

---

### Phase 8: Extension Integration

- [ ] **8.1 Add scan configuration UI**

    - Update extension to allow configuring scan frequency
    - Add settings for remote pattern URL
    - Add user pattern file path setting

- [ ] **8.2 Display new scan phases in UI**
    - Show progress through all 7 phases
    - Display ProductProfile summary
    - Display SecurityChecklist
    - Show flow group progress

---

## Acceptance Criteria

For each task:

1. Code compiles without errors
2. Tests pass
3. Integrates with existing code
4. Follows existing patterns in codebase
5. Has appropriate error handling

## Notes for AI Agent

- This is a TypeScript project using monorepo structure
- Core logic in `packages/core/`
- Extension code in `packages/extension/`
- Existing agents in `packages/core/src/agents/`
- Existing services in `packages/core/src/services/`
- Run `npm test` to verify changes
- Check existing code patterns before implementing
