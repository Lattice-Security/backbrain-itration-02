# BackBrain Security Integration - Design Document

## 1. Overview

This design document specifies how BackBrain's security scanning capabilities will be integrated into Kilo Code, transforming it into a security-first development tool while preserving existing agentic coding features.

### 1.1 Design Principles

- **Non-Breaking**: Existing Kilo Code features remain fully functional
- **Integrated**: Security features use existing Kilo Code infrastructure
- **Modular**: Components are loosely coupled and testable
- **Performant**: Scans complete quickly, UI remains responsive
- **Extensible**: Easy to add new scanners and analysis types

### 1.2 Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                    VS Code Extension Layer                       │
│  ┌──────────────────┐  ┌──────────────────────────────────┐    │
│  │  Extension Host  │  │  Webview (React)                 │    │
│  │  src/extension.ts│  │  ┌────────────┐  ┌────────────┐  │    │
│  │                  │◄─┤  │ Security   │  │ Agentic    │  │    │
│  │  Commands        │  │  │ Panel      │  │ Dev Panel  │  │    │
│  │  Services        │  │  │ (Default)  │  │            │  │    │
│  └──────────────────┘  │  └────────────┘  └────────────┘  │    │
│           │            └──────────────────────────────────────┘    │
│           ▼                                                       │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │           Security Service Layer                          │   │
│  │  src/services/security/                                   │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

## 2. Component Design

### 2.1 UI Layer (Webview)

#### 2.1.1 Tab Navigation Structure

**File**: `webview-ui/src/App.tsx`

**Design**:

- Add tab state management to App component
- Two tabs: "Security" (default) and "Agentic Development"
- Tab state persisted in localStorage
- Smooth transitions without remounting components

**Interface**:

```typescript
interface TabState {
	activeTab: "security" | "agentic"
	securityState?: SecurityPanelState
	agenticState?: AgenticPanelState
}
```

**Validates**: Requirements US-1 (Security-First Interface)

#### 2.1.2 SecurityPanel Component

**File**: `webview-ui/src/components/security/SecurityPanel.tsx`

**Design**:

- Container component managing security UI state
- Two-column layout: IssueList (left) + SecurityChat (right)
- Responsive: collapses to single column on narrow screens
- Uses existing VSCode theming

**Props**:

```typescript
interface SecurityPanelProps {
	onScanStart: () => void
	onIssueSelect: (issueIds: string[]) => void
	onExport: (format: ExportFormat) => void
}
```

**Validates**: Requirements US-3, US-4 (Issue Visualization, Chat)

#### 2.1.3 IssueList Component

**File**: `webview-ui/src/components/security/IssueList.tsx`

**Design**:

- Virtualized list for performance (react-window)
- Severity badges with color coding (Critical=red, High=orange, Medium=yellow, Low=blue)
- Multi-select with checkboxes
- Filter controls: severity, type, file path
- Click to navigate to code location

**State**:

```typescript
interface IssueListState {
	issues: SecurityIssue[]
	selectedIds: Set<string>
	filters: IssueFilters
	sortBy: "severity" | "file" | "type"
}

interface SecurityIssue {
	id: string
	severity: "critical" | "high" | "medium" | "low"
	type: string
	title: string
	description: string
	file: string
	line: number
	column?: number
	cwe?: string
	fixSuggestion?: string
}
```

**Validates**: Requirements US-3 (Issue Visualization)

#### 2.1.4 SecurityChat Component

**File**: `webview-ui/src/components/security/SecurityChat.tsx`

**Design**:

- Reuses existing chat components from `webview-ui/src/components/chat/`
- Context-aware: selected issues automatically included in chat context
- Action buttons: "Fix Selected", "Explain", "Export"
- Message history per issue selection

**Integration**:

```typescript
// Reuse existing chat infrastructure
import { ChatView } from "../chat/ChatView"
import { ChatInput } from "../chat/ChatInput"

// Extend with security-specific context
interface SecurityChatContext {
	selectedIssues: SecurityIssue[]
	productProfile?: ProductProfile
	relatedCode?: string
}
```

