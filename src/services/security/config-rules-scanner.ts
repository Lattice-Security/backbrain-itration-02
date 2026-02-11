// kilocode_change - new file
import * as fs from "fs/promises"
import * as path from "path"
import { SecurityIssue, SecuritySeverity } from "./types"

/**
 * A configuration rule that checks for security issues
 */
export interface ConfigRule {
	id: string
	name: string
	severity: SecuritySeverity
	check: (file: string, content: string) => SecurityIssue | null
}

/**
 * ConfigRulesScanner performs fast deterministic security checks
 * without requiring AI. Runs in parallel with AI analysis.
 */
export class ConfigRulesScanner {
	private rules: ConfigRule[]
	private workspacePath: string

	constructor(workspacePath: string = process.cwd()) {
		this.workspacePath = workspacePath
		this.rules = [
			this.createHardcodedSecretRule(),
			this.createDebugModeRule(),
			this.createInsecureDependenciesRule(),
			this.createSecurityHeadersRule(),
		]
	}

	/**
	 * Scan multiple files for security issues
	 */
	async scan(files: string[]): Promise<SecurityIssue[]> {
		const results = await Promise.all(files.map((file) => this.scanFile(file)))
		return results.flat().filter((issue): issue is SecurityIssue => issue !== null)
	}

	/**
	 * Scan a single file for security issues
	 */
	async scanFile(filePath: string): Promise<SecurityIssue[]> {
		try {
			// Resolve relative paths to absolute paths using workspace root
			const absolutePath = path.isAbsolute(filePath) ? filePath : path.join(this.workspacePath, filePath)

			// DEBUG: Log file being scanned
			console.log(`[ConfigScanner] Scanning file: ${filePath} (absolute: ${absolutePath})`)

			const content = await fs.readFile(absolutePath, "utf-8")
			const issues: SecurityIssue[] = []

			for (const rule of this.rules) {
				const issue = rule.check(filePath, content)
				if (issue) {
					console.log(`[ConfigScanner] Found issue in ${filePath}: ${issue.title}`)
					issues.push(issue)
				}
			}

			if (issues.length > 0) {
				console.log(`[ConfigScanner] File ${filePath}: ${issues.length} issues found`)
			}

			return issues
		} catch (error) {
			// DEBUG: Log errors for debugging
			if (error instanceof Error && !error.message.includes("ENOENT")) {
				console.log(`[ConfigScanner] Error reading ${filePath}: ${error.message}`)
			}
			// Skip files that can't be read (binary files, permission errors, etc.)
			return []
		}
	}

