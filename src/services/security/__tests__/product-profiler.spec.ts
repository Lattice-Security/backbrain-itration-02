// kilocode_change - new file
import { describe, it, expect, beforeEach, vi } from "vitest"
import { ProductProfiler } from "../product-profiler"

// Mock fs/promises module
vi.mock("fs/promises", () => ({
	readFile: vi.fn(),
	readdir: vi.fn(),
}))

// Import the mocked module
import * as fs from "fs/promises"

describe("ProductProfiler", () => {
	let profiler: ProductProfiler
	const mockWorkspacePath = "/mock/workspace"

	beforeEach(() => {
		profiler = new ProductProfiler(mockWorkspacePath)
		vi.clearAllMocks()
	})

	describe("analyze", () => {
		it("should detect Next.js project with TypeScript", async () => {
			const mockPackageJson = {
				dependencies: {
					next: "^14.0.0",
					react: "^18.0.0",
				},
				devDependencies: {
					typescript: "^5.0.0",
				},
			}

			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockPackageJson))
			vi.mocked(fs.readdir).mockResolvedValueOnce([
				{ name: "tsconfig.json", isDirectory: () => false } as any,
				{ name: "src", isDirectory: () => true } as any,
			])

			const profile = await profiler.analyze()

			expect(profile.framework).toBe("nextjs")
			expect(profile.language).toBe("typescript")
		})

		it("should detect Express API with PostgreSQL and JWT", async () => {
			const mockPackageJson = {
				dependencies: {
					express: "^4.18.0",
					pg: "^8.11.0",
					jsonwebtoken: "^9.0.0",
				},
			}

			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockPackageJson))
			vi.mocked(fs.readdir).mockResolvedValueOnce([
				{ name: "package.json", isDirectory: () => false } as any,
				{ name: "src", isDirectory: () => true } as any,
			])

			const profile = await profiler.analyze()

			expect(profile.framework).toBe("express")
			expect(profile.auth).toBe("jwt")
			expect(profile.database).toBe("postgres")
			expect(profile.language).toBe("javascript")
		})

		it("should detect NestJS with Prisma and NextAuth", async () => {
			const mockPackageJson = {
				dependencies: {
					"@nestjs/core": "^10.0.0",
					"@prisma/client": "^5.0.0",
					"next-auth": "^4.0.0",
				},
				devDependencies: {
					typescript: "^5.0.0",
				},
			}

			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockPackageJson))
			vi.mocked(fs.readdir).mockResolvedValueOnce([
				{ name: "tsconfig.json", isDirectory: () => false } as any,
				{ name: "prisma", isDirectory: () => true } as any,
			])
			vi.mocked(fs.readdir).mockResolvedValueOnce([{ name: "schema.prisma", isDirectory: () => false } as any])

			const profile = await profiler.analyze()

			expect(profile.framework).toBe("nestjs")
			expect(profile.auth).toBe("nextauth")
			expect(profile.database).toBe("prisma")
			expect(profile.language).toBe("typescript")
		})

		it("should handle missing package.json gracefully", async () => {
			vi.mocked(fs.readFile).mockRejectedValueOnce(new Error("ENOENT"))
			vi.mocked(fs.readdir).mockResolvedValueOnce([{ name: "src", isDirectory: () => true } as any])

			const profile = await profiler.analyze()

			expect(profile.framework).toBeUndefined()
			expect(profile.language).toBe("javascript")
		})
	})

	describe("detectFramework", () => {
		it("should detect Next.js", async () => {
			const mockPackageJson = {
				dependencies: { next: "^14.0.0" },
			}

			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockPackageJson))
			vi.mocked(fs.readdir).mockResolvedValueOnce([])

			const profile = await profiler.analyze()
			expect(profile.framework).toBe("nextjs")
		})

		it("should detect Express", async () => {
			const mockPackageJson = {
				dependencies: { express: "^4.18.0" },
			}

			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockPackageJson))
			vi.mocked(fs.readdir).mockResolvedValueOnce([])

			const profile = await profiler.analyze()
			expect(profile.framework).toBe("express")
		})

		it("should detect NestJS", async () => {
			const mockPackageJson = {
				dependencies: { "@nestjs/core": "^10.0.0" },
			}

			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockPackageJson))
			vi.mocked(fs.readdir).mockResolvedValueOnce([])

			const profile = await profiler.analyze()
			expect(profile.framework).toBe("nestjs")
		})

		it("should detect React (standalone)", async () => {
			const mockPackageJson = {
				dependencies: { react: "^18.0.0" },
			}

			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockPackageJson))
			vi.mocked(fs.readdir).mockResolvedValueOnce([])

			const profile = await profiler.analyze()
			expect(profile.framework).toBe("react")
		})

		it("should detect Vue", async () => {
			const mockPackageJson = {
				dependencies: { vue: "^3.0.0" },
			}

			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockPackageJson))
			vi.mocked(fs.readdir).mockResolvedValueOnce([])

			const profile = await profiler.analyze()
			expect(profile.framework).toBe("vue")
		})

		it("should detect Angular", async () => {
			const mockPackageJson = {
				dependencies: { "@angular/core": "^17.0.0" },
			}

			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockPackageJson))
			vi.mocked(fs.readdir).mockResolvedValueOnce([])

			const profile = await profiler.analyze()
			expect(profile.framework).toBe("angular")
		})
	})

	describe("detectLanguage", () => {
		it("should detect TypeScript from devDependencies", async () => {
			const mockPackageJson = {
				devDependencies: { typescript: "^5.0.0" },
			}

			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockPackageJson))
			vi.mocked(fs.readdir).mockResolvedValueOnce([])

			const profile = await profiler.analyze()
			expect(profile.language).toBe("typescript")
		})

		it("should detect TypeScript from tsconfig.json", async () => {
			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify({}))
			vi.mocked(fs.readdir).mockResolvedValueOnce([{ name: "tsconfig.json", isDirectory: () => false } as any])

			const profile = await profiler.analyze()
			expect(profile.language).toBe("typescript")
		})

		it("should detect Python from requirements.txt", async () => {
			vi.mocked(fs.readFile).mockRejectedValueOnce(new Error("ENOENT"))
			vi.mocked(fs.readdir).mockResolvedValueOnce([{ name: "requirements.txt", isDirectory: () => false } as any])

			const profile = await profiler.analyze()
			expect(profile.language).toBe("python")
		})

		it("should detect Go from go.mod", async () => {
			vi.mocked(fs.readFile).mockRejectedValueOnce(new Error("ENOENT"))
			vi.mocked(fs.readdir).mockResolvedValueOnce([{ name: "go.mod", isDirectory: () => false } as any])

			const profile = await profiler.analyze()
			expect(profile.language).toBe("go")
		})

		it("should detect Rust from Cargo.toml", async () => {
			vi.mocked(fs.readFile).mockRejectedValueOnce(new Error("ENOENT"))
			vi.mocked(fs.readdir).mockResolvedValueOnce([{ name: "Cargo.toml", isDirectory: () => false } as any])

			const profile = await profiler.analyze()
			expect(profile.language).toBe("rust")
		})

		it("should default to JavaScript", async () => {
			const mockPackageJson = {}

			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockPackageJson))
			vi.mocked(fs.readdir).mockResolvedValueOnce([])

			const profile = await profiler.analyze()
			expect(profile.language).toBe("javascript")
		})
	})

	describe("detectAuth", () => {
		it("should detect NextAuth", async () => {
			const mockPackageJson = {
				dependencies: { "next-auth": "^4.0.0" },
			}

			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockPackageJson))
			vi.mocked(fs.readdir).mockResolvedValueOnce([])

			const profile = await profiler.analyze()
			expect(profile.auth).toBe("nextauth")
		})

		it("should detect Passport", async () => {
			const mockPackageJson = {
				dependencies: { passport: "^0.6.0" },
			}

			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockPackageJson))
			vi.mocked(fs.readdir).mockResolvedValueOnce([])

			const profile = await profiler.analyze()
			expect(profile.auth).toBe("passport")
		})

		it("should detect JWT", async () => {
			const mockPackageJson = {
				dependencies: { jsonwebtoken: "^9.0.0" },
			}

			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockPackageJson))
			vi.mocked(fs.readdir).mockResolvedValueOnce([])

			const profile = await profiler.analyze()
			expect(profile.auth).toBe("jwt")
		})

		it("should detect OAuth", async () => {
			const mockPackageJson = {
				dependencies: { oauth: "^0.10.0" },
			}

			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockPackageJson))
			vi.mocked(fs.readdir).mockResolvedValueOnce([])

			const profile = await profiler.analyze()
			expect(profile.auth).toBe("oauth")
		})

		it("should detect session-based auth", async () => {
			const mockPackageJson = {
				dependencies: { "express-session": "^1.17.0" },
			}

			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockPackageJson))
			vi.mocked(fs.readdir).mockResolvedValueOnce([])

			const profile = await profiler.analyze()
			expect(profile.auth).toBe("session")
		})
	})

	describe("detectDatabase", () => {
		it("should detect Prisma from dependency", async () => {
			const mockPackageJson = {
				dependencies: { "@prisma/client": "^5.0.0" },
			}

			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockPackageJson))
			vi.mocked(fs.readdir).mockResolvedValueOnce([])

			const profile = await profiler.analyze()
			expect(profile.database).toBe("prisma")
		})

		it("should detect Prisma from schema file", async () => {
			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify({}))
			vi.mocked(fs.readdir).mockResolvedValueOnce([{ name: "prisma", isDirectory: () => true } as any])
			vi.mocked(fs.readdir).mockResolvedValueOnce([{ name: "schema.prisma", isDirectory: () => false } as any])

			const profile = await profiler.analyze()
			expect(profile.database).toBe("prisma")
		})

		it("should detect TypeORM", async () => {
			const mockPackageJson = {
				dependencies: { typeorm: "^0.3.0" },
			}

			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockPackageJson))
			vi.mocked(fs.readdir).mockResolvedValueOnce([])

			const profile = await profiler.analyze()
			expect(profile.database).toBe("typeorm")
		})

		it("should detect PostgreSQL", async () => {
			const mockPackageJson = {
				dependencies: { pg: "^8.11.0" },
			}

			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockPackageJson))
			vi.mocked(fs.readdir).mockResolvedValueOnce([])

			const profile = await profiler.analyze()
			expect(profile.database).toBe("postgres")
		})

		it("should detect MySQL", async () => {
			const mockPackageJson = {
				dependencies: { mysql2: "^3.0.0" },
			}

			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockPackageJson))
			vi.mocked(fs.readdir).mockResolvedValueOnce([])

			const profile = await profiler.analyze()
			expect(profile.database).toBe("mysql")
		})

		it("should detect MongoDB", async () => {
			const mockPackageJson = {
				dependencies: { mongoose: "^8.0.0" },
			}

			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockPackageJson))
			vi.mocked(fs.readdir).mockResolvedValueOnce([])

			const profile = await profiler.analyze()
			expect(profile.database).toBe("mongodb")
		})
	})

	describe("detectDeployment", () => {
		it("should detect Docker from Dockerfile", async () => {
			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify({}))
			vi.mocked(fs.readdir).mockResolvedValueOnce([{ name: "Dockerfile", isDirectory: () => false } as any])

			const profile = await profiler.analyze()
			expect(profile.deployment).toBe("docker")
		})

		it("should detect Docker from docker-compose.yml", async () => {
			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify({}))
			vi.mocked(fs.readdir).mockResolvedValueOnce([
				{ name: "docker-compose.yml", isDirectory: () => false } as any,
			])

			const profile = await profiler.analyze()
			expect(profile.deployment).toBe("docker")
		})

		it("should detect Vercel from config file", async () => {
			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify({}))
			vi.mocked(fs.readdir).mockResolvedValueOnce([{ name: "vercel.json", isDirectory: () => false } as any])

			const profile = await profiler.analyze()
			expect(profile.deployment).toBe("vercel")
		})

		it("should detect Netlify from config file", async () => {
			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify({}))
			vi.mocked(fs.readdir).mockResolvedValueOnce([{ name: "netlify.toml", isDirectory: () => false } as any])

			const profile = await profiler.analyze()
			expect(profile.deployment).toBe("netlify")
		})

		it("should detect AWS from CDK", async () => {
			const mockPackageJson = {
				dependencies: { "aws-cdk-lib": "^2.0.0" },
			}

			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockPackageJson))
			vi.mocked(fs.readdir).mockResolvedValueOnce([])

			const profile = await profiler.analyze()
			expect(profile.deployment).toBe("aws")
		})

		it("should detect Azure from functions", async () => {
			const mockPackageJson = {
				dependencies: { "@azure/functions": "^4.0.0" },
			}

			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockPackageJson))
			vi.mocked(fs.readdir).mockResolvedValueOnce([])

			const profile = await profiler.analyze()
			expect(profile.deployment).toBe("azure")
		})

		it("should detect GCP from functions framework", async () => {
			const mockPackageJson = {
				dependencies: { "@google-cloud/functions-framework": "^3.0.0" },
			}

			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockPackageJson))
			vi.mocked(fs.readdir).mockResolvedValueOnce([])

			const profile = await profiler.analyze()
			expect(profile.deployment).toBe("gcp")
		})
	})

	describe("detectFeatures", () => {
		it("should detect API feature", async () => {
			const mockPackageJson = {
				dependencies: { express: "^4.18.0" },
			}

			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockPackageJson))
			vi.mocked(fs.readdir).mockResolvedValueOnce([])

			const profile = await profiler.analyze()
			expect(profile.features).toContain("api")
		})

		it("should detect GraphQL feature", async () => {
			const mockPackageJson = {
				dependencies: { graphql: "^16.0.0", "@apollo/server": "^4.0.0" },
			}

			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockPackageJson))
			vi.mocked(fs.readdir).mockResolvedValueOnce([])

			const profile = await profiler.analyze()
			expect(profile.features).toContain("graphql")
		})

		it("should detect WebSocket feature", async () => {
			const mockPackageJson = {
				dependencies: { "socket.io": "^4.0.0" },
			}

			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockPackageJson))
			vi.mocked(fs.readdir).mockResolvedValueOnce([])

			const profile = await profiler.analyze()
			expect(profile.features).toContain("websocket")
		})

		it("should detect REST client feature", async () => {
			const mockPackageJson = {
				dependencies: { axios: "^1.0.0" },
			}

			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockPackageJson))
			vi.mocked(fs.readdir).mockResolvedValueOnce([])

			const profile = await profiler.analyze()
			expect(profile.features).toContain("rest-client")
		})

		it("should detect testing feature", async () => {
			const mockPackageJson = {
				devDependencies: { vitest: "^1.0.0" },
			}

			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockPackageJson))
			vi.mocked(fs.readdir).mockResolvedValueOnce([])

			const profile = await profiler.analyze()
			expect(profile.features).toContain("testing")
		})

		it("should detect multiple features", async () => {
			const mockPackageJson = {
				dependencies: {
					express: "^4.18.0",
					graphql: "^16.0.0",
					"socket.io": "^4.0.0",
				},
				devDependencies: {
					vitest: "^1.0.0",
				},
			}

			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify(mockPackageJson))
			vi.mocked(fs.readdir).mockResolvedValueOnce([])

			const profile = await profiler.analyze()
			expect(profile.features).toContain("api")
			expect(profile.features).toContain("graphql")
			expect(profile.features).toContain("websocket")
			expect(profile.features).toContain("testing")
		})
	})

	describe("edge cases", () => {
		it("should handle empty workspace", async () => {
			vi.mocked(fs.readFile).mockRejectedValueOnce(new Error("ENOENT"))
			vi.mocked(fs.readdir).mockResolvedValueOnce([])

			const profile = await profiler.analyze()

			expect(profile.framework).toBeUndefined()
			expect(profile.auth).toBeUndefined()
			expect(profile.database).toBeUndefined()
			expect(profile.deployment).toBeUndefined()
			expect(profile.language).toBe("javascript")
			expect(profile.features).toEqual([])
		})

		it("should skip node_modules and hidden directories", async () => {
			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify({}))
			vi.mocked(fs.readdir).mockResolvedValueOnce([
				{ name: "node_modules", isDirectory: () => true } as any,
				{ name: ".git", isDirectory: () => true } as any,
				{ name: "src", isDirectory: () => true } as any,
			])
			vi.mocked(fs.readdir).mockResolvedValueOnce([{ name: "index.ts", isDirectory: () => false } as any])

			const profile = await profiler.analyze()

			// Should not throw and should process src directory
			expect(profile).toBeDefined()
		})

		it("should handle malformed package.json", async () => {
			vi.mocked(fs.readFile).mockResolvedValueOnce("{ invalid json")
			vi.mocked(fs.readdir).mockResolvedValueOnce([])

			const profile = await profiler.analyze()

			expect(profile.framework).toBeUndefined()
			expect(profile.language).toBe("javascript")
		})

		it("should handle permission errors when reading subdirectories", async () => {
			vi.mocked(fs.readFile).mockResolvedValueOnce(JSON.stringify({}))
			vi.mocked(fs.readdir).mockResolvedValueOnce([{ name: "src", isDirectory: () => true } as any])
			vi.mocked(fs.readdir).mockRejectedValueOnce(new Error("EACCES"))

			const profile = await profiler.analyze()

			// Should not throw
			expect(profile).toBeDefined()
		})
	})
})