**Validates**: Requirements US-4 (Interactive Security Chat)

#### 2.1.5 Webview Message Protocol

**File**: `src/shared/WebviewMessage.ts` (extend existing)

**New Message Types**:

```typescript
type WebviewMessage =
	| { type: "startSecurityScan"; fullScan?: boolean }
	| { type: "securityScanProgress"; phase: ScanPhase; progress: number }
	| { type: "securityScanComplete"; issues: SecurityIssue[] }
	| { type: "selectSecurityIssues"; issueIds: string[] }
	| { type: "exportSecurityIssues"; format: ExportFormat; issueIds: string[] }
	| { type: "copyToClipboard"; content: string; format: ExportFormat }
	| { type: "clipboardCopySuccess"; format: ExportFormat }
	| { type: "clipboardCopyError"; error: string }
	| { type: "navigateToIssue"; file: string; line: number }
// ... existing message types
```

**Message Flow for Clipboard Operations**:

```
User clicks "Copy for Cursor" button in IssueList
    ↓
Webview sends { type: 'copyToClipboard', content, format: 'cursor' }
    ↓
Extension calls IdeExportService.copyToClipboard()
    ↓
Content copied to clipboard via vscode.env.clipboard.writeText()
    ↓
Extension sends { type: 'clipboardCopySuccess', format: 'cursor' }
    ↓
Webview shows success notification
```

### 2.2 Service Layer (Extension)

#### 2.2.1 Scan State Manager

**File**: `src/services/security/scan-state-manager.ts`

**Purpose**: Track file changes using git plumbing commands for incremental scanning

**Design**:

- Uses `git hash-object` to compute file hashes (no commits needed)
- Stores state in workspace storage: `.kiro/security/scan-state.json`
- Detects: changed files, new files, deleted files, impacted files (via imports)

**Interface**:

```typescript
interface ScanState {
	lastScanTimestamp: number
	fileHashes: Map<string, string>
	findings: Map<string, SecurityIssue[]>
	productProfile?: ProductProfile
}

class ScanStateManager {
	async load(): Promise<ScanState>
	async save(state: ScanState): Promise<void>
	async computeScanScope(fullScan: boolean): Promise<ScanScope>
	async getFileHash(filePath: string): Promise<string>
}

interface ScanScope {
	changedFiles: string[]
	newFiles: string[]
	deletedFiles: string[]
	impactedFiles: string[] // files that import changed files
}
```

**Validates**: Requirements US-2, US-9 (Incremental Scanning)

#### 2.2.2 Product Profiler

**File**: `src/services/security/product-profiler.ts`

**Purpose**: Understand the technology stack to enable targeted security analysis

**Design**:

- Reads: package.json, tsconfig.json, README, directory structure
- Detects: framework, auth method, database, deployment target
- Caches profile until significant changes detected

**Interface**:

```typescript
interface ProductProfile {
	framework?: "nextjs" | "express" | "nestjs" | "react" | "vue" | "angular"
	language: "typescript" | "javascript" | "python" | "go" | "rust"
	auth?: "jwt" | "oauth" | "session" | "nextauth" | "passport"
	database?: "postgres" | "mysql" | "mongodb" | "prisma" | "typeorm"
	deployment?: "aws" | "azure" | "gcp" | "docker" | "vercel" | "netlify"
	features: string[] // detected features like 'api', 'websocket', 'graphql'
}

class ProductProfiler {
	async analyze(workspacePath: string): Promise<ProductProfile>
	async detectFramework(packageJson: any): Promise<string | undefined>
	async detectAuth(files: string[]): Promise<string | undefined>
	async detectDatabase(packageJson: any): Promise<string | undefined>
}
```

**Validates**: Requirements US-6 (Intelligent Product Profiling)

#### 2.2.3 Threat Modeler

**File**: `src/services/security/threat-modeler.ts`

**Purpose**: Generate security checklist using Karpathy method (simulate expert panel)

**Design**:

