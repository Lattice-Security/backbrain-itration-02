# Task 3.2: Create Product Profiler

# ==================================

# Copy this prompt to a new chat session in your IDE.

## YOUR ROLE

You are a Ralph Agent implementing Task 3.2: Creating the product profiler.

## PROJECT CONTEXT

**Goal:** Detect tech stack, frameworks, auth, database, and deployment patterns.
**Location:** /home/v3idt/Documents/backbrain-itration-02
**Your Focus:** src/services/security/product-profiler.ts

## REQUIRED READING

Before making changes, read these files:

1. `.ralphy/AGENTS.md` - Codebase patterns
2. `.ralphy/progress.txt` - Prior findings (especially Phase 3)
3. `src/integrations/misc/` - Existing integration detection patterns
4. `todo/scanner-architecture.md` - Section 2: Product Profiler

## YOUR TASK

**Create product-profiler.ts with:**

1. **Detection Categories:**

    - **Framework:** React, Vue, Angular, Express, FastAPI, Django, Rails, etc.
    - **Auth:** JWT, OAuth, Passport, Auth0, Clerk, NextAuth, etc.
    - **Database:** PostgreSQL, MySQL, MongoDB, Redis, Prisma, TypeORM, etc.
    - **Deployment:** Docker, Kubernetes, AWS, Vercel, Netlify, etc.
    - **Language:** TypeScript, JavaScript, Python, Ruby, Go, etc.

2. **Detection Methods:**

    ```typescript
    export class ProductProfiler {
    	constructor(private cwd: string) {}

    	async profile(): Promise<ProductProfile>

    	private async detectFramework(): Promise<Framework[]>
    	private async detectAuth(): Promise<AuthMethod[]>
    	private async detectDatabase(): Promise<Database[]>
    	private async detectDeployment(): Promise<Deployment[]>
    	private async detectLanguage(): Promise<Language[]>
    }
    ```

3. **Detection Logic:**

    - Check `package.json` dependencies
    - Check config files (`.env`, `docker-compose.yml`, etc.)
    - Check import statements in source files
    - Check file structure patterns

4. **Example Detection:**

    ```typescript
    // Framework detection
    if (packageJson.dependencies?.["next"]) {
    	frameworks.push({ name: "Next.js", version: packageJson.dependencies["next"] })
    }

    // Auth detection
    if (hasFile("middleware/auth.ts") || hasImport("passport")) {
    	authMethods.push({ type: "passport", confidence: "high" })
    }

    // Database detection
    if (hasFile("prisma/schema.prisma")) {
    	databases.push({ type: "prisma", confidence: "high" })
    }
    ```

## TYPE DEFINITIONS

```typescript
interface ProductProfile {
	frameworks: Framework[]
	authMethods: AuthMethod[]
	databases: Database[]
	deployments: Deployment[]
	languages: Language[]
	confidence: "high" | "medium" | "low"
}

interface Framework {
	name: string
	version?: string
	confidence: "high" | "medium" | "low"
}

interface AuthMethod {
	type: string
	provider?: string
	confidence: "high" | "medium" | "low"
}

interface Database {
	type: string
	orm?: string
	confidence: "high" | "medium" | "low"
}

interface Deployment {
	platform: string
	containerized: boolean
	confidence: "high" | "medium" | "low"
}

interface Language {
	name: string
	percentage: number
}
```

## REFERENCE PATTERNS

From `todo/scanner-architecture.md`:

```
Detection Sources:
├── package.json (dependencies, devDependencies)
├── Config files (.env, docker-compose.yml, vercel.json)
├── Import statements (import/require patterns)
└── File structure (presence of specific files/folders)

Confidence Levels:
├── HIGH: Direct dependency or config file
├── MEDIUM: Import statement or file pattern
└── LOW: Heuristic or indirect evidence
```

## DELIVERABLES

1. New `src/services/security/product-profiler.ts`
2. Types in `src/services/security/types.ts`
3. Tests in `src/services/security/__tests__/product-profiler.spec.ts`

## TESTING

Test with various project types:

```bash
cd src && pnpm test services/security/__tests__/product-profiler.spec.ts
```

## WHEN DONE

Append to `.ralphy/progress.txt`:

```
## 2026-01-XX - Task: 3.2 Product Profiler
**Findings:**
- [list what you implemented]
- [detection accuracy notes]

**Learnings for future agents:**
- [any new patterns discovered]
```

---

**BEGIN TASK NOW**
