# BackBrain Security Scan Engine v2 — Architecture

## 1. Core Philosophy

**Differentiator**: Security threat modeling for vibe-coded projects.

We don't just scan for CVEs. We:

1. Understand what the product _should_ be
2. Think like security experts: "If building from scratch, what needs securing at each step?"
3. Verify those security requirements are actually implemented
4. Catch AI-generated coherence issues that pattern-matching tools miss

---

## 2. High-Level Pipeline

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                           SCAN ENGINE v2                                     │
├──────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌────────────────────────────────────────────────────────────────────────┐  │
│  │ PHASE 0: CHANGE DETECTION (Git Plumbing)                               │  │
│  │ • First scan = full scan                                               │  │
│  │ • Uses git hash-object & git diff --no-index (no commits needed)       │  │
│  │ • Scan frequency is configurable (per-user or global)                  │  │
│  └────────────────────────────────────────────────────────────────────────┘  │
│                                    ↓                                         │
│  ┌────────────────────────────────────────────────────────────────────────┐  │
│  │ PHASE 1: STATIC ANALYSIS (Parallel)                                    │  │
│  │ ├─ Semgrep (patterns, CWE coverage)                                    │  │
│  │ ├─ Gitleaks (secrets)                                                  │  │
│  │ ├─ Trivy (dependencies)                                                │  │
│  │ └─ Joern (deep flow analysis, CPG queries) [auto-installed]            │  │
│  └────────────────────────────────────────────────────────────────────────┘  │
│                                    ↓                                         │
│  ┌────────────────────────────────────────────────────────────────────────┐  │
│  │ PHASE 2: UNDERSTAND PROJECT                                            │  │
│  │ • Read: configs, docs, package.json, README, codebase structure        │  │
│  │ • Identify: framework, auth method, database, deployment, patterns     │  │
│  │ • Output: ProductProfile                                               │  │
│  └────────────────────────────────────────────────────────────────────────┘  │
│                                    ↓                                         │
│  ┌────────────────────────────────────────────────────────────────────────┐  │
│  │ PHASE 3: THREAT MODELING                                               │  │
│  │ • Simulate experts: "If building from scratch, what needs securing?"   │  │
│  │ • Generate checklist for each development phase                        │  │
│  │ • AI proposes flow partitions based on codebase structure              │  │
│  │ • Output: SecurityChecklist + FlowPartitions                           │  │
│  └────────────────────────────────────────────────────────────────────────┘  │
│                                    ↓                                         │
│  ┌────────────────────────────────────────────────────────────────────────┐  │
│  │ PHASE 4: RALPH LOOP ANALYSIS (Single Loop, Flow Groups Inside)         │  │
│  │ • One Ralph Loop processes all flow groups                             │  │
│  │ • Inside each loop: multiple Ralph Agents working on tasks             │  │
│  │ • Context Curator passes curated context between agents                │  │
│  │ • Learnings accumulate in progress.txt + AGENTS.md                     │  │
│  │ • Output: Per-flow findings                                            │  │
│  └────────────────────────────────────────────────────────────────────────┘  │
│                                    ↓                                         │
│  ┌────────────────────────────────────────────────────────────────────────┐  │
│  │ PHASE 5: EVAL & CONVERGENCE                                            │  │
│  │ • Aggregate curated contexts from all Ralph agents                     │  │
│  │ • Cross-flow analysis (issues spanning multiple flows)                 │  │
│  │ • Output: Converged findings                                           │  │
│  └────────────────────────────────────────────────────────────────────────┘  │
│                                    ↓                                         │
│  ┌────────────────────────────────────────────────────────────────────────┐  │
│  │ PHASE 6: FINAL VERIFICATION                                            │  │
│  │ • Verify ALL checklist items from threat model                         │  │
│  │ • Check all steps that should've been done from start to finish        │  │
│  │ • Output: Verification report + gaps                                   │  │
│  └────────────────────────────────────────────────────────────────────────┘  │
│                                    ↓                                         │
│  ┌────────────────────────────────────────────────────────────────────────┐  │
│  │ PHASE 7: SENTINEL SYNTHESIS                                            │  │
│  │ • Create groups of related findings                                    │  │
│  │ • Deduplicate across static + AI findings                              │  │
│  │ • Generate executive summary and display                               │  │
│  │ • Output: Final Report                                                 │  │
│  └────────────────────────────────────────────────────────────────────────┘  │
│                                                                              │
└──────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Ralph Loop with Flow Groups (Detail)

### 3.1 Key Clarification: Loop vs Agent