- Input: ProductProfile
- Uses AI to simulate security expert panel
- Generates phase-by-phase security checklist
- Proposes flow groups based on codebase structure

**Interface**:

```typescript
interface SecurityChecklist {
	phases: ChecklistPhase[]
	flowGroups: FlowGroup[]
}

interface ChecklistPhase {
	name: "design" | "implementation" | "configuration" | "deployment" | "maintenance"
	items: ChecklistItem[]
}

interface ChecklistItem {
	id: string
	description: string
	priority: "critical" | "high" | "medium" | "low"
	category: string // e.g., 'authentication', 'data-access', 'api-security'
	verified: boolean
}

interface FlowGroup {
	name: string
	priority: number
	files: string[]
	checklistFocus: string[]
}

class ThreatModeler {
	async generateChecklist(profile: ProductProfile): Promise<SecurityChecklist>
	async proposeFlowGroups(profile: ProductProfile, files: string[]): Promise<FlowGroup[]>
}
```

**Validates**: Requirements US-7 (Threat Modeling)

#### 2.2.4 Config Rules Scanner

**File**: `src/services/security/config-rules-scanner.ts`

**Purpose**: Fast deterministic security checks without AI

**Design**:

- Runs in parallel with AI analysis
- Checks for common misconfigurations
- No external dependencies

**Rules**:

```typescript
interface ConfigRule {
	id: string
	name: string
	severity: "critical" | "high" | "medium" | "low"
	check: (file: string, content: string) => SecurityIssue | null
}

const RULES: ConfigRule[] = [
	{
		id: "hardcoded-secret",
		name: "Hardcoded Secret Detected",
		severity: "critical",
		check: (file, content) => {
			// Check for API keys, passwords, tokens
		},
	},
	{
		id: "debug-mode",
		name: "Debug Mode Enabled",
		severity: "high",
		check: (file, content) => {
			// Check for DEBUG=true, NODE_ENV=development
		},
	},
	// ... more rules
]

class ConfigRulesScanner {
	async scan(files: string[]): Promise<SecurityIssue[]>
	async scanFile(file: string): Promise<SecurityIssue[]>
}
```

**Validates**: Requirements US-10 (Configuration Rules Scanner)

#### 2.2.5 Context Curator

**File**: `src/services/security/context-curator.ts`

**Purpose**: Build curated context for fresh agents within token budget

**Design**:

- Token budget: 8000 tokens (configurable)
- Priority: codebase patterns > current task > prior findings > examples
- Relevance scoring based on imports and flow relationships

**Interface**:

```typescript
interface CuratedContext {
  codebasePatterns: string // from AGENTS.md
  currentTask: TaskInfo
  checklistItems: ChecklistItem[]
  priorFindings: SecurityIssue[]
  vibeCodeExamples: string[]
  tokenCount: number
}

interface TaskInfo {
  file: string
  flowGroup: string
  relatedFiles: string[]
  imports: string[]
}

class ContextCurator {
  constructor(private tokenBudget: number = 8000)

  async curate(task: TaskInfo, progressFile: string): Promise<CuratedContext>
  private calculateRelevance(finding: SecurityIssue, task: TaskInfo): number
  private enforceTokenBudget(context: CuratedContext): CuratedContext
}
```

**Validates**: Requirements US-8 (Ralph Loop Analysis)

#### 2.2.6 Task Partitioner

**File**: `src/services/security/task-partitioner.ts`

**Purpose**: Order tasks by flow group priority and dependencies

**Design**:

- Respects flow group priorities
- Handles dependencies (e.g., analyze auth before API routes)
- Each task = one file or small related set

**Interface**:

```typescript
interface AnalysisTask {
	id: string
	file: string
	flowGroup: string
	priority: number
	dependencies: string[] // task IDs that must complete first
	checklistItems: string[] // relevant checklist item IDs
}

class TaskPartitioner {
	async partition(
		flowGroups: FlowGroup[],
		filesToScan: string[],
		checklist: SecurityChecklist,
	): Promise<AnalysisTask[]>

	private resolveDependencies(tasks: AnalysisTask[]): AnalysisTask[]
}
```

