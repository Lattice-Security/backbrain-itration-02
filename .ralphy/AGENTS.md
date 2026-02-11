# AGENTS.md - Codebase Patterns for Security Integration

This file contains discovered patterns and conventions that help agents understand the Kilo Code codebase. Updated by each agent session during security integration.

## Project Overview

**Kilo Code** is a VS Code extension for AI-powered coding assistance with 500+ AI model support.
We are integrating **BackBrain** security scanning capabilities with Ralph Loop architecture.

### Monorepo Structure

```
kilo-code/
├── src/                     # VS Code extension (core logic, API providers, tools)
│   ├── api/providers/       # 50+ AI provider implementations
│   ├── core/tools/          # Tool implementations (ReadFile, ApplyDiff, etc.)
│   ├── services/            # Services (MCP, browser, checkpoints, code-index, review)
│   └── extension.ts         # Extension entry point
├── webview-ui/              # React frontend (chat UI, settings, components)
│   ├── src/components/      # React components (chat, settings, security)
│   ├── src/context/         # React context providers
│   └── src/hooks/           # Custom React hooks
├── packages/                # Shared packages
│   ├── core/                # Core utilities (custom tools, message utils)
│   ├── agent-runtime/       # Standalone agent runtime (spawn agents without VS Code)
│   ├── types/               # Shared TypeScript types
│   └── ipc/                 # Inter-process communication
├── cli/                     # Standalone CLI package
└── apps/                    # E2E tests, Storybook, docs
```

---

## Critical Patterns

### 1. File Modification Markers (kilocode_change)

**REQUIRED** for all modifications to core extension code (files that exist in upstream Roo Code):

```typescript
// New files:
// kilocode_change - new file

// Multi-line changes:
// kilocode_change start
const foo = 1
const bar = 2
// kilocode_change end

// Single line:
const value = 42 // kilocode_change
```

**Directories that DON'T need markers** (Kilo Code-specific):

- `cli/` - CLI package
- `jetbrains/` - JetBrains plugin
- `agent-manager/` directories
- Any path containing `kilocode` in filename or directory name
- `src/services/ghost/` - Ghost service
- `src/services/security/` - NEW: Security services (our new code)

**Directories that REQUIRE markers**:

- `src/` (except Kilo-specific subdirectories above)
- `webview-ui/`
- `packages/` (shared packages)

### 2. Test Conventions

**Framework:** Vitest (functions like `vi`, `describe`, `test`, `it` are globally available via tsconfig.json)

**File Naming:**

- Monorepo default: `.spec.ts` / `.spec.tsx`
- CLI package exception: `.test.ts` / `.test.tsx`

**Running Tests:**

| Location      | Command                                       | Example                                       |
| ------------- | --------------------------------------------- | --------------------------------------------- |
| `src/`        | `cd src && pnpm test path/to/file`            | `cd src && pnpm test services/review.spec.ts` |
| `webview-ui/` | `cd webview-ui && pnpm test src/path/to/file` | `cd webview-ui && pnpm test src/App.spec.tsx` |
| `cli/`        | `cd cli && pnpm test path/to/file`            | `cd cli && pnpm test src/cli.test.ts`         |

**CRITICAL:** Never run tests from project root - causes "vitest: command not found" error.

**Test Coverage Requirements:**

- All new code must have test coverage
- All tests must pass before completion
- Never use empty catch blocks in tests

### 3. Service Architecture Pattern

**Location:** `src/services/`

**Pattern:** Class-based services with dependency injection via constructor options

```typescript
// Define options interface
interface ServiceOptions {
	cwd: string
	// other dependencies
}

// Service class
export class MyService {
	private cwd: string

	constructor(options: ServiceOptions) {
		this.cwd = options.cwd
	}

	async doSomething(): Promise<Result> {
		// implementation
	}
}

// Registration in extension.ts
const myService = new MyService({ cwd: workspaceRoot })
```

**Examples to study:**

- `src/services/review/ReviewService.ts` - Git-based change detection
- `src/services/checkpoints/` - State management
- `src/services/mcp/McpHub.ts` - Service coordination

### 4. Webview Communication Protocol

**Location:** `src/shared/WebviewMessage.ts`

**Pattern:** Discriminated union with `type` field for type-safe messaging

```typescript
// Extension → Webview messages
type ExtensionMessage =
	| { type: "action"; action: "chatButtonClicked" }
	| { type: "state"; state: ExtensionState }
	| { type: "securityScanProgress"; phase: string; progress: number }

// Webview → Extension messages
type WebviewMessage = { type: "newTask"; text: string } | { type: "startSecurityScan"; fullScan?: boolean }
```

**Message Flow:**

