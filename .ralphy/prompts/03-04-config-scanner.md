# Task 3.4: Create Config Rules Scanner

# ======================================

# Copy this prompt to a new chat session in your IDE.

## YOUR ROLE

You are a Ralph Agent implementing Task 3.4: Creating the config rules scanner.

## PROJECT CONTEXT

**Goal:** Deterministic security rules for config files (no AI needed).
**Location:** /home/v3idt/Documents/backbrain-itration-02
**Your Focus:** src/services/security/config-rules-scanner.ts

## REQUIRED READING

Before making changes, read these files:

1. `.ralphy/AGENTS.md` - Codebase patterns
2. `.ralphy/progress.txt` - Prior findings (especially Phase 3)
3. `todo/scanner-architecture.md` - Section 5: Config Scanner
4. Look at existing linters for pattern examples

## YOUR TASK

**Create config-rules-scanner.ts with:**

1. **Rule Categories:**

    - **Secrets Detection:** API keys, passwords, tokens in code
    - **Config Issues:** Debug mode enabled, weak crypto, insecure defaults
    - **Dependency Issues:** Known vulnerable versions, outdated packages
    - **Infrastructure:** Exposed ports, weak permissions, missing security headers

2. **Core Methods:**

    ```typescript
    export class ConfigRulesScanner {
    	constructor(private cwd: string) {}

    	async scan(files: string[]): Promise<ConfigIssue[]>

    	private scanForSecrets(content: string, filePath: string): ConfigIssue[]
    	private scanForConfigIssues(content: string, filePath: string): ConfigIssue[]
    	private scanForDependencyIssues(packageJson: any): ConfigIssue[]
    	private scanForInfraIssues(content: string, filePath: string): ConfigIssue[]
    }
    ```

3. **Rule Examples:**

    **Secrets Detection:**

    ```typescript
    const secretPatterns = [
    	{ pattern: /api[_-]?key\s*=\s*['"][^'"]+['"]/i, severity: "critical", message: "API key in code" },
    	{ pattern: /password\s*=\s*['"][^'"]+['"]/i, severity: "critical", message: "Password in code" },
    	{ pattern: /sk_live_[a-zA-Z0-9]+/, severity: "critical", message: "Stripe live key" },
    	{ pattern: /ghp_[a-zA-Z0-9]+/, severity: "critical", message: "GitHub token" },
    ]
    ```

    **Config Issues:**

    ```typescript
    const configRules = [
    	{ file: ".env", pattern: /DEBUG\s*=\s*true/i, severity: "high", message: "Debug mode enabled" },
    	{ file: "package.json", check: (json) => !json.scripts?.test, severity: "low", message: "No test script" },
    	{
    		file: "tsconfig.json",
    		check: (json) => json.compilerOptions?.strict !== true,
    		severity: "medium",
    		message: "Strict mode disabled",
    	},
    ]
    ```

    **Dependency Issues:**

    ```typescript
    // Check against known vulnerabilities database
    const vulnerablePackages = {
    	lodash: { versions: ["<4.17.21"], severity: "high", cve: "CVE-2021-23337" },
    	axios: { versions: ["<0.21.1"], severity: "medium", cve: "CVE-2020-28168" },
    }
    ```

4. **File Type Handlers:**
    ```typescript
    private getFileHandler(filePath: string): FileHandler | null {
      if (filePath.endsWith('.env')) return this.scanEnvFile
      if (filePath.endsWith('package.json')) return this.scanPackageJson
      if (filePath.endsWith('docker-compose.yml')) return this.scanDockerCompose
      if (filePath.endsWith('tsconfig.json')) return this.scanTsConfig
      return null
    }
    ```

## TYPE DEFINITIONS

```typescript
interface ConfigIssue {
	id: string
	title: string
	severity: "critical" | "high" | "medium" | "low"
	filePath: string
	line: number
	description: string
	rule: string
	fix?: string
}

interface Rule {
	id: string
	pattern?: RegExp
	check?: (content: any) => boolean
	severity: "critical" | "high" | "medium" | "low"
	message: string
	fix?: string
}
```

## DELIVERABLES

1. New `src/services/security/config-rules-scanner.ts`
2. Rule definitions in `src/services/security/rules/` directory
3. Types in `src/services/security/types.ts`
4. Tests in `src/services/security/__tests__/config-rules-scanner.spec.ts`

## TESTING

Test with sample config files:

```bash
cd src && pnpm test services/security/__tests__/config-rules-scanner.spec.ts
```

## WHEN DONE

Append to `.ralphy/progress.txt`:

```
## 2026-01-XX - Task: 3.4 Config Rules Scanner
**Findings:**
- [list what you implemented]
- [rule coverage notes]

**Learnings for future agents:**
- [any new patterns discovered]
```

---

**BEGIN TASK NOW**