**Validates**: Requirements US-8 (Ralph Loop Analysis)

#### 2.2.7 Ralph Loop

**File**: `src/services/security/ralph-loop.ts`

**Purpose**: Orchestrate single loop processing all flow groups with fresh agents

**Design**:

- Single loop processes all tasks sequentially
- Each iteration spawns fresh agent with curated context
- Findings accumulated in progress.txt
- Patterns consolidated to AGENTS.md

**Interface**:

```typescript
interface RalphLoopConfig {
	tasks: AnalysisTask[]
	contextCurator: ContextCurator
	progressFile: string
	agentsFile: string
	onProgress: (task: AnalysisTask, progress: number) => void
}

class RalphLoop {
	async execute(config: RalphLoopConfig): Promise<RalphLoopResult>

	private async processTask(task: AnalysisTask, context: CuratedContext): Promise<TaskResult>

	private async spawnFreshAgent(context: CuratedContext): Promise<SecurityAnalyst>
	private async appendToProgress(result: TaskResult): Promise<void>
	private async consolidatePatterns(): Promise<void>
}

interface RalphLoopResult {
	findings: SecurityIssue[]
	patternsDiscovered: string[]
	tasksCompleted: number
	duration: number
}
```

**Validates**: Requirements US-8 (Ralph Loop Analysis)

#### 2.2.8 Security Analyst Agent

**File**: `src/services/security/security-analyst.ts`

**Purpose**: Fresh agent instance that analyzes single task for security issues

**Design**:

- Receives curated context
- Analyzes one file/task
- Uses vibe-code examples from context
- Checks against checklist items

**Interface**:

```typescript
interface AnalysisResult {
  findings: SecurityIssue[]
  learnings: string[]
  patternsDiscovered: string[]
  checklistItemsVerified: string[]
}

class SecurityAnalyst {
  constructor(private context: CuratedContext)

  async analyze(task: AnalysisTask): Promise<AnalysisResult>

  private async analyzeForVibeCodeIssues(code: string): Promise<SecurityIssue[]>
  private async verifyChecklistItems(code: string): Promise<string[]>
  private async extractPatterns(code: string): Promise<string[]>
}
```

**Validates**: Requirements US-8 (Ralph Loop Analysis)

#### 2.2.9 IDE Export Service

**File**: `src/services/security/ide-export.ts`

**Purpose**: Format security findings for external IDEs and provide clipboard integration

**Design**:

- Multiple export formats (Cursor, Cline, plain text)
- Includes full context (issue details, code snippets, fix suggestions)
- Sanitizes sensitive information
- Clipboard integration with VS Code API
- Auto-detection of external IDEs
- User preference storage for format selection

**Interface**:

```typescript
type ExportFormat = "cursor" | "antigravity" | "windsurf" | "cline" | "roo-code" | "kilocode-cli" | "plain"

interface ExportOptions {
	includeContext?: boolean
	includeCodeSnippet?: boolean
	format?: ExportFormat
}

interface IdeExportFormats {
	cursor: string // Markdown prompt for Cursor/Antigravity/Windsurf
	cline: string // JSON for Cline/Roo Code/Kilo Code
	plain: string // Plain text for clipboard
}

class IdeExportService {
	// Format methods for different request types
	formatExplanation(issue: SecurityIssue, options?: ExportOptions): IdeExportFormats
	formatFixRequest(issue: SecurityIssue, options?: ExportOptions): IdeExportFormats
	formatBatchFix(issues: SecurityIssue[], options?: ExportOptions): IdeExportFormats

	// Get content for specific format
	getExportContent(formats: IdeExportFormats, format: ExportFormat): string

	// Clipboard integration
	async copyToClipboard(content: string, format: ExportFormat): Promise<void>
	private async showCopyNotification(format: ExportFormat): Promise<void>
	private detectExternalIDE(): ExportFormat | null
	private async getPreferredFormat(): Promise<ExportFormat>
	private async setPreferredFormat(format: ExportFormat): Promise<void>
}
```

