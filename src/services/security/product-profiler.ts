// kilocode_change - new file
import * as fs from "fs/promises"
import * as path from "path"
import { ProductProfile } from "./types"

interface DetectionResult<T> {
	value: T
	confidence: "high" | "medium" | "low"
}

interface PackageJson {
	dependencies?: Record<string, string>
	devDependencies?: Record<string, string>
	scripts?: Record<string, string>
	[key: string]: any
}

/**
 * ProductProfiler analyzes a workspace to detect technology stack,
 * frameworks, authentication methods, databases, and deployment targets.
 */
export class ProductProfiler {
	constructor(private workspacePath: string) {}

	/**
	 * Analyze the workspace and generate a product profile
	 */
	async analyze(): Promise<ProductProfile> {
		const packageJson = await this.readPackageJson()
		const files = await this.scanWorkspaceFiles()

		const framework = await this.detectFramework(packageJson, files)
		const language = await this.detectLanguage(packageJson, files)
		const auth = await this.detectAuth(packageJson, files)
		const database = await this.detectDatabase(packageJson, files)
		const deployment = await this.detectDeployment(packageJson, files)
		const features = await this.detectFeatures(packageJson, files)

		return {
			framework,
			language,
			auth,
			database,
			deployment,
			features,
		}
	}

	/**
	 * Read and parse package.json if it exists
	 */
	private async readPackageJson(): Promise<PackageJson | null> {
		try {
			const packagePath = path.join(this.workspacePath, "package.json")
			const content = await fs.readFile(packagePath, "utf-8")
			return JSON.parse(content)
		} catch {
			return null
		}
	}

	/**
	 * Scan workspace for relevant files and directories
	 */
	private async scanWorkspaceFiles(): Promise<Set<string>> {
		const files = new Set<string>()

		try {
			const entries = await fs.readdir(this.workspacePath, { withFileTypes: true })

			for (const entry of entries) {
				// Skip node_modules and hidden directories
				if (entry.name.startsWith(".") || entry.name === "node_modules") {
					continue
				}

				files.add(entry.name)

				// Scan one level deep for important files
				if (entry.isDirectory()) {
					try {
						const subEntries = await fs.readdir(path.join(this.workspacePath, entry.name), {
							withFileTypes: true,
						})
						for (const subEntry of subEntries) {
							files.add(`${entry.name}/${subEntry.name}`)
						}
					} catch {
						// Skip if can't read subdirectory
					}
				}
			}
		} catch {
			// Return empty set if can't read workspace
		}

		return files
	}

	/**
	 * Detect web framework from dependencies and file structure
	 */
	private async detectFramework(
		packageJson: PackageJson | null,
		files: Set<string>,
	): Promise<ProductProfile["framework"]> {
		if (!packageJson?.dependencies) {
			return undefined
		}

		const deps = { ...packageJson.dependencies, ...packageJson.devDependencies }

		// Next.js
		if (deps["next"]) {
			return "nextjs"
		}

		// Express
		if (deps["express"]) {
			return "express"
		}

		// NestJS
		if (deps["@nestjs/core"] || deps["@nestjs/common"]) {
			return "nestjs"
		}

		// React (standalone)
		if (deps["react"] && !deps["next"]) {
			return "react"
		}

		// Vue
		if (deps["vue"]) {
			return "vue"
		}

		// Angular
		if (deps["@angular/core"]) {
			return "angular"
		}

		return undefined
	}

	/**
	 * Detect primary programming language
	 */
	private async detectLanguage(
		packageJson: PackageJson | null,
		files: Set<string>,
	): Promise<ProductProfile["language"]> {
		// Check for TypeScript
		if (packageJson?.devDependencies?.["typescript"] || files.has("tsconfig.json")) {
			return "typescript"
		}

		// Check for Python
		if (files.has("requirements.txt") || files.has("pyproject.toml") || files.has("setup.py")) {
			return "python"
		}

		// Check for Go
		if (files.has("go.mod") || files.has("go.sum")) {
			return "go"
		}

		// Check for Rust
		if (files.has("Cargo.toml")) {
			return "rust"
		}

		// Default to JavaScript if package.json exists
		if (packageJson) {
			return "javascript"
		}

		return "javascript"
	}

