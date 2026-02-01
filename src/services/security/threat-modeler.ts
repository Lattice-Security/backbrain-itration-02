// kilocode_change - new file
import { ProductProfile } from "./types"

export type ChecklistPriority = "critical" | "high" | "medium" | "low"

export interface SecurityCheck {
	id: string
	description: string
	examples: string[]
	fixes: string[]
	relevance: number // 0-1 based on product profile
}

export interface ChecklistCategory {
	name: string
	priority: ChecklistPriority
	checks: SecurityCheck[]
}

export interface SecurityChecklist {
	categories: ChecklistCategory[]
	totalChecks: number
	estimatedTime: string
}

export interface FlowGroup {
	name: string
	priority: number
	files: string[]
	checklistFocus: string[]
}

/**
 * ThreatModeler generates security checklists using the Karpathy method
 * (simulating expert panel) based on product profile analysis.
 */
export class ThreatModeler {
	/**
	 * Generate a comprehensive security checklist based on product profile
	 */
	async generateChecklist(profile: ProductProfile): Promise<SecurityChecklist> {
		const categories = this.buildCategories(profile)
		const totalChecks = categories.reduce((sum, cat) => sum + cat.checks.length, 0)
		const estimatedTime = this.estimateTime(totalChecks)

		return {
			categories,
			totalChecks,
			estimatedTime,
		}
	}

	/**
	 * Propose flow groups based on codebase structure and product profile
	 */
	async proposeFlowGroups(profile: ProductProfile, files: string[]): Promise<FlowGroup[]> {
		const flowGroups: FlowGroup[] = []

		// Authentication flow group (highest priority)
		if (profile.auth) {
			flowGroups.push({
				name: "Authentication & Authorization",
				priority: 1,
				files: this.filterFilesByPattern(files, ["auth", "login", "session", "jwt", "oauth"]),
				checklistFocus: ["authentication", "authorization", "session-management"],
			})
		}

		// API Security flow group
		if (profile.features.includes("api") || profile.features.includes("graphql")) {
			flowGroups.push({
				name: "API Security",
				priority: 2,
				files: this.filterFilesByPattern(files, ["api", "route", "endpoint", "controller", "graphql"]),
				checklistFocus: ["api-security", "input-validation", "rate-limiting"],
			})
		}

		// Data Access flow group
		if (profile.database) {
			flowGroups.push({
				name: "Data Access & Storage",
				priority: 3,
				files: this.filterFilesByPattern(files, ["model", "repository", "database", "db", "query", "schema"]),
				checklistFocus: ["data-access", "sql-injection", "data-protection"],
			})
		}

		// Configuration & Deployment flow group
		if (profile.deployment) {
			flowGroups.push({
				name: "Configuration & Deployment",
				priority: 4,
				files: this.filterFilesByPattern(files, ["config", "env", "docker", "deploy", ".yml", ".yaml"]),
				checklistFocus: ["configuration", "secrets-management", "deployment-security"],
			})
		}

		// Business Logic flow group (catch-all for remaining files)
		const assignedFiles = new Set(flowGroups.flatMap((fg) => fg.files))
		const remainingFiles = files.filter((f) => !assignedFiles.has(f))
		if (remainingFiles.length > 0) {
			flowGroups.push({
				name: "Business Logic",
				priority: 5,
				files: remainingFiles,
				checklistFocus: ["business-logic", "access-control", "error-handling"],
			})
		}

		return flowGroups
	}

	/**
	 * Build security check categories based on product profile
	 */
	private buildCategories(profile: ProductProfile): ChecklistCategory[] {
		const categories: ChecklistCategory[] = []

		// Authentication & Authorization
		if (profile.auth) {
			categories.push(this.buildAuthCategory(profile))
		}

		// Input Validation & Injection
		categories.push(this.buildInputValidationCategory(profile))

		// Data Protection & Privacy
		if (profile.database) {
			categories.push(this.buildDataProtectionCategory(profile))
		}

		// API Security
		if (profile.features.includes("api") || profile.features.includes("graphql")) {
			categories.push(this.buildApiSecurityCategory(profile))
		}

		// Infrastructure & Deployment
		if (profile.deployment) {
			categories.push(this.buildInfrastructureCategory(profile))
		}

		// Third-party Dependencies
		categories.push(this.buildDependencyCategory(profile))

		return categories
	}