**Clipboard Integration Details**:

```typescript
// Auto-detect external IDE from environment
private detectExternalIDE(): ExportFormat | null {
  // Check for Cursor
  if (process.env.CURSOR_PATH) return 'cursor'

  // Check for Windsurf
  if (process.env.WINDSURF_PATH) return 'windsurf'

  // Check for Cline config
  if (fs.existsSync(path.join(os.homedir(), '.cline'))) return 'cline'

  return null
}

// Copy with notification and action buttons
async copyToClipboard(content: string, format: ExportFormat): Promise<void> {
  await vscode.env.clipboard.writeText(content)

  const action = await vscode.window.showInformationMessage(
    `Copied to clipboard (${format} format)`,
    'View Preview',
    'Change Format'
  )

  if (action === 'View Preview') {
    this.showPreview(content)
  } else if (action === 'Change Format') {
    this.promptFormatSelection()
  }
}
```

**Export Format Examples**:

```markdown
# Cursor/Windsurf Format (Markdown)

## Security Issues Found

### [CRITICAL] SQL Injection in user-service.ts:45

**File**: src/services/user-service.ts
**Line**: 45
**CWE**: CWE-89

**Description**: User input directly concatenated into SQL query...

**Fix Suggestion**: Use parameterized queries...
```

```json
// Cline/Roo Code Format (JSON)
{
	"task": "fix_security_issue",
	"context": {
		"issue": {
			"id": "sec-001",
			"severity": "critical",
			"type": "sql-injection",
			"title": "SQL Injection in user-service.ts",
			"description": "User input directly concatenated...",
			"file": "src/services/user-service.ts",
			"line": 45,
			"cwe": "CWE-89",
			"fixSuggestion": "Use parameterized queries..."
		},
		"instructions": [
			"Fix the security issue",
			"Verify the fix doesn't break functionality",
			"Add tests if appropriate"
		]
	}
}
```

**Validates**: Requirements US-5 (External IDE Export)

### 2.3 Scan Pipeline

#### 2.3.1 Pipeline Phases

The scan engine follows a 7-phase pipeline:

```
Phase 0: Change Detection (git-based)
    ↓
Phase 1: Static Analysis (parallel: config rules)
    ↓
Phase 2: Product Profiling
    ↓
Phase 3: Threat Modeling
    ↓
Phase 4: Ralph Loop Analysis
    ↓
Phase 5: Verification
    ↓
Phase 6: Final Report
```

#### 2.3.2 Scan Orchestrator

**File**: `src/services/security/scan-orchestrator.ts`

**Purpose**: Coordinate all scan phases and emit progress events

**Interface**:

```typescript
interface ScanOptions {
	fullScan: boolean
	skipStatic?: boolean
	skipAI?: boolean
}

interface ScanProgress {
	phase: ScanPhase
	progress: number // 0-100
	message: string
}

type ScanPhase =
	| "change-detection"
	| "static-analysis"
	| "product-profiling"
	| "threat-modeling"
	| "ralph-loop"
	| "verification"
	| "final-report"

class ScanOrchestrator {
	async scan(options: ScanOptions): Promise<ScanResult>

	on(event: "progress", handler: (progress: ScanProgress) => void): void
	on(event: "complete", handler: (result: ScanResult) => void): void
	on(event: "error", handler: (error: Error) => void): void
}

interface ScanResult {
	issues: SecurityIssue[]
	productProfile: ProductProfile
	checklist: SecurityChecklist
	verificationReport: VerificationReport
	duration: number
	filesScanned: number
}
```

## 3. Data Flow

### 3.1 Scan Initiation Flow

```
User clicks "Start Scan" in SecurityPanel
    ↓
SecurityPanel sends 'startSecurityScan' message to extension
    ↓
Extension calls ScanOrchestrator.scan()
    ↓
ScanOrchestrator emits progress events
    ↓
Extension forwards progress to webview
    ↓
SecurityPanel updates UI with progress
    ↓
ScanOrchestrator completes, returns ScanResult
    ↓
Extension sends 'securityScanComplete' message to webview
    ↓
SecurityPanel displays issues in IssueList
```

