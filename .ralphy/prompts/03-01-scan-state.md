# Task 3.1: Create Scan State Manager

# ====================================

# Copy this prompt to a new chat session in your IDE.

## YOUR ROLE

You are a Ralph Agent implementing Task 3.1: Creating the scan state manager.

## PROJECT CONTEXT

**Goal:** Git-based change detection for incremental security scanning.
**Location:** /home/v3idt/Documents/backbrain-itration-02
**Your Focus:** src/services/security/scan-state-manager.ts

## REQUIRED READING

Before making changes, read these files:

1. `.ralphy/AGENTS.md` - Codebase patterns
2. `.ralphy/progress.txt` - Prior findings
3. `src/utils/git.ts` - Existing git utilities to leverage
4. `src/services/review/ReviewService.ts` - Similar pattern to follow
5. `todo/scanner-architecture.md` - Full architecture specification

## YOUR TASK

**Create scan-state-manager.ts with:**

1. **State Storage:**

    - Store in `.backbrain/scan-state.json`
    - Track: file hashes, last scan time, findings

2. **Git Integration:**

    ```typescript
    // Use git plumbing (no commits needed)
    git hash-object <file>  // Get file hash
    git diff --no-index <a> <b>  // Compare files
    ```

3. **Core Methods:**

    ```typescript
    export class ScanStateManager {
    	constructor(private cwd: string) {}

    	async load(): Promise<ScanState>
    	async save(state: ScanState): Promise<void>
    	async computeScanScope(): Promise<ScanScope>
    	async getChangedFiles(): Promise<ChangedFile[]>
    }
    ```

4. **ScanScope Logic:**
    - First scan = full scan
    - Subsequent = only changed/new/impacted files
    - Track files that import changed files (impact analysis)

## REFERENCE IMPLEMENTATION

From `todo/scanner-architecture.md`:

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

## TYPE DEFINITIONS

```typescript
interface ScanState {
	version: string
	lastScan: string // ISO date
	fileHashes: Record<string, string> // path -> hash
	findings: SecurityIssue[]
}

interface ScanScope {
	fullScan: boolean
	filesToScan: string[]
	filesDeleted: string[]
	impactedFiles: string[] // Files importing changed files
}
```

## DELIVERABLES

1. New `src/services/security/scan-state-manager.ts`
2. Types in `src/services/security/types.ts`
3. Tests in `src/services/security/__tests__/scan-state-manager.spec.ts`

## WHEN DONE

Append to `.ralphy/progress.txt`:

```
## 2026-01-XX - Task: 3.1 Scan State Manager
**Findings:**
- [list what you implemented]

**Learnings for future agents:**
- [any new patterns discovered]
```

---

**BEGIN TASK NOW**