	/**
	 * Build authentication & authorization category
	 */
	private buildAuthCategory(profile: ProductProfile): ChecklistCategory {
		const checks: SecurityCheck[] = []

		// JWT-specific checks
		if (profile.auth === "jwt") {
			checks.push({
				id: "auth-jwt-secret",
				description: "Verify JWT secret is strong and not hardcoded",
				examples: ["const secret = 'mysecret' // BAD", "const secret = process.env.JWT_SECRET // GOOD"],
				fixes: [
					"Use environment variables for JWT secrets",
					"Use strong, randomly generated secrets (>256 bits)",
				],
				relevance: 1.0,
			})

			checks.push({
				id: "auth-jwt-expiry",
				description: "Ensure JWT tokens have appropriate expiration times",
				examples: [
					"jwt.sign(payload, secret) // BAD - no expiry",
					"jwt.sign(payload, secret, { expiresIn: '1h' }) // GOOD",
				],
				fixes: [
					"Set reasonable expiration times (e.g., 15min for access tokens)",
					"Implement refresh token rotation",
				],
				relevance: 1.0,
			})
		}

		// OAuth-specific checks
		if (profile.auth === "oauth") {
			checks.push({
				id: "auth-oauth-state",
				description: "Verify OAuth state parameter is used to prevent CSRF",
				examples: [
					"// Missing state parameter in OAuth flow",
					"const state = crypto.randomBytes(32).toString('hex') // GOOD",
				],
				fixes: ["Generate random state parameter", "Validate state on callback"],
				relevance: 1.0,
			})
		}

		// Session-specific checks
		if (profile.auth === "session") {
			checks.push({
				id: "auth-session-config",
				description: "Verify session configuration is secure",
				examples: [
					"session({ secret: 'secret', cookie: {} }) // BAD",
					"session({ secret: process.env.SESSION_SECRET, cookie: { httpOnly: true, secure: true, sameSite: 'strict' } }) // GOOD",
				],
				fixes: ["Use httpOnly, secure, and sameSite cookie flags", "Set appropriate session timeout"],
				relevance: 1.0,
			})
		}

		// Generic auth checks
		checks.push({
			id: "auth-password-hashing",
			description: "Verify passwords are hashed with strong algorithms",
			examples: ["const hash = md5(password) // BAD", "const hash = await bcrypt.hash(password, 12) // GOOD"],
			fixes: ["Use bcrypt, argon2, or scrypt for password hashing", "Use appropriate cost factors (bcrypt: 12+)"],
			relevance: 0.9,
		})

		checks.push({
			id: "auth-rate-limiting",
			description: "Implement rate limiting on authentication endpoints",
			examples: [
				"app.post('/login', loginHandler) // BAD - no rate limiting",
				"app.post('/login', rateLimiter({ max: 5, windowMs: 15 * 60 * 1000 }), loginHandler) // GOOD",
			],
			fixes: [
				"Implement rate limiting (e.g., 5 attempts per 15 minutes)",
				"Consider account lockout after repeated failures",
			],
			relevance: 0.9,
		})

		return {
			name: "Authentication & Authorization",
			priority: "critical",
			checks,
		}
	}

	/**
	 * Build input validation & injection category
	 */
	private buildInputValidationCategory(profile: ProductProfile): ChecklistCategory {
		const checks: SecurityCheck[] = []

		// SQL Injection (if using database)
		if (profile.database) {
			checks.push({
				id: "input-sql-injection",
				description: "Verify all database queries use parameterized queries or ORM",
				examples: [
					"db.query(`SELECT * FROM users WHERE id = ${userId}`) // BAD",
					"db.query('SELECT * FROM users WHERE id = ?', [userId]) // GOOD",
				],
				fixes: [
					"Use parameterized queries",
					"Use ORM/query builders (Prisma, TypeORM)",
					"Never concatenate user input into SQL",
				],
				relevance: 1.0,
			})
		}

		// XSS
		if (profile.framework === "react" || profile.framework === "vue" || profile.framework === "angular") {
			checks.push({
				id: "input-xss",
				description: "Verify user input is properly sanitized before rendering",
				examples: [
					"<div dangerouslySetInnerHTML={{ __html: userInput }} /> // BAD",
					"<div>{userInput}</div> // GOOD - React escapes by default",
				],
				fixes: [
					"Avoid dangerouslySetInnerHTML",
					"Use framework's built-in escaping",
					"Sanitize HTML with DOMPurify if needed",
				],
				relevance: 0.9,
			})
		}

		// Command Injection
		checks.push({
			id: "input-command-injection",
			description: "Verify no user input is passed to shell commands",
			examples: ["exec(`ls ${userInput}`) // BAD", "// Avoid shell commands with user input entirely // GOOD"],
			fixes: [
				"Avoid shell commands with user input",
				"Use safe APIs instead of shell commands",
				"Validate and sanitize if unavoidable",
			],
			relevance: 0.8,
		})

		// Path Traversal
		checks.push({
			id: "input-path-traversal",
			description: "Verify file paths are validated to prevent directory traversal",
			examples: [
				"fs.readFile(`./uploads/${filename}`) // BAD",
				"const safePath = path.join('./uploads', path.basename(filename)) // GOOD",
			],
			fixes: [
				"Use path.basename() to strip directory components",
				"Validate paths are within expected directory",
				"Use allowlist of valid filenames",
			],
			relevance: 0.8,
		})

		return {
			name: "Input Validation & Injection",
			priority: "critical",
			checks,
		}
	}