### 3.2 Issue Selection and Chat Flow

```
User selects issues in IssueList
    ↓
IssueList updates selectedIds state
    ↓
SecurityChat receives selectedIssues prop
    ↓
User types message in SecurityChat
    ↓
SecurityChat sends message with issue context to extension
    ↓
Extension processes message using existing chat infrastructure
    ↓
Agent response includes issue-specific suggestions
    ↓
SecurityChat displays response with action buttons
```

### 3.3 Export Flow

```
User clicks "Export" button
    ↓
SecurityPanel sends 'exportSecurityIssues' message
    ↓
Extension calls IDEExportService.export()
    ↓
IDEExportService formats issues for target IDE
    ↓
IDEExportService copies to clipboard
    ↓
Extension sends confirmation message to webview
    ↓
SecurityPanel shows success notification
```

## 4. Storage and State Management

### 4.1 Workspace Storage

**Location**: `.kiro/security/`

**Files**:

- `scan-state.json` - File hashes, last scan timestamp, cached findings
- `progress.txt` - Append-only log of findings and learnings
- `AGENTS.md` - Consolidated security patterns for future agents

**Structure**:

```
.kiro/
└── security/
    ├── scan-state.json
    ├── progress.txt
    └── AGENTS.md
```

### 4.2 Extension State

**Managed by**: Extension context's globalState and workspaceState

**Keys**:

- `security.lastScanTimestamp` - When last scan completed
- `security.productProfile` - Cached product profile
- `security.issues` - Current scan findings
- `security.preferences` - User preferences (default tab, scan frequency)

### 4.3 Webview State

**Managed by**: React state + localStorage

**Keys**:

- `activeTab` - Current tab ('security' | 'agentic')
- `selectedIssueIds` - Currently selected issues
- `issueFilters` - Active filters
- `chatHistory` - Per-issue chat history

## 5. Integration Points

### 5.1 Existing Kilo Code Infrastructure

**Reused Components**:

- Chat infrastructure (`webview-ui/src/components/chat/`)
- Webview messaging (`src/shared/WebviewMessage.ts`)
- Git utilities (`src/utils/git.ts`)
- Provider system (`src/api/providers/`)
- Agent runtime (`packages/agent-runtime/`)

**Extension Points**:

- Add security commands to `src/extension.ts`
- Register SecurityService in extension activation
- Add security message handlers to webview message router

### 5.2 Agent Runtime Integration

**Usage**: Spawn fresh agents for Ralph Loop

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
```

### 5.3 Git Integration

**Usage**: Change detection and file hashing

```typescript
import { execSync } from "child_process"

// Compute file hash without committing
const hash = execSync(`git hash-object "${filePath}"`).toString().trim()