	/**
	 * Detect authentication method from dependencies and file patterns
	 */
	private async detectAuth(packageJson: PackageJson | null, files: Set<string>): Promise<ProductProfile["auth"]> {
		if (!packageJson?.dependencies) {
			return undefined
		}

		const deps = { ...packageJson.dependencies, ...packageJson.devDependencies }

		// NextAuth
		if (deps["next-auth"]) {
			return "nextauth"
		}

		// Passport
		if (deps["passport"]) {
			return "passport"
		}

		// JWT
		if (deps["jsonwebtoken"] || deps["jose"]) {
			return "jwt"
		}

		// OAuth libraries
		if (deps["oauth"] || deps["oauth2-server"]) {
			return "oauth"
		}

		// Session-based (express-session, cookie-session)
		if (deps["express-session"] || deps["cookie-session"]) {
			return "session"
		}

		return undefined
	}

	/**
	 * Detect database technology from dependencies and file patterns
	 */
	private async detectDatabase(
		packageJson: PackageJson | null,
		files: Set<string>,
	): Promise<ProductProfile["database"]> {
		const deps = { ...packageJson?.dependencies, ...packageJson?.devDependencies }

		// Prisma
		if (deps["@prisma/client"] || files.has("prisma/schema.prisma")) {
			return "prisma"
		}

		// TypeORM
		if (deps["typeorm"]) {
			return "typeorm"
		}

		// PostgreSQL
		if (deps["pg"] || deps["postgres"]) {
			return "postgres"
		}

		// MySQL
		if (deps["mysql"] || deps["mysql2"]) {
			return "mysql"
		}

		// MongoDB
		if (deps["mongodb"] || deps["mongoose"]) {
			return "mongodb"
		}

		return undefined
	}

	/**
	 * Detect deployment target from config files and dependencies
	 */
	private async detectDeployment(
		packageJson: PackageJson | null,
		files: Set<string>,
	): Promise<ProductProfile["deployment"]> {
		// Docker
		if (files.has("Dockerfile") || files.has("docker-compose.yml")) {
			return "docker"
		}

		// Vercel
		if (files.has("vercel.json") || packageJson?.scripts?.["vercel"]) {
			return "vercel"
		}

		// Netlify
		if (files.has("netlify.toml") || files.has("netlify.json")) {
			return "netlify"
		}

		// AWS (CloudFormation, SAM, CDK)
		if (
			files.has("template.yaml") ||
			files.has("template.yml") ||
			files.has("cdk.json") ||
			packageJson?.dependencies?.["aws-cdk-lib"]
		) {
			return "aws"
		}

		// Azure
		if (files.has("azure-pipelines.yml") || packageJson?.dependencies?.["@azure/functions"]) {
			return "azure"
		}

		// GCP
		if (files.has("app.yaml") || packageJson?.dependencies?.["@google-cloud/functions-framework"]) {
			return "gcp"
		}

		return undefined
	}

	/**
	 * Detect additional features like API, WebSocket, GraphQL
	 */
	private async detectFeatures(packageJson: PackageJson | null, files: Set<string>): Promise<string[]> {
		const features: string[] = []

		const deps = { ...packageJson?.dependencies, ...packageJson?.devDependencies }

		// API
		if (deps["express"] || deps["fastify"] || deps["koa"] || files.has("src/api") || files.has("api")) {
			features.push("api")
		}

		// GraphQL
		if (deps["graphql"] || deps["apollo-server"] || deps["@apollo/server"]) {
			features.push("graphql")
		}

		// WebSocket
		if (deps["ws"] || deps["socket.io"]) {
			features.push("websocket")
		}

		// REST API
		if (deps["axios"] || deps["node-fetch"] || deps["got"]) {
			features.push("rest-client")
		}

		// Testing
		if (deps["jest"] || deps["vitest"] || deps["mocha"]) {
			features.push("testing")
		}

		return features
	}
}