| Term                | What It Is                                                                  |
| ------------------- | --------------------------------------------------------------------------- |
| **Ralph Loop**      | The orchestration unit that handles ALL flows. Contains multiple agents.    |
| **Ralph Agent**     | Individual agent that performs a specific task within a loop. Starts fresh. |
| **Context Curator** | Service that curates and passes relevant context between agents.            |

### 3.2 How the Ralph Loop Works

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         SINGLE RALPH LOOP                                   │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌───────────────────────────────────────────────────────────────────────┐ │
│  │  FLOW GROUP 1: Authentication       FLOW GROUP 2: Data Access         │ │
│  │  ├─ Task: Analyze login.ts          ├─ Task: Analyze db.ts            │ │
│  │  ├─ Task: Analyze session.ts        ├─ Task: Analyze queries.ts       │ │
│  │  └─ Task: Analyze token.ts          └─ Task: Analyze models.ts        │ │
│  │                                                                        │ │
│  │  FLOW GROUP 3: API Layer            FLOW GROUP 4: Configuration       │ │
│  │  ├─ Task: Analyze routes/*          ├─ Task: Analyze .env handling    │ │
│  │  ├─ Task: Analyze middleware/*      └─ Task: Analyze config files     │ │
│  │  └─ Task: Analyze controllers/*                                       │ │
│  └───────────────────────────────────────────────────────────────────────┘ │
│                                                                             │
│  ITERATION 1: Fresh agent → Context Curator builds context → Analyze task  │
│       ↓                                                                     │
│  Findings + Learnings → Appended to progress.txt                           │
│       ↓                                                                     │
│  ITERATION 2: Fresh agent → Context Curator reads progress.txt → Next task │
│       ↓                                                                     │
│  Patterns discovered → Consolidated to "Codebase Patterns" section         │
│  ...                                                                        │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 3.3 Why Single Loop with Groups (Not Multiple Loops)

| Multiple Loops (per flow)                  | Single Loop with Groups                |
| ------------------------------------------ | -------------------------------------- |
| Learnings isolated per flow                | Learnings shared across ALL flows      |
| Auth loop doesn't know about data patterns | "Auth uses X" helps data flow analysis |
| Duplicate pattern discovery                | Patterns consolidated once             |
| More complexity to orchestrate             | Simpler orchestration                  |

---

## 4. Context Curator (Critical Component)

**Role**: Builds curated context for each fresh agent. Controls what gets passed.

```
┌─────────────────────────────────────────────────────────────────────────────┐
│  CONTEXT CURATOR                                                            │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  INPUT:                                                                     │
│  ├─ progress.txt (full file)                                                │
│  ├─ Current task info (which file, which flow)                              │
│  ├─ All prior findings                                                      │
│  └─ Token budget limit                                                      │
│                                                                             │
│  OUTPUT (Curated Context):                                                  │
│  ├─ ALWAYS: Codebase Patterns section from progress.txt                    │
│  ├─ ALWAYS: Current flow's checklist items                                  │
│  ├─ ALWAYS: Vibe-code examples for current file type                        │
│  ├─ SELECTIVE: Prior findings relevant to current task                      │
│  │   └─ Example: "db.ts had SQL injection" → relevant for queries.ts       │
│  │   └─ Example: "login.ts session handling" → relevant for session.ts     │
│  └─ CONTROLLED: Stays within token budget                                  │
│                                                                             │
│  LOGIC:                                                                     │
│  ├─ If current task imports file X → include findings from X               │
│  ├─ If current task is in same flow → include flow findings                │
│  ├─ If prior task found related pattern → include pattern                  │
│  └─ Prioritize by relevance score, trim if over budget                     │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 5. Memory Files

### 5.1 progress.txt (Append-only Learnings)

```
## Codebase Patterns
- Auth: NextAuth with JWT strategy
- DB: Prisma, always use parameterized queries
- Routes: Protected routes use authMiddleware
- Config: Secrets in .env, loaded via process.env

---

## 2024-01-26 15:00 - Task: auth/login.ts (Auth Flow)
**Findings:**
- [PASS] Password hashing with bcrypt (12 rounds)
- [FAIL] No rate limiting on login endpoint
- [FAIL] Verbose error messages leak username existence

**Learnings for future:**
- Session middleware located at src/middleware/session.ts
- User model has passwordAttempts field (could be used for lockout)

---

## 2024-01-26 15:05 - Task: api/routes/* (API Flow)
**Findings:**
- [PASS] 15/16 routes have authMiddleware
- [FAIL] /api/admin/settings missing authMiddleware (vibe-code issue!)

**Learnings for future:**
- Route pattern: app.router.get(path, ...middlewares, handler)
- Admin routes should match: /api/admin/*
```

### 5.2 AGENTS.md (Security Patterns for Future Agents)

```markdown
# Security Agent Instructions

## Discovered Patterns

### Authentication

- Middleware: `src/middleware/auth.ts`
- Pattern: `router.use(authMiddleware)` protects route
- JWT secret in: `process.env.JWT_SECRET`

### Database

- ORM: Prisma
- Safe: `prisma.user.findMany({ where: {...} })`
- Unsafe: `prisma.$queryRaw` - check for interpolation

### Vibe-Code Gotchas Found

- New routes often miss authMiddleware (check route patterns)
- AI sometimes imports non-existent packages
- Error handlers sometimes expose stack traces

## Files to Watch

- `src/routes/admin/*` - must have admin role check
- `.env` - must not be committed
- `**/config.*.ts` - check for hardcoded secrets
```