// Get diff between two files
const diff = execSync(`git diff --no-index "${file1}" "${file2}"`).toString()
```

## 6. Performance Considerations

### 6.1 Scan Performance

**Targets**:

- Initial scan: <30 seconds for typical projects (<1000 files)
- Incremental scan: <5 seconds
- UI responsiveness: No blocking operations

**Optimizations**:

- Parallel static analysis (config rules run concurrently)
- Incremental scanning (only changed files)
- File hash caching
- Virtualized lists in UI
- Background processing with progress updates

### 6.2 Memory Management

**Strategies**:

- Stream large files instead of loading entirely
- Limit context curator to 8000 tokens
- Clear agent memory after each task
- Paginate issue list in UI

### 6.3 Token Budget Management

**Context Curator Budget**: 8000 tokens

**Priority Allocation**:

1. Codebase patterns (always included): ~1000 tokens
2. Current task info: ~500 tokens
3. Checklist items: ~1000 tokens
4. Prior findings (selective): ~4000 tokens
5. Examples: ~1500 tokens

## 7. Error Handling

### 7.1 Scan Errors

**Strategies**:

- Graceful degradation: Continue scan even if one phase fails
- Detailed error logging to output channel
- User-friendly error messages in UI
- Retry logic for transient failures

**Error Types**:

```typescript
class ScanError extends Error {
	constructor(
		public phase: ScanPhase,
		public recoverable: boolean,
		message: string,
	) {
		super(message)
	}
}
```

### 7.2 Agent Spawn Errors

**Handling**:

- Timeout after 30 seconds
- Retry up to 3 times
- Fall back to simpler analysis if agent fails
- Log detailed error for debugging

### 7.3 UI Error States

**Display**:

- Error banner in SecurityPanel
- Retry button for recoverable errors
- "View Logs" button to open output channel
- Partial results displayed if available

## 8. Testing Strategy

### 8.1 Unit Tests

**Coverage**:

- All service classes (ScanStateManager, ProductProfiler, etc.)
- Context curator token budget enforcement
- Task partitioner dependency resolution
- Export format generation

**Framework**: Vitest (existing)

**Location**:

- Backend: `src/services/security/__tests__/`
- UI: `webview-ui/src/components/security/__tests__/`

### 8.2 Integration Tests

**Scenarios**:

- Full scan pipeline end-to-end
- Incremental scan with file changes
- Ralph Loop with mock agents
- Webview message flow

### 8.3 Manual Testing

**Test Cases**:

- Scan a real project with known vulnerabilities
- Verify incremental scanning works correctly
- Test all export formats
- Verify chat integration with issue context
- Test tab switching and state preservation

## 9. Security and Privacy

### 9.1 Data Privacy

**Principles**:

- All scan data stored locally only
- No telemetry of scan results or code content
- API keys handled via existing secure provider system
- Export formats sanitize sensitive information

### 9.2 Secure Communication

**Measures**:

- Webview uses VS Code's secure messaging
- No external network calls except for AI providers
- Pattern updates use HTTPS with certificate validation

### 9.3 Sensitive Data Handling

**Rules**:

- Never log API keys or secrets
- Redact sensitive data in error messages
- Clear agent memory after each task
- Sanitize clipboard content on export

## 10. Deployment and Rollout

### 10.1 Feature Flags

**Flags**:

- `security.enabled` - Enable/disable security features
- `security.ralphLoop.enabled` - Enable/disable Ralph Loop (fallback to simple scan)
- `security.exportFormats` - Available export formats

### 10.2 Migration Strategy

**Phase 1**: UI only (no breaking changes)

- Add security tab
- Keep existing agentic tab as default
- No scan functionality yet

**Phase 2**: Basic scanning

- Add scan state manager
- Add config rules scanner
- Simple issue display

**Phase 3**: Full Ralph Loop

- Add product profiler
- Add threat modeler
- Add Ralph Loop with context curator

**Phase 4**: Polish

- Add export functionality
- Optimize performance
- Add advanced features

### 10.3 Backward Compatibility

**Guarantees**:

- Existing Kilo Code features unaffected
- No breaking changes to APIs
- Graceful degradation if security features disabled
- Old workspaces work without migration

## 11. Correctness Properties

These properties define the formal correctness requirements that will be validated through property-based testing.

### Property 1: Incremental Scan Correctness

**Validates**: Requirements US-9 (Incremental Scanning)

**Property**: For any two consecutive scans, if no files changed between scans, the scan scope must be empty.

```typescript
∀ scan1, scan2: Scan where scan2.timestamp > scan1.timestamp
  ∧ fileHashes(scan1) = fileHashes(scan2)
  ⇒ scanScope(scan2).changedFiles = ∅
    ∧ scanScope(scan2).newFiles = ∅
    ∧ scanScope(scan2).deletedFiles = ∅
```

### Property 2: Token Budget Enforcement

**Validates**: Requirements US-8 (Ralph Loop Analysis)

**Property**: The context curator must never exceed the configured token budget.

```typescript
∀ context: CuratedContext
  ⇒ tokenCount(context) ≤ tokenBudget