	/**
	 * Build data protection & privacy category
	 */
	private buildDataProtectionCategory(profile: ProductProfile): ChecklistCategory {
		const checks: SecurityCheck[] = []

		checks.push({
			id: "data-encryption-at-rest",
			description: "Verify sensitive data is encrypted at rest",
			examples: [
				"// Storing plaintext sensitive data in database // BAD",
				"const encrypted = await encrypt(sensitiveData, key) // GOOD",
			],
			fixes: [
				"Encrypt sensitive fields (PII, financial data)",
				"Use database-level encryption",
				"Use application-level encryption for highly sensitive data",
			],
			relevance: 0.9,
		})

		checks.push({
			id: "data-encryption-in-transit",
			description: "Verify all data transmission uses TLS/HTTPS",
			examples: ["http://api.example.com // BAD", "https://api.example.com // GOOD"],
			fixes: ["Enforce HTTPS for all endpoints", "Use HSTS headers", "Disable insecure protocols (TLS 1.0, 1.1)"],
			relevance: 1.0,
		})

		checks.push({
			id: "data-access-control",
			description: "Verify proper access controls on sensitive data",
			examples: [
				"SELECT * FROM users // BAD - returns all fields including sensitive ones",
				"SELECT id, email FROM users // GOOD - only necessary fields",
			],
			fixes: [
				"Implement row-level security",
				"Use field-level access control",
				"Apply principle of least privilege",
			],
			relevance: 0.9,
		})

		return {
			name: "Data Protection & Privacy",
			priority: "high",
			checks,
		}
	}

	/**
	 * Build API security category
	 */
	private buildApiSecurityCategory(profile: ProductProfile): ChecklistCategory {
		const checks: SecurityCheck[] = []

		checks.push({
			id: "api-authentication",
			description: "Verify all API endpoints require authentication",
			examples: [
				"app.get('/api/users', getUsers) // BAD - no auth",
				"app.get('/api/users', authenticate, getUsers) // GOOD",
			],
			fixes: [
				"Require authentication for all non-public endpoints",
				"Use API keys or OAuth for external APIs",
				"Implement proper authorization checks",
			],
			relevance: 1.0,
		})

		checks.push({
			id: "api-rate-limiting",
			description: "Implement rate limiting on API endpoints",
			examples: [
				"app.post('/api/data', handler) // BAD - no rate limiting",
				"app.post('/api/data', rateLimiter, handler) // GOOD",
			],
			fixes: [
				"Implement per-user rate limiting",
				"Use different limits for different endpoints",
				"Return 429 status code when limit exceeded",
			],
			relevance: 0.9,
		})

		checks.push({
			id: "api-cors",
			description: "Verify CORS is properly configured",
			examples: [
				"app.use(cors({ origin: '*' })) // BAD - allows all origins",
				"app.use(cors({ origin: 'https://trusted-domain.com' })) // GOOD",
			],
			fixes: [
				"Whitelist specific origins",
				"Don't use wildcard (*) in production",
				"Set appropriate CORS headers",
			],
			relevance: 0.8,
		})

		if (profile.features.includes("graphql")) {
			checks.push({
				id: "api-graphql-depth",
				description: "Implement query depth limiting for GraphQL",
				examples: [
					"// No depth limiting // BAD",
					"const depthLimit = require('graphql-depth-limit'); server.use(depthLimit(5)) // GOOD",
				],
				fixes: [
					"Limit query depth (e.g., max 5-7 levels)",
					"Implement query complexity analysis",
					"Set query timeout",
				],
				relevance: 0.9,
			})
		}

		return {
			name: "API Security",
			priority: "high",
			checks,
		}
	}

