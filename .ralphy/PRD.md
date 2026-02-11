# BackBrain Security Integration into Kilo Code

## Overview

Integrate BackBrain's security scanning capabilities into the Kilo Code VS Code extension. The security panel becomes the primary UI, with agentic development as a secondary tab.

## Goals

1. **Security-first UI** - Security panel as default tab, agentic development as secondary
2. **Integrated chat** - Chat interface within security panel for issue discussion/fixing
3. **External IDE export** - Send issues to Cursor, Antigravity, Windsurf, Cline, etc.
4. **Scan Engine v2** - Ralph Loop architecture for deep security analysis
5. **Context curation** - Smart context selection for fresh agents

## Non-Goals

- Replacing Kilo Code's existing agentic coding features
- Building a standalone security tool (this integrates into Kilo Code)
- Supporting non-VS Code IDEs initially

---

## Architecture

### Key Components

```
┌─────────────────────────────────────────────────────────┐
│                    VS Code Extension                     │
├─────────────────────────────────────────────────────────┤
│  ┌─────────────────┐  ┌─────────────────────────────┐  │
│  │  Security Panel │  │  Agentic Development Tab    │  │
│  │  (Default Tab)  │  │  (Existing Kilo Code UI)    │  │
│  │                 │  │                             │  │
│  │  ┌───────────┐  │  │                             │  │
│  │  │IssueList  │  │  │                             │  │
│  │  └───────────┘  │  │                             │  │
│  │  ┌───────────┐  │  │                             │  │
│  │  │SecurityChat│ │  │                             │  │
│  │  └───────────┘  │  │                             │  │
│  └─────────────────┘  └─────────────────────────────┘  │
├─────────────────────────────────────────────────────────┤
│                    Scan Engine v2                        │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │Context Curator│  │ Ralph Loop   │  │Security Agent│  │
│  └──────────────┘  └──────────────┘  └──────────────┘  │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │Scan State Mgr│  │Product Profile│ │Threat Modeler│  │
│  └──────────────┘  └──────────────┘  └──────────────┘  │
└─────────────────────────────────────────────────────────┘
```

### Ralph Loop Flow

```
1. Change Detection (git-based)
2. Static Analysis (parallel scanners)
3. Product Profiling (detect tech stack)
4. Threat Modeling (generate checklist)
5. Ralph Loop:
   └── For each task:
       ├── Context Curator builds curated context
       ├── Fresh agent analyzes task
       ├── Findings → progress.txt
       └── Patterns → AGENTS.md
6. Verification
7. Final Report
```

---

## Tasks

### Phase 1: Infrastructure ✅

- [x] **1.1** Create prd.yaml with task definitions
- [x] **1.2** Create AGENTS.md with codebase patterns
- [x] **1.3** Create progress.txt for learnings
- [x] **1.4** Create agent prompts for manual simulation

### Phase 2: Security Panel UI

- [ ] **2.1** Add two-tab structure to App.tsx (Security default, Agentic secondary)
- [ ] **2.2** Create IssueList.tsx with severity badges, filtering, multi-select
- [ ] **2.3** Create SecurityChat.tsx integrating existing chat components
- [ ] **2.4** Wire up webview message handlers for security actions

### Phase 3: Scan Engine Core

- [ ] **3.1** Create scan-state-manager.ts (git hash-object, incremental scanning)
- [ ] **3.2** Create product-profiler.ts (detect framework, auth, db, deployment)
- [ ] **3.3** Create threat-modeler.ts (Karpathy method, security checklist)
- [ ] **3.4** Create config-rules-scanner.ts (deterministic rules, no AI)

### Phase 4: Ralph Loop

- [ ] **4.1** Create context-curator.ts (token budget, relevance scoring)
- [ ] **4.2** Create task-partitioner.ts (flow group ordering, dependencies)
- [ ] **4.3** Create ralph-loop.ts (orchestration, iteration control)
- [ ] **4.4** Create security-analyst.ts (analysis agent interface)

### Phase 5: IDE Export

- [ ] **5.1** Create ide-export.ts (format for Cursor/Cline/etc.)
- [ ] **5.2** Add copy-to-clipboard with context
- [ ] **5.3** Add "Send to IDE" buttons in IssueList

---

## File Mapping

| New File              | Location                              | Purpose           |
| --------------------- | ------------------------------------- | ----------------- |
| SecurityPanel.tsx     | `webview-ui/src/components/security/` | Main container    |
| IssueList.tsx         | `webview-ui/src/components/security/` | Issue display     |
| SecurityChat.tsx      | `webview-ui/src/components/security/` | Chat integration  |
| scan-state-manager.ts | `src/services/security/`              | Git-based state   |
| product-profiler.ts   | `src/services/security/`              | Tech detection    |
| threat-modeler.ts     | `src/services/security/`              | Checklist gen     |
| context-curator.ts    | `src/services/security/`              | Context curation  |
| ralph-loop.ts         | `src/services/security/`              | Orchestration     |
| security-analyst.ts   | `src/services/security/`              | Agent interface   |
| ide-export.ts         | `src/services/security/`              | Export formatting |

---

## Context Required

Each agent should read:

1. **Always**: `.ralphy/AGENTS.md` (codebase patterns)
2. **Always**: `.ralphy/progress.txt` (recent findings)
3. **Per-task**: Files listed in `prd.yaml` under `context_required`

## Token Budget

- Max context: 8000 tokens
- Priority: codebase_patterns > current_task > prior_findings > examples

---

## Success Criteria

1. Security panel opens as default tab
2. Can run a scan and see issues in IssueList
3. Can select issues and discuss with chat
4. Can export issues to external IDEs
5. Incremental scans work (only changed files)