1. Webview sends message: `vscode.postMessage({ type: "startSecurityScan" })`
2. Extension receives in message handler
3. Extension processes and sends response
4. Webview receives via `window.addEventListener("message", ...)`

### 5. React Component Architecture

**Location:** `webview-ui/src/components/`

**State Management:**

- Global state: `ExtensionStateContext` (see `webview-ui/src/context/ExtensionStateContext.tsx`)
- Local state: React hooks (`useState`, `useEffect`, etc.)
- Custom hooks: `webview-ui/src/hooks/`

**Styling:**

- **REQUIRED:** Use Tailwind CSS classes (not inline styles)
- VSCode CSS variables must be added to `webview-ui/src/index.css` before use
- Example: `<div className="text-md text-vscode-descriptionForeground mb-2" />`

**Component Pattern:**

```tsx
import React, { useState } from "react"
import { useExtensionState } from "@src/context/ExtensionStateContext"
import { vscode } from "@src/utils/vscode"

interface MyComponentProps {
	onAction: () => void
}

const MyComponent: React.FC<MyComponentProps> = ({ onAction }) => {
	const { theme, filePaths } = useExtensionState()
	const [localState, setLocalState] = useState<string>("")

	const handleClick = () => {
		vscode.postMessage({ type: "myAction", data: localState })
	}

	return <div className="flex flex-col gap-2">{/* component content */}</div>
}

export default MyComponent
```

**Tab Navigation Pattern (App.tsx):**

```typescript
type Tab = "chat" | "settings" | "history" | "security" // Add new tabs here

const tabsByMessageAction: Partial<Record<NonNullable<ExtensionMessage["action"]>, Tab>> = {
	chatButtonClicked: "chat",
	securityButtonClicked: "security", // Map button clicks to tabs
}
```

### 6. Agent Runtime Integration

**Location:** `packages/agent-runtime/`

**Purpose:** Spawn isolated agent processes without VS Code (for Ralph Loop)

**Pattern:**

```typescript
import { fork } from "child_process"

const agent = fork(require.resolve("@kilocode/agent-runtime/process"), [], {
	env: {
		AGENT_CONFIG: JSON.stringify({
			workspace: workspacePath,
			providerSettings: { apiProvider: "anthropic", apiKey: "..." },
			mode: "code",
			autoApprove: false,
		}),
	},
	stdio: ["pipe", "pipe", "pipe", "ipc"],
})

agent.on("message", (msg) => {
	if (msg.type === "ready") {
		agent.send({ type: "sendMessage", payload: { type: "newTask", text: "Analyze security" } })
	}
})
```

**Detecting Agent Context:**

```typescript
if (process.env.AGENT_CONFIG) {
	// Running as spawned agent - disable worker pools, etc.
}
```

**State Management:** Read-shared, write-isolated pattern

- Read: Get config from extension via `provider.getState()`
- Write: Inject state via `AGENT_CONFIG` env var when spawning

### 7. Git Utilities

**Location:** `src/utils/git.ts`

**Available Functions:**

- `getCurrentBranch(cwd: string): Promise<string | null>`
- `getUncommittedFiles(cwd: string): Promise<GitFileChange[]>`
- `getBranchFilesChanged(cwd: string, baseBranch: string): Promise<GitFileChange[]>`
- `hasUncommittedChanges(cwd: string): Promise<boolean>`
- `detectBaseBranch(cwd: string): Promise<string>`
- `isOnBaseBranch(cwd: string): Promise<boolean>`

**Usage Example (from ReviewService):**

```typescript
import { getCurrentBranch, getUncommittedFiles } from "../../utils/git"

const currentBranch = await getCurrentBranch(this.cwd)
const uncommittedFiles = await getUncommittedFiles(this.cwd)
```

**For Security Integration:**

- Use `git hash-object` for file hashing (no commits needed)
- Track changed files for incremental scanning
- Detect impacted files via import analysis

---

## Security Integration Specific Patterns

### Existing Review Service (Foundation)

**Location:** `src/services/review/ReviewService.ts`

**Key Learnings:**

- Lightweight git-based change detection
- Uses git utilities for scope detection
- Returns file summaries with status (A/M/D/R/C/U)
- Converts git status codes to FileStatus enum
- Good foundation for scan state management

**Pattern to Replicate:**

```typescript
interface ReviewServiceOptions {
	cwd: string
}

export class ReviewService {
	private cwd: string

	constructor(options: ReviewServiceOptions) {
		this.cwd = options.cwd
	}

	async getScopeInfo(): Promise<ReviewScopeInfo> {
		// Use git utilities to detect changes
		const hasUncommitted = await hasUncommittedChanges(this.cwd)
		const uncommittedFiles = hasUncommitted ? await getUncommittedFiles(this.cwd) : []
		// Return structured info
	}
}
```