	/**
	 * Build infrastructure & deployment category
	 */
	private buildInfrastructureCategory(profile: ProductProfile): ChecklistCategory {
		const checks: SecurityCheck[] = []

		checks.push({
			id: "infra-secrets-management",
			description: "Verify secrets are not hardcoded or committed to repository",
			examples: ["const apiKey = 'sk-1234567890' // BAD", "const apiKey = process.env.API_KEY // GOOD"],
			fixes: [
				"Use environment variables",
				"Use secrets management service (AWS Secrets Manager, etc.)",
				"Add .env to .gitignore",
			],
			relevance: 1.0,
		})

		checks.push({
			id: "infra-debug-mode",
			description: "Verify debug mode is disabled in production",
			examples: ["DEBUG=true // BAD in production", "NODE_ENV=production // GOOD"],
			fixes: [
				"Set NODE_ENV=production",
				"Disable debug logging in production",
				"Remove development-only code paths",
			],
			relevance: 0.9,
		})

		if (profile.deployment === "docker") {
			checks.push({
				id: "infra-docker-security",
				description: "Verify Docker containers follow security best practices",
				examples: [
					"FROM node:latest // BAD - using latest tag",
					"FROM node:18-alpine // GOOD - specific version, minimal image",
				],
				fixes: [
					"Use specific image versions",
					"Use minimal base images (alpine)",
					"Run as non-root user",
					"Scan images for vulnerabilities",
				],
				relevance: 0.8,
			})
		}

		if (profile.deployment === "aws" || profile.deployment === "azure" || profile.deployment === "gcp") {
			checks.push({
				id: "infra-cloud-iam",
				description: "Verify cloud IAM follows principle of least privilege",
				examples: [
					"// IAM policy with * permissions // BAD",
					"// IAM policy with specific resource ARNs // GOOD",
				],
				fixes: [
					"Grant minimum necessary permissions",
					"Use resource-specific policies",
					"Enable MFA for sensitive operations",
				],
				relevance: 0.9,
			})
		}

		return {
			name: "Infrastructure & Deployment",
			priority: "high",
			checks,
		}
	}

	/**
	 * Build third-party dependencies category
	 */
	private buildDependencyCategory(profile: ProductProfile): ChecklistCategory {
		const checks: SecurityCheck[] = []

		checks.push({
			id: "deps-vulnerability-scanning",
			description: "Verify dependencies are scanned for known vulnerabilities",
			examples: ["// No vulnerability scanning // BAD", "npm audit // GOOD - run regularly"],
			fixes: [
				"Run npm audit or yarn audit regularly",
				"Use automated tools (Snyk, Dependabot)",
				"Keep dependencies up to date",
			],
			relevance: 0.9,
		})

		checks.push({
			id: "deps-supply-chain",
			description: "Verify dependency integrity and authenticity",
			examples: ["// No integrity checks // BAD", "// Use package-lock.json with integrity hashes // GOOD"],
			fixes: [
				"Use lock files (package-lock.json, yarn.lock)",
				"Verify package signatures",
				"Use private registry for internal packages",
			],
			relevance: 0.7,
		})

		checks.push({
			id: "deps-minimize",
			description: "Minimize number of dependencies to reduce attack surface",
			examples: [
				"// Installing large frameworks for simple tasks // BAD",
				"// Use built-in Node.js APIs when possible // GOOD",
			],
			fixes: [
				"Review and remove unused dependencies",
				"Prefer built-in APIs over third-party libraries",
				"Evaluate security posture of dependencies",
			],
			relevance: 0.6,
		})

		return {
			name: "Third-party Dependencies",
			priority: "medium",
			checks,
		}
	}

	/**
	 * Filter files by pattern matching
	 */
	private filterFilesByPattern(files: string[], patterns: string[]): string[] {
		return files.filter((file) => {
			const lowerFile = file.toLowerCase()
			return patterns.some((pattern) => lowerFile.includes(pattern.toLowerCase()))
		})
	}

	/**
	 * Estimate time to complete checklist
	 */
	private estimateTime(totalChecks: number): string {
		// Assume 5-10 minutes per check on average
		const minutes = totalChecks * 7.5
		if (minutes < 60) {
			return `${Math.round(minutes)} minutes`
		}
		const hours = Math.round((minutes / 60) * 10) / 10
		return `${hours} hours`
	}
}