```

### Property 3: Issue Deduplication

**Validates**: Requirements US-3 (Issue Visualization)

**Property**: No two issues in the final report should have identical file, line, and type.

```typescript
∀ issue1, issue2 ∈ finalReport.issues where issue1 ≠ issue2
  ⇒ (issue1.file, issue1.line, issue1.type) ≠ (issue2.file, issue2.line, issue2.type)
```

### Property 4: Flow Group Priority Ordering

**Validates**: Requirements US-8 (Ralph Loop Analysis)

**Property**: Tasks must be ordered such that higher priority flow groups are processed before lower priority ones.

```typescript
∀ task1, task2 ∈ orderedTasks where index(task1) < index(task2)
  ⇒ priority(task1.flowGroup) ≥ priority(task2.flowGroup)
```

### Property 5: Export Format Validity

**Validates**: Requirements US-5 (External IDE Export)

**Property**: Exported content must be valid for the target format and contain all selected issues.

```typescript
∀ export: ExportResult, selectedIssues: SecurityIssue[]
  ⇒ isValidFormat(export.content, export.format)
    ∧ ∀ issue ∈ selectedIssues ⇒ contains(export.content, issue.id)
```

### Property 6: State Persistence

**Validates**: Requirements US-2 (Security Issue Discovery)

**Property**: Scan state saved to disk must be recoverable and identical.

```typescript
∀ state: ScanState
  save(state) ⇒ load() = state
```

### Property 7: Chat Context Completeness

**Validates**: Requirements US-4 (Interactive Security Chat)

**Property**: When issues are selected, the chat context must include all selected issue details.

```typescript
∀ selectedIssues: SecurityIssue[], chatContext: SecurityChatContext
  ⇒ ∀ issue ∈ selectedIssues ⇒ issue ∈ chatContext.selectedIssues
```

## 12. Implementation Notes

### 12.1 Code Markers

All new code must use `// kilocode_change` markers since this modifies core extension:

```typescript
// kilocode_change - new file
// For new files

// kilocode_change start
// For multi-line modifications
// kilocode_change end

const value = 42 // kilocode_change (for single line)
```

### 12.2 Dependencies

**New Dependencies** (to be added):

- None required - uses existing Kilo Code infrastructure

**Existing Dependencies** (leveraged):

- React (webview UI)
- VS Code API (extension host)
- Git (via child_process)
- Existing AI provider system

### 12.3 File Organization

```
src/
├── services/
│   └── security/              # New directory
│       ├── scan-orchestrator.ts
│       ├── scan-state-manager.ts
│       ├── product-profiler.ts
│       ├── threat-modeler.ts
│       ├── config-rules-scanner.ts
│       ├── context-curator.ts
│       ├── task-partitioner.ts
│       ├── ralph-loop.ts
│       ├── security-analyst.ts
│       ├── ide-export.ts
│       └── __tests__/
│           └── *.spec.ts

webview-ui/
└── src/
    └── components/
        └── security/          # New directory
            ├── SecurityPanel.tsx
            ├── IssueList.tsx
            ├── SecurityChat.tsx
            └── __tests__/
                └── *.spec.tsx
```

### 12.4 Configuration

**VS Code Settings** (add to package.json):

```json
{
	"kilocode.security.enabled": {
		"type": "boolean",
		"default": true,
		"description": "Enable security scanning features"
	},
	"kilocode.security.defaultTab": {
		"type": "string",
		"enum": ["security", "agentic"],
		"default": "security",
		"description": "Default tab when opening Kilo Code"
	},
	"kilocode.security.tokenBudget": {
		"type": "number",
		"default": 8000,
		"description": "Token budget for context curator"
	}
}
```

## 13. Success Criteria

The implementation is complete when:

1. ✅ All 10 user stories have passing acceptance criteria
2. ✅ All 7 correctness properties are validated with property-based tests
3. ✅ Unit test coverage >80% for new code
4. ✅ Integration tests pass for full scan pipeline
5. ✅ Manual testing confirms UI/UX works as expected
6. ✅ Performance targets met (scan times, UI responsiveness)
7. ✅ No breaking changes to existing Kilo Code features
8. ✅ Documentation updated (README, CHANGELOG)