---

## 6. Pattern Storage (Remotely Updatable)

### Two-Tier System

| Tier                  | Location                   | Visibility        | Who Manages         |
| --------------------- | -------------------------- | ----------------- | ------------------- |
| **Internal Patterns** | Remote URL, cached locally | Hidden from users | Us (BackBrain team) |
| **User Patterns**     | Local config file          | User can see/edit | User                |

### Loading Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                      PATTERN LOADING                                        │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  At Scan Time:                                                              │
│  ├── Fetch from remote (if cache expired or missing)                        │
│  │   └── URL: https://patterns.backbrain.dev/v1/patterns.json              │
│  ├── Cache locally with 24h TTL                                             │
│  │   └── Path: .backbrain/cache/patterns.json                              │
│  ├── Load user patterns                                                     │
│  │   └── Path: ~/.backbrain/patterns.json                                  │
│  ├── Merge: Remote (base) + User (additions)                                │
│  └── Fallback: bundled patterns if fetch fails                              │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 7. Git-Based Change Detection (Without Commits)

### Using Git Plumbing Commands

```bash
# Calculate hash of a file (without adding to repo)
git hash-object <file>

# Compare two files using Git's diff engine
git diff --no-index <file1> <file2>
```

### Change Detection Flow

```
On First Scan:
├── Scan entire codebase
├── Save file hashes to .backbrain/scan-state.json
└── Store: hash map, timestamp, findings

On Subsequent Scans:
├── Compare current hashes to saved hashes
├── Identify: changed, new, deleted files
├── Run impact analysis: files that import changed files
└── Scan only: changed + new + impacted files
```

---

## 8. Threat Modeling (Karpathy Method)

Simulate a panel of security experts:

```
"Imagine a panel of security experts reviewing this project:
 - A penetration tester
 - A secure code reviewer
 - A compliance auditor
 - A DevSecOps engineer

If this project was about to be built from scratch, what would each expert
say needs to be done at every step from idea to deployment to make it secure?

Phase by phase:
1. Design phase - What security decisions should be made?
2. Implementation phase - What controls must be coded?
3. Configuration phase - What settings must be correct?
4. Deployment phase - What must be secured in infrastructure?
5. Post-deployment - What monitoring/maintenance is needed?

Be exhaustive. Think of edge cases. Create a checklist."
```

---

## 9. Flow Identification (AI-Proposed)

AI reads codebase and proposes flow groups:

```
Input: Directory structure, file names, imports, static findings

Output:
{
  "flows": [
    {
      "name": "Authentication",
      "files": ["auth/*", "middleware/auth.ts"],
      "priority": 1,
      "checklist_focus": ["password handling", "session", "tokens"]
    },
    {
      "name": "Data Access",
      "files": ["db/*", "models/*", "prisma/*"],
      "priority": 2,
      "checklist_focus": ["injection", "access control", "encryption"]
    }
  ]
}
```

---

## 10. Summary of Decisions

| Aspect                  | Decision                                            |
| ----------------------- | --------------------------------------------------- |
| **Loop structure**      | Single Ralph Loop with flow groups inside           |
| **Context passing**     | Context Curator curates per-task (not all findings) |
| **Memory files**        | progress.txt (append-only) + AGENTS.md (patterns)   |
| **Pattern updates**     | Remote fetch + local cache, user additions separate |
| **Flow identification** | AI proposes based on codebase structure             |
| **Change detection**    | Git plumbing commands (no commits needed)           |
| **Scan frequency**      | Configurable per-user and global                    |
| **Static tools**        | Semgrep, Gitleaks, Trivy, Joern (auto-installed)    |
| **SonarQube**           | Leave out for v1                                    |