	/**
	 * Rule: Detect hardcoded secrets and API keys
	 */
	private createHardcodedSecretRule(): ConfigRule {
		return {
			id: "hardcoded-secret",
			name: "Hardcoded Secret Detected",
			severity: "critical",
			check: (file: string, content: string): SecurityIssue | null => {
				// Skip test files and node_modules
				if (
					file.includes("node_modules") ||
					file.includes(".test.") ||
					file.includes(".spec.") ||
					file.includes("__tests__")
				) {
					return null
				}

				const patterns = [
					// API keys
					{ pattern: /api[_-]?key\s*[:=]\s*['"]([a-zA-Z0-9_\-]{20,})['"]/, name: "API Key" },
					{ pattern: /apikey\s*[:=]\s*['"]([a-zA-Z0-9_\-]{20,})['"]/, name: "API Key" },
					// AWS keys
					{
						pattern: /AKIA[0-9A-Z]{16}/,
						name: "AWS Access Key",
					},
					// Private keys
					{ pattern: /-----BEGIN (RSA |EC )?PRIVATE KEY-----/, name: "Private Key" },
					// Passwords
					{ pattern: /password\s*[:=]\s*['"](?!.*\$\{)([^'"]{8,})['"]/, name: "Password" },
					{ pattern: /passwd\s*[:=]\s*['"](?!.*\$\{)([^'"]{8,})['"]/, name: "Password" },
					// Tokens - match various token formats
					{ pattern: /[Tt]oken\s*[:=]\s*['"]([a-zA-Z0-9_\-]{20,})['"]/, name: "Token" },
					{ pattern: /[Ss]ecret\s*[:=]\s*['"]([a-zA-Z0-9_\-]{20,})['"]/, name: "Secret" },
					// Database URLs with credentials
					{
						pattern: /(?:postgres|mysql|mongodb):\/\/[^:]+:[^@]+@/,
						name: "Database URL with credentials",
					},
				]

				for (const { pattern, name } of patterns) {
					const match = content.match(pattern)
					if (match) {
						const lines = content.split("\n")
						let lineNumber = 1
						let charCount = 0

						for (let i = 0; i < lines.length; i++) {
							charCount += lines[i].length + 1 // +1 for newline
							if (charCount > match.index!) {
								lineNumber = i + 1
								break
							}
						}

						return {
							id: `hardcoded-secret-${file}-${lineNumber}`,
							severity: "critical",
							type: "hardcoded-secret",
							title: `${name} hardcoded in source code`,
							description: `Found a hardcoded ${name.toLowerCase()} in the source code. Hardcoded secrets should never be committed to version control. Use environment variables or a secrets management service instead.`,
							file,
							line: lineNumber,
							cwe: "CWE-798",
							fixSuggestion:
								"Move the secret to an environment variable and use process.env or a configuration management system to access it.",
						}
					}
				}

				return null
			},
		}
	}

	/**
	 * Rule: Detect debug mode enabled in production configs
	 */
	private createDebugModeRule(): ConfigRule {
		return {
			id: "debug-mode",
			name: "Debug Mode Enabled",
			severity: "high",
			check: (file: string, content: string): SecurityIssue | null => {
				// Only check config files
				const configFiles = [
					".env",
					".env.production",
					"config.js",
					"config.ts",
					"next.config.js",
					"next.config.ts",
					"webpack.config.js",
				]

				const isConfigFile = configFiles.some((cf) => file.endsWith(cf))
				if (!isConfigFile) {
					return null
				}

				const patterns = [
					{ pattern: /DEBUG\s*=\s*true/i, context: "DEBUG=true" },
					{ pattern: /NODE_ENV\s*[:=]\s*['"]development['"]/i, context: "NODE_ENV=development" },
					{ pattern: /debug:\s*true/i, context: "debug: true" },
					{ pattern: /verbose:\s*true/i, context: "verbose: true" },
					{ pattern: /sourceMap:\s*true/i, context: "sourceMap: true" },
				]

				for (const { pattern, context } of patterns) {
					const match = content.match(pattern)
					if (match) {
						const lines = content.split("\n")
						let lineNumber = 1
						let charCount = 0

						for (let i = 0; i < lines.length; i++) {
							charCount += lines[i].length + 1
							if (charCount > match.index!) {
								lineNumber = i + 1
								break
							}
						}

						return {
							id: `debug-mode-${file}-${lineNumber}`,
							severity: "high",
							type: "debug-mode",
							title: "Debug mode enabled in production configuration",
							description: `Found '${context}' in a production configuration file. Debug mode can expose sensitive information and should be disabled in production environments.`,
							file,
							line: lineNumber,
							cwe: "CWE-489",
							fixSuggestion:
								"Set debug mode to false or use environment-specific configuration to ensure debug mode is only enabled in development.",
						}
					}
				}

				return null
			},
		}
	}

	/**
	 * Rule: Check for insecure dependencies with known CVEs
	 */
	private createInsecureDependenciesRule(): ConfigRule {
		return {
			id: "insecure-dependencies",
			name: "Insecure Dependencies",
			severity: "high",
			check: (file: string, content: string): SecurityIssue | null => {
				// Only check package.json
				if (!file.endsWith("package.json")) {
					return null
				}

				try {
					const packageJson = JSON.parse(content)
					const allDeps = {
						...packageJson.dependencies,
						...packageJson.devDependencies,
					}

					// Known vulnerable packages (simplified list - in production, use a CVE database)
					const knownVulnerable = [
						{ name: "lodash", version: "4.17.20", cve: "CVE-2021-23337", severity: "high" as const },
						{ name: "axios", version: "0.21.0", cve: "CVE-2021-3749", severity: "medium" as const },
						{ name: "minimist", version: "1.2.5", cve: "CVE-2021-44906", severity: "critical" as const },
						{ name: "node-fetch", version: "2.6.6", cve: "CVE-2022-0235", severity: "high" as const },
						{ name: "express", version: "4.17.0", cve: "CVE-2022-24999", severity: "high" as const },
					]

					for (const vuln of knownVulnerable) {
						const installedVersion = allDeps[vuln.name]
						if (installedVersion) {
							// Simple version check (in production, use semver comparison)
							const versionMatch = installedVersion.match(/[\d.]+/)
							if (versionMatch && versionMatch[0] <= vuln.version) {
								return {
									id: `insecure-dep-${vuln.name}`,
									severity: vuln.severity,
									type: "insecure-dependency",
									title: `Vulnerable dependency: ${vuln.name}`,
									description: `The package '${vuln.name}' version ${installedVersion} has a known security vulnerability (${vuln.cve}). This could expose your application to security risks.`,
									file,
									line: 1,
									cwe: "CWE-1104",
									fixSuggestion: `Update ${vuln.name} to the latest version by running: npm update ${vuln.name} or yarn upgrade ${vuln.name}`,
								}
							}
						}
					}
				} catch {
					// Invalid JSON, skip
				}

				return null
			},
		}
	}

	/**
	 * Rule: Validate security headers and CORS configuration
	 */
	private createSecurityHeadersRule(): ConfigRule {
		return {
			id: "security-headers",
			name: "Missing Security Headers",
			severity: "medium",
			check: (file: string, content: string): SecurityIssue | null => {
				// Check server configuration files
				const serverFiles = [
					"server.js",
					"server.ts",
					"app.js",
					"app.ts",
					"index.js",
					"index.ts",
					"main.js",
					"main.ts",
				]

				const isServerFile = serverFiles.some((sf) => file.endsWith(sf))
				if (!isServerFile) {
					return null
				}

				// Check for Express/Fastify/Koa server setup
				const hasServerSetup =
					content.includes("express()") || content.includes("fastify()") || content.includes("new Koa()")

				if (!hasServerSetup) {
					return null
				}

				// Check for security headers middleware
				const hasHelmet = content.includes("helmet(")
				const hasCSP = content.includes("Content-Security-Policy")
				const hasHSTS = content.includes("Strict-Transport-Security")
				const hasXFrameOptions = content.includes("X-Frame-Options")

				// Check for CORS configuration
				const hasCORS = content.includes("cors(")
				const hasWildcardCORS = content.includes("origin: '*'") || content.includes('origin:"*"')

				if (hasWildcardCORS) {
					const lines = content.split("\n")
					let lineNumber = 1

					for (let i = 0; i < lines.length; i++) {
						if (lines[i].includes("origin: '*'") || lines[i].includes('origin:"*"')) {
							lineNumber = i + 1
							break
						}
					}

					return {
						id: `cors-wildcard-${file}`,
						severity: "high",
						type: "insecure-cors",
						title: "Wildcard CORS configuration detected",
						description:
							"The CORS configuration allows requests from any origin (origin: '*'). This can expose your API to cross-site request forgery attacks.",
						file,
						line: lineNumber,
						cwe: "CWE-942",
						fixSuggestion:
							"Restrict CORS to specific trusted origins: cors({ origin: ['https://yourdomain.com'] })",
					}
				}

				if (!hasHelmet && !hasCSP && !hasHSTS && !hasXFrameOptions) {
					return {
						id: `missing-security-headers-${file}`,
						severity: "medium",
						type: "missing-security-headers",
						title: "Missing security headers middleware",
						description:
							"The server configuration does not include security headers middleware. Security headers help protect against common web vulnerabilities like XSS, clickjacking, and MITM attacks.",
						file,
						line: 1,
						cwe: "CWE-693",
						fixSuggestion:
							"Add helmet middleware: npm install helmet, then app.use(helmet()) to automatically set security headers.",
					}
				}

				return null
			},
		}
	}

	/**
	 * Get all available rules
	 */
	getRules(): ConfigRule[] {
		return [...this.rules]
	}

	/**
	 * Add a custom rule
	 */
	addRule(rule: ConfigRule): void {
		this.rules.push(rule)
	}
}