### Extension State Context Pattern

**Location:** `webview-ui/src/context/ExtensionStateContext.tsx`

**Key Learnings:**

- Global state management for webview
- Extends `ExtensionState` from `@roo-code/types`
- Provides state + setter functions
- Persists to localStorage where appropriate

**Pattern for Security State:**

```typescript
export interface ExtensionStateContextType extends ExtensionState {
	// Security-specific state
	securityIssues?: SecurityIssue[]
	securityScanProgress?: ScanProgress
	selectedIssueIds?: string[]

	// Setters
	setSecurityIssues: (issues: SecurityIssue[]) => void
	setSecurityScanProgress: (progress: ScanProgress) => void
	setSelectedIssueIds: (ids: string[]) => void
}
```

### Component Directory Structure

**Location:** `webview-ui/src/components/security/` (NEW)

**Expected Structure:**

```
webview-ui/src/components/security/
├── SecurityPanel.tsx          # Container component
├── IssueList.tsx              # Issue list with filters
├── SecurityChat.tsx           # Chat integration
└── __tests__/
    ├── SecurityPanel.spec.tsx
    ├── IssueList.spec.tsx
    └── SecurityChat.spec.tsx
```

**Reuse Existing Components:**

- `webview-ui/src/components/chat/ChatView.tsx` - Chat UI
- `webview-ui/src/components/chat/ChatInput.tsx` - Chat input
- `webview-ui/src/components/ui/` - UI primitives (buttons, tooltips, etc.)

---

## Files to Watch / Modify

| File                                               | Purpose                                  | Markers Needed? |
| -------------------------------------------------- | ---------------------------------------- | --------------- |
| `src/extension.ts`                                 | Extension entry point, register commands | YES             |
| `webview-ui/src/App.tsx`                           | Main UI, add security tab                | YES             |
| `src/shared/WebviewMessage.ts`                     | Add security message types               | YES             |
| `webview-ui/src/context/ExtensionStateContext.tsx` | Add security state                       | YES             |
| `src/services/security/` (NEW)                     | Security services                        | NO              |
| `webview-ui/src/components/security/` (NEW)        | Security UI components                   | NO              |
| `src/utils/git.ts`                                 | Git utilities (reference only)           | NO (read-only)  |
| `packages/agent-runtime/`                          | Agent spawning (reference only)          | NO (read-only)  |

---

## Common Gotchas

### 1. Vibe-Code Issues (AI-Specific)

Based on BackBrain research, watch for:

- **Missing authMiddleware** - New routes often miss auth checks
- **Hallucinated imports** - AI imports packages that don't exist
- **Inconsistent naming** - `userService` vs `UserService`
- **Unhandled promises** - Missing `.catch()` or try/catch
- **Type mismatches** - Assuming types without checking interfaces

### 2. Build & Lint Issues

- Never disable lint rules without explicit approval
- Run `pnpm check-types` before committing
- Run `pnpm lint` to catch issues early
- Build with `pnpm build` to generate `.vsix`

### 3. Error Handling

- Never use empty catch blocks
- Always log or handle errors explicitly
- Consider user impact when deciding to throw vs log
- Provide actionable error messages

### 4. Styling Issues

- Don't use inline `style` objects - use Tailwind classes
- VSCode CSS variables must be in `webview-ui/src/index.css` first
- Check existing components for styling patterns
- Use `className` not `class`

---

## Changesets

Each PR requires a changeset (unless documentation-only):

```bash
pnpm changeset
```

Format in `.changeset/<random-name>.md`:

```md
---
"kilo-code": patch
---

Brief user-focused description
```

- `patch` for fixes, `minor` for features, `major` for breaking changes
- Keep concise - appears in release notes
- User-focused, not technical

---

## Next Steps for Security Integration

### Phase 1: UI Foundation (Current)

- ✅ Task 1.1: PRD.yaml created
- ✅ Task 1.2: AGENTS.md enhanced with patterns
- 🔄 Task 1.3: Create Ralph/Ralphy prompts
- 🔄 Task 2.1: Add security tab to App.tsx
- 🔄 Task 2.2: Create IssueList component
- 🔄 Task 2.3: Create SecurityChat component

### Phase 2: Core Services (Next)

- Task 3.1: Create scan-state-manager.ts
- Task 3.2: Create product-profiler.ts
- Task 3.3: Create threat-modeler.ts

### Phase 3: Ralph Loop (Future)

- Task 4.1: Create context-curator.ts
- Task 4.2: Create ralph-loop.ts

---

_Last Updated: 2026-01-30 (Task 1.2 - Enhanced with comprehensive patterns)_
_Next Agent: Use these patterns when implementing Phase 1 UI components_
