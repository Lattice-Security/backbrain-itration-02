// kilocode_change - new file
import { describe, it, expect, beforeEach } from "vitest"
import { ThreatModeler, SecurityChecklist, FlowGroup } from "../threat-modeler"
import { ProductProfile } from "../types"

describe("ThreatModeler", () => {
	let threatModeler: ThreatModeler

	beforeEach(() => {
		threatModeler = new ThreatModeler()
	})

	describe("generateChecklist", () => {
		it("should generate checklist for Next.js app with JWT auth", async () => {
			const profile: ProductProfile = {
				framework: "nextjs",
				language: "typescript",
				auth: "jwt",
				database: "prisma",
				deployment: "vercel",
				features: ["api", "testing"],
			}

			const checklist = await threatModeler.generateChecklist(profile)

			expect(checklist).toBeDefined()
			expect(checklist.categories).toBeInstanceOf(Array)
			expect(checklist.categories.length).toBeGreaterThan(0)
			expect(checklist.totalChecks).toBeGreaterThan(0)
			expect(checklist.estimatedTime).toBeDefined()
		})

		it("should include authentication category when auth is present", async () => {
			const profile: ProductProfile = {
				framework: "express",
				language: "typescript",
				auth: "jwt",
				features: [],
			}

			const checklist = await threatModeler.generateChecklist(profile)

			const authCategory = checklist.categories.find((cat) => cat.name === "Authentication & Authorization")
			expect(authCategory).toBeDefined()
			expect(authCategory?.priority).toBe("critical")
			expect(authCategory?.checks.length).toBeGreaterThan(0)
		})

		it("should include JWT-specific checks when auth is JWT", async () => {
			const profile: ProductProfile = {
				framework: "express",
				language: "typescript",
				auth: "jwt",
				features: [],
			}

			const checklist = await threatModeler.generateChecklist(profile)

			const authCategory = checklist.categories.find((cat) => cat.name === "Authentication & Authorization")
			const jwtSecretCheck = authCategory?.checks.find((check) => check.id === "auth-jwt-secret")
			const jwtExpiryCheck = authCategory?.checks.find((check) => check.id === "auth-jwt-expiry")

			expect(jwtSecretCheck).toBeDefined()
			expect(jwtExpiryCheck).toBeDefined()
			expect(jwtSecretCheck?.relevance).toBe(1.0)
		})

		it("should include OAuth-specific checks when auth is OAuth", async () => {
			const profile: ProductProfile = {
				framework: "express",
				language: "typescript",
				auth: "oauth",
				features: [],
			}

			const checklist = await threatModeler.generateChecklist(profile)

			const authCategory = checklist.categories.find((cat) => cat.name === "Authentication & Authorization")
			const oauthStateCheck = authCategory?.checks.find((check) => check.id === "auth-oauth-state")

			expect(oauthStateCheck).toBeDefined()
			expect(oauthStateCheck?.relevance).toBe(1.0)
		})

		it("should include session-specific checks when auth is session", async () => {
			const profile: ProductProfile = {
				framework: "express",
				language: "typescript",
				auth: "session",
				features: [],
			}

			const checklist = await threatModeler.generateChecklist(profile)

			const authCategory = checklist.categories.find((cat) => cat.name === "Authentication & Authorization")
			const sessionConfigCheck = authCategory?.checks.find((check) => check.id === "auth-session-config")

			expect(sessionConfigCheck).toBeDefined()
			expect(sessionConfigCheck?.relevance).toBe(1.0)
		})

		it("should always include input validation category", async () => {
			const profile: ProductProfile = {
				framework: "react",
				language: "typescript",
				features: [],
			}

			const checklist = await threatModeler.generateChecklist(profile)

			const inputCategory = checklist.categories.find((cat) => cat.name === "Input Validation & Injection")
			expect(inputCategory).toBeDefined()
			expect(inputCategory?.priority).toBe("critical")
		})

		it("should include SQL injection checks when database is present", async () => {
			const profile: ProductProfile = {
				framework: "express",
				language: "typescript",
				database: "postgres",
				features: [],
			}

			const checklist = await threatModeler.generateChecklist(profile)

			const inputCategory = checklist.categories.find((cat) => cat.name === "Input Validation & Injection")
			const sqlInjectionCheck = inputCategory?.checks.find((check) => check.id === "input-sql-injection")

			expect(sqlInjectionCheck).toBeDefined()
			expect(sqlInjectionCheck?.relevance).toBe(1.0)
		})

		it("should include XSS checks for frontend frameworks", async () => {
			const profile: ProductProfile = {
				framework: "react",
				language: "typescript",
				features: [],
			}

			const checklist = await threatModeler.generateChecklist(profile)

			const inputCategory = checklist.categories.find((cat) => cat.name === "Input Validation & Injection")
			const xssCheck = inputCategory?.checks.find((check) => check.id === "input-xss")

			expect(xssCheck).toBeDefined()
			expect(xssCheck?.relevance).toBe(0.9)
		})

		it("should include data protection category when database is present", async () => {
			const profile: ProductProfile = {
				framework: "express",
				language: "typescript",
				database: "mongodb",
				features: [],
			}

			const checklist = await threatModeler.generateChecklist(profile)

			const dataCategory = checklist.categories.find((cat) => cat.name === "Data Protection & Privacy")
			expect(dataCategory).toBeDefined()
			expect(dataCategory?.priority).toBe("high")
			expect(dataCategory?.checks.length).toBeGreaterThan(0)
		})

		it("should include API security category when API feature is present", async () => {
			const profile: ProductProfile = {
				framework: "express",
				language: "typescript",
				features: ["api"],
			}

			const checklist = await threatModeler.generateChecklist(profile)

			const apiCategory = checklist.categories.find((cat) => cat.name === "API Security")
			expect(apiCategory).toBeDefined()
			expect(apiCategory?.priority).toBe("high")
		})

		it("should include GraphQL-specific checks when GraphQL feature is present", async () => {
			const profile: ProductProfile = {
				framework: "express",
				language: "typescript",
				features: ["graphql"],
			}

			const checklist = await threatModeler.generateChecklist(profile)

			const apiCategory = checklist.categories.find((cat) => cat.name === "API Security")
			const graphqlCheck = apiCategory?.checks.find((check) => check.id === "api-graphql-depth")

			expect(graphqlCheck).toBeDefined()
			expect(graphqlCheck?.relevance).toBe(0.9)
		})

		it("should include infrastructure category when deployment is present", async () => {
			const profile: ProductProfile = {
				framework: "express",
				language: "typescript",
				deployment: "aws",
				features: [],
			}

			const checklist = await threatModeler.generateChecklist(profile)

			const infraCategory = checklist.categories.find((cat) => cat.name === "Infrastructure & Deployment")
			expect(infraCategory).toBeDefined()
			expect(infraCategory?.priority).toBe("high")
		})

		it("should include Docker-specific checks when deployment is Docker", async () => {
			const profile: ProductProfile = {
				framework: "express",
				language: "typescript",
				deployment: "docker",
				features: [],
			}

			const checklist = await threatModeler.generateChecklist(profile)

			const infraCategory = checklist.categories.find((cat) => cat.name === "Infrastructure & Deployment")
			const dockerCheck = infraCategory?.checks.find((check) => check.id === "infra-docker-security")

			expect(dockerCheck).toBeDefined()
			expect(dockerCheck?.relevance).toBe(0.8)
		})

		it("should include cloud IAM checks for cloud deployments", async () => {
			const cloudProviders: Array<ProductProfile["deployment"]> = ["aws", "azure", "gcp"]

			for (const deployment of cloudProviders) {
				const profile: ProductProfile = {
					framework: "express",
					language: "typescript",
					deployment,
					features: [],
				}

				const checklist = await threatModeler.generateChecklist(profile)

				const infraCategory = checklist.categories.find((cat) => cat.name === "Infrastructure & Deployment")
				const iamCheck = infraCategory?.checks.find((check) => check.id === "infra-cloud-iam")

				expect(iamCheck).toBeDefined()
			}
		})

		it("should always include dependency category", async () => {
			const profile: ProductProfile = {
				framework: "react",
				language: "typescript",
				features: [],
			}

			const checklist = await threatModeler.generateChecklist(profile)

			const depsCategory = checklist.categories.find((cat) => cat.name === "Third-party Dependencies")
			expect(depsCategory).toBeDefined()
			expect(depsCategory?.priority).toBe("medium")
			expect(depsCategory?.checks.length).toBeGreaterThan(0)
		})

		it("should calculate correct total checks", async () => {
			const profile: ProductProfile = {
				framework: "nextjs",
				language: "typescript",
				auth: "jwt",
				database: "prisma",
				deployment: "vercel",
				features: ["api", "graphql"],
			}

			const checklist = await threatModeler.generateChecklist(profile)

			const expectedTotal = checklist.categories.reduce((sum, cat) => sum + cat.checks.length, 0)
			expect(checklist.totalChecks).toBe(expectedTotal)
		})

		it("should provide estimated time based on number of checks", async () => {
			const profile: ProductProfile = {
				framework: "express",
				language: "typescript",
				features: [],
			}

			const checklist = await threatModeler.generateChecklist(profile)

			expect(checklist.estimatedTime).toMatch(/\d+\s+(minutes|hours)/)
		})

		it("should have all checks with required fields", async () => {
			const profile: ProductProfile = {
				framework: "nextjs",
				language: "typescript",
				auth: "jwt",
				database: "prisma",
				features: ["api"],
			}

			const checklist = await threatModeler.generateChecklist(profile)

			for (const category of checklist.categories) {
				for (const check of category.checks) {
					expect(check.id).toBeDefined()
					expect(check.description).toBeDefined()
					expect(check.examples).toBeInstanceOf(Array)
					expect(check.examples.length).toBeGreaterThan(0)
					expect(check.fixes).toBeInstanceOf(Array)
					expect(check.fixes.length).toBeGreaterThan(0)
					expect(check.relevance).toBeGreaterThanOrEqual(0)
					expect(check.relevance).toBeLessThanOrEqual(1)
				}
			}
		})
	})

	describe("proposeFlowGroups", () => {
		it("should propose authentication flow group when auth is present", async () => {
			const profile: ProductProfile = {
				framework: "express",
				language: "typescript",
				auth: "jwt",
				features: [],
			}

			const files = ["src/auth/login.ts", "src/auth/jwt.ts", "src/middleware/auth.ts", "src/utils/helper.ts"]

			const flowGroups = await threatModeler.proposeFlowGroups(profile, files)

			const authGroup = flowGroups.find((fg) => fg.name === "Authentication & Authorization")
			expect(authGroup).toBeDefined()
			expect(authGroup?.priority).toBe(1)
			expect(authGroup?.files).toContain("src/auth/login.ts")
			expect(authGroup?.files).toContain("src/auth/jwt.ts")
			expect(authGroup?.files).toContain("src/middleware/auth.ts")
			expect(authGroup?.checklistFocus).toContain("authentication")
		})

		it("should propose API security flow group when API feature is present", async () => {
			const profile: ProductProfile = {
				framework: "express",
				language: "typescript",
				features: ["api"],
			}

			const files = [
				"src/api/users.ts",
				"src/routes/products.ts",
				"src/controllers/orders.ts",
				"src/utils/helper.ts",
			]

			const flowGroups = await threatModeler.proposeFlowGroups(profile, files)

			const apiGroup = flowGroups.find((fg) => fg.name === "API Security")
			expect(apiGroup).toBeDefined()
			expect(apiGroup?.priority).toBe(2)
			expect(apiGroup?.files).toContain("src/api/users.ts")
			expect(apiGroup?.files).toContain("src/routes/products.ts")
			expect(apiGroup?.files).toContain("src/controllers/orders.ts")
			expect(apiGroup?.checklistFocus).toContain("api-security")
		})

		it("should propose data access flow group when database is present", async () => {
			const profile: ProductProfile = {
				framework: "express",
				language: "typescript",
				database: "prisma",
				features: [],
			}

			const files = ["src/models/user.ts", "src/repository/orders.ts", "src/db/schema.ts", "src/utils/helper.ts"]

			const flowGroups = await threatModeler.proposeFlowGroups(profile, files)

			const dataGroup = flowGroups.find((fg) => fg.name === "Data Access & Storage")
			expect(dataGroup).toBeDefined()
			expect(dataGroup?.priority).toBe(3)
			expect(dataGroup?.files).toContain("src/models/user.ts")
			expect(dataGroup?.files).toContain("src/repository/orders.ts")
			expect(dataGroup?.files).toContain("src/db/schema.ts")
			expect(dataGroup?.checklistFocus).toContain("data-access")
		})

		it("should propose configuration flow group when deployment is present", async () => {
			const profile: ProductProfile = {
				framework: "express",
				language: "typescript",
				deployment: "docker",
				features: [],
			}

			const files = ["src/config/app.ts", ".env.example", "docker-compose.yml", "src/utils/helper.ts"]

			const flowGroups = await threatModeler.proposeFlowGroups(profile, files)

			const configGroup = flowGroups.find((fg) => fg.name === "Configuration & Deployment")
			expect(configGroup).toBeDefined()
			expect(configGroup?.priority).toBe(4)
			expect(configGroup?.files).toContain("src/config/app.ts")
			expect(configGroup?.files).toContain("docker-compose.yml")
			expect(configGroup?.checklistFocus).toContain("configuration")
		})

		it("should create business logic flow group for remaining files", async () => {
			const profile: ProductProfile = {
				framework: "express",
				language: "typescript",
				features: [],
			}

			const files = ["src/services/payment.ts", "src/utils/helper.ts", "src/lib/email.ts"]

			const flowGroups = await threatModeler.proposeFlowGroups(profile, files)

			const businessGroup = flowGroups.find((fg) => fg.name === "Business Logic")
			expect(businessGroup).toBeDefined()
			expect(businessGroup?.priority).toBe(5)
			expect(businessGroup?.files.length).toBeGreaterThan(0)
			expect(businessGroup?.checklistFocus).toContain("business-logic")
		})

		it("should order flow groups by priority", async () => {
			const profile: ProductProfile = {
				framework: "express",
				language: "typescript",
				auth: "jwt",
				database: "postgres",
				deployment: "aws",
				features: ["api"],
			}

			const files = [
				"src/auth/login.ts",
				"src/api/users.ts",
				"src/models/user.ts",
				"src/config/app.ts",
				"src/services/payment.ts",
			]

			const flowGroups = await threatModeler.proposeFlowGroups(profile, files)

			// Verify priorities are in ascending order
			for (let i = 0; i < flowGroups.length - 1; i++) {
				expect(flowGroups[i].priority).toBeLessThanOrEqual(flowGroups[i + 1].priority)
			}
		})

		it("should not duplicate files across flow groups", async () => {
			const profile: ProductProfile = {
				framework: "express",
				language: "typescript",
				auth: "jwt",
				database: "postgres",
				features: ["api"],
			}

			const files = ["src/auth/login.ts", "src/api/users.ts", "src/models/user.ts"]

			const flowGroups = await threatModeler.proposeFlowGroups(profile, files)

			const allAssignedFiles = flowGroups.flatMap((fg) => fg.files)
			const uniqueFiles = new Set(allAssignedFiles)

			expect(allAssignedFiles.length).toBe(uniqueFiles.size)
		})

		it("should handle empty file list", async () => {
			const profile: ProductProfile = {
				framework: "express",
				language: "typescript",
				features: [],
			}

			const flowGroups = await threatModeler.proposeFlowGroups(profile, [])

			expect(flowGroups).toBeInstanceOf(Array)
			expect(flowGroups.length).toBe(0)
		})

		it("should handle GraphQL files in API security group", async () => {
			const profile: ProductProfile = {
				framework: "express",
				language: "typescript",
				features: ["graphql"],
			}

			const files = ["src/graphql/schema.ts", "src/graphql/resolvers.ts", "src/utils/helper.ts"]

			const flowGroups = await threatModeler.proposeFlowGroups(profile, files)

			const apiGroup = flowGroups.find((fg) => fg.name === "API Security")
			expect(apiGroup).toBeDefined()
			expect(apiGroup?.files).toContain("src/graphql/schema.ts")
			expect(apiGroup?.files).toContain("src/graphql/resolvers.ts")
		})

		it("should assign all files to exactly one flow group", async () => {
			const profile: ProductProfile = {
				framework: "express",
				language: "typescript",
				auth: "jwt",
				database: "postgres",
				features: ["api"],
			}

			const files = [
				"src/auth/login.ts",
				"src/api/users.ts",
				"src/models/user.ts",
				"src/services/payment.ts",
				"src/utils/helper.ts",
			]

			const flowGroups = await threatModeler.proposeFlowGroups(profile, files)

			const allAssignedFiles = flowGroups.flatMap((fg) => fg.files)
			expect(allAssignedFiles.sort()).toEqual(files.sort())
		})
	})
})
