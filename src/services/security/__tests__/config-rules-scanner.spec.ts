// kilocode_change - new file
import { describe, it, expect, beforeEach, vi } from "vitest"
import { ConfigRulesScanner } from "../config-rules-scanner"
import type { SecurityIssue } from "../types"

// Mock fs/promises module
vi.mock("fs/promises", () => ({
	readFile: vi.fn(),
}))

import * as fs from "fs/promises"

describe("ConfigRulesScanner", () => {
	let scanner: ConfigRulesScanner
	const workspacePath = "/test/workspace"

	beforeEach(() => {
		scanner = new ConfigRulesScanner(workspacePath)
		vi.clearAllMocks()
	})

	describe("hardcoded-secret rule", () => {
		it("should detect hardcoded API key", async () => {
			const content = `
const config = {
  api_key: "sk_live_1234567890abcdefghijklmnopqrstuvwxyz",
  endpoint: "https://api.example.com"
}
`
			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("src/config.ts")

			expect(issues).toHaveLength(1)
			expect(issues[0].type).toBe("hardcoded-secret")
			expect(issues[0].severity).toBe("critical")
			expect(issues[0].title).toContain("API Key")
			expect(issues[0].cwe).toBe("CWE-798")
		})

		it("should detect AWS access key", async () => {
			const content = `
const AWS_ACCESS_KEY = "AKIAIOSFODNN7EXAMPLE"
const AWS_SECRET_KEY = "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY"
`
			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("src/aws-config.ts")

			expect(issues).toHaveLength(1)
			expect(issues[0].type).toBe("hardcoded-secret")
			expect(issues[0].title).toContain("AWS Access Key")
		})

		it("should detect private key", async () => {
			const content = `
const privateKey = \`-----BEGIN PRIVATE KEY-----
MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQC7VJTUt9Us8cKj
-----END PRIVATE KEY-----\`
`
			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("src/keys.ts")

			expect(issues).toHaveLength(1)
			expect(issues[0].type).toBe("hardcoded-secret")
			expect(issues[0].title).toContain("Private Key")
		})

		it("should detect hardcoded password", async () => {
			const content = `
const dbConfig = {
  host: "localhost",
  password: "mySecretPassword123",
  user: "admin"
}
`
			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("src/db-config.ts")

			expect(issues).toHaveLength(1)
			expect(issues[0].type).toBe("hardcoded-secret")
			expect(issues[0].title).toContain("Password")
		})

		it("should detect database URL with credentials", async () => {
			const content = `
const DATABASE_URL = "postgres://user:password@localhost:5432/mydb"
`
			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("src/config.ts")

			expect(issues).toHaveLength(1)
			expect(issues[0].type).toBe("hardcoded-secret")
			expect(issues[0].title).toContain("Database URL")
		})

		it("should detect hardcoded token", async () => {
			const content = `
const authToken = "ghp_1234567890abcdefghijklmnopqrstuvwxyz"
`
			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("src/auth.ts")

			expect(issues).toHaveLength(1)
			expect(issues[0].type).toBe("hardcoded-secret")
			expect(issues[0].title).toContain("Token")
		})

		it("should not flag environment variable references", async () => {
			const content = `
const config = {
  api_key: process.env.API_KEY,
  password: "\${PASSWORD}",
  token: process.env.TOKEN
}
`
			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("src/config.ts")

			expect(issues).toHaveLength(0)
		})

		it("should skip test files", async () => {
			const content = `
const mockApiKey = "sk_test_1234567890abcdefghijklmnopqrstuvwxyz"
`
			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("src/config.spec.ts")

			expect(issues).toHaveLength(0)
		})

		it("should report correct line number", async () => {
			const content = `const x = 1
const y = 2
const api_key = "sk_live_1234567890abcdefghijklmnopqrstuvwxyz"
const z = 3`

			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("src/config.ts")

			expect(issues).toHaveLength(1)
			expect(issues[0].line).toBe(3)
		})
	})

	describe("debug-mode rule", () => {
		it("should detect DEBUG=true in .env file", async () => {
			const content = `
DATABASE_URL=postgres://localhost/mydb
DEBUG=true
PORT=3000
`
			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile(".env.production")

			expect(issues).toHaveLength(1)
			expect(issues[0].type).toBe("debug-mode")
			expect(issues[0].severity).toBe("high")
			expect(issues[0].cwe).toBe("CWE-489")
		})

		it("should detect NODE_ENV=development in production config", async () => {
			const content = `
module.exports = {
  NODE_ENV: "development",
  port: 3000
}
`
			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("config.js")

			expect(issues).toHaveLength(1)
			expect(issues[0].type).toBe("debug-mode")
		})

		it("should detect debug: true in config", async () => {
			const content = `
export default {
  debug: true,
  verbose: false
}
`
			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("next.config.ts")

			expect(issues).toHaveLength(1)
			expect(issues[0].type).toBe("debug-mode")
		})

		it("should detect sourceMap: true in webpack config", async () => {
			const content = `
module.exports = {
  mode: 'production',
  devtool: 'source-map',
  sourceMap: true
}
`
			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("webpack.config.js")

			expect(issues).toHaveLength(1)
			expect(issues[0].type).toBe("debug-mode")
		})

		it("should only check config files", async () => {
			const content = `
const DEBUG = true
console.log("Debug mode:", DEBUG)
`
			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("src/utils.ts")

			expect(issues).toHaveLength(0)
		})

		it("should report correct line number", async () => {
			const content = `PORT=3000
DATABASE_URL=postgres://localhost/mydb
DEBUG=true
API_KEY=secret`

			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile(".env")

			expect(issues).toHaveLength(1)
			expect(issues[0].line).toBe(3)
		})
	})

	describe("insecure-dependencies rule", () => {
		it("should detect vulnerable lodash version", async () => {
			const content = JSON.stringify({
				name: "my-app",
				dependencies: {
					lodash: "4.17.20",
					express: "^4.18.0",
				},
			})

			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("package.json")

			expect(issues).toHaveLength(1)
			expect(issues[0].type).toBe("insecure-dependency")
			expect(issues[0].title).toContain("lodash")
			expect(issues[0].description).toContain("CVE-2021-23337")
			expect(issues[0].cwe).toBe("CWE-1104")
		})

		it("should detect vulnerable minimist version", async () => {
			const content = JSON.stringify({
				name: "my-app",
				devDependencies: {
					minimist: "1.2.5",
				},
			})

			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("package.json")

			expect(issues).toHaveLength(1)
			expect(issues[0].type).toBe("insecure-dependency")
			expect(issues[0].severity).toBe("critical")
			expect(issues[0].title).toContain("minimist")
		})

		it("should detect vulnerable axios version", async () => {
			const content = JSON.stringify({
				name: "my-app",
				dependencies: {
					axios: "0.21.0",
				},
			})

			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("package.json")

			expect(issues).toHaveLength(1)
			expect(issues[0].type).toBe("insecure-dependency")
			expect(issues[0].title).toContain("axios")
		})

		it("should not flag newer versions", async () => {
			const content = JSON.stringify({
				name: "my-app",
				dependencies: {
					lodash: "^4.17.21",
					axios: "^1.0.0",
				},
			})

			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("package.json")

			expect(issues).toHaveLength(0)
		})

		it("should only check package.json files", async () => {
			const content = `const lodash = require('lodash')`

			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("src/index.ts")

			expect(issues).toHaveLength(0)
		})

		it("should handle malformed package.json", async () => {
			const content = "{ invalid json"

			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("package.json")

			expect(issues).toHaveLength(0)
		})

		it("should provide fix suggestion", async () => {
			const content = JSON.stringify({
				dependencies: {
					lodash: "4.17.20",
				},
			})

			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("package.json")

			expect(issues[0].fixSuggestion).toContain("npm update lodash")
		})
	})

	describe("security-headers rule", () => {
		it("should detect missing security headers in Express app", async () => {
			const content = `
import express from 'express'

const app = express()

app.get('/', (req, res) => {
  res.send('Hello World')
})

app.listen(3000)
`
			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("src/server.ts")

			expect(issues).toHaveLength(1)
			expect(issues[0].type).toBe("missing-security-headers")
			expect(issues[0].severity).toBe("medium")
			expect(issues[0].cwe).toBe("CWE-693")
			expect(issues[0].fixSuggestion).toContain("helmet")
		})

		it("should not flag when helmet is used", async () => {
			const content = `
import express from 'express'
import helmet from 'helmet'

const app = express()
app.use(helmet())

app.listen(3000)
`
			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("src/server.ts")

			expect(issues).toHaveLength(0)
		})

		it("should not flag when CSP header is set", async () => {
			const content = `
import express from 'express'

const app = express()

app.use((req, res, next) => {
  res.setHeader('Content-Security-Policy', "default-src 'self'")
  next()
})

app.listen(3000)
`
			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("src/server.ts")

			expect(issues).toHaveLength(0)
		})

		it("should detect wildcard CORS configuration", async () => {
			const content = `
import express from 'express'
import cors from 'cors'

const app = express()

app.use(cors({
  origin: '*',
  credentials: true
}))

app.listen(3000)
`
			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("src/server.ts")

			expect(issues).toHaveLength(1)
			expect(issues[0].type).toBe("insecure-cors")
			expect(issues[0].severity).toBe("high")
			expect(issues[0].cwe).toBe("CWE-942")
			expect(issues[0].title).toContain("Wildcard CORS")
		})

		it("should not flag restricted CORS", async () => {
			const content = `
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'

const app = express()

app.use(helmet())
app.use(cors({
  origin: ['https://example.com', 'https://app.example.com']
}))

app.listen(3000)
`
			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("src/server.ts")

			expect(issues).toHaveLength(0)
		})

		it("should only check server files", async () => {
			const content = `
const express = require('express')
// This is just a comment about express()
`
			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("src/utils.ts")

			expect(issues).toHaveLength(0)
		})

		it("should check Fastify apps", async () => {
			const content = `
import fastify from 'fastify'

const app = fastify()

app.get('/', async (request, reply) => {
  return { hello: 'world' }
})

app.listen({ port: 3000 })
`
			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("src/server.ts")

			expect(issues).toHaveLength(1)
			expect(issues[0].type).toBe("missing-security-headers")
		})

		it("should check Koa apps", async () => {
			const content = `
import Koa from 'koa'

const app = new Koa()

app.use(async ctx => {
  ctx.body = 'Hello World'
})

app.listen(3000)
`
			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("src/app.ts")

			expect(issues).toHaveLength(1)
			expect(issues[0].type).toBe("missing-security-headers")
		})

		it("should report correct line number for CORS issue", async () => {
			const content = `import express from 'express'
import cors from 'cors'

const app = express()

app.use(cors({
  origin: '*'
}))

app.listen(3000)`

			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("src/server.ts")

			expect(issues).toHaveLength(1)
			expect(issues[0].line).toBe(7)
		})
	})

	describe("scan method", () => {
		it("should scan multiple files in parallel", async () => {
			const file1Content = `const api_key = "sk_live_1234567890abcdefghijklmnopqrstuvwxyz"`
			const file2Content = `DEBUG=true`
			const file3Content = JSON.stringify({ dependencies: { lodash: "4.17.20" } })

			vi.mocked(fs.readFile)
				.mockResolvedValueOnce(file1Content)
				.mockResolvedValueOnce(file2Content)
				.mockResolvedValueOnce(file3Content)

			const issues = await scanner.scan(["src/config.ts", ".env", "package.json"])

			expect(issues.length).toBeGreaterThanOrEqual(3)
			expect(issues.some((i) => i.type === "hardcoded-secret")).toBe(true)
			expect(issues.some((i) => i.type === "debug-mode")).toBe(true)
			expect(issues.some((i) => i.type === "insecure-dependency")).toBe(true)
		})

		it("should handle file read errors gracefully", async () => {
			vi.mocked(fs.readFile).mockRejectedValueOnce(new Error("ENOENT"))

			const issues = await scanner.scan(["nonexistent.ts"])

			expect(issues).toHaveLength(0)
		})

		it("should filter out null results", async () => {
			const content = `const x = 1` // No issues

			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scan(["src/clean.ts"])

			expect(issues).toHaveLength(0)
		})
	})

	describe("scanFile method", () => {
		it("should return empty array for binary files", async () => {
			vi.mocked(fs.readFile).mockRejectedValueOnce(new Error("File is binary"))

			const issues = await scanner.scanFile("image.png")

			expect(issues).toHaveLength(0)
		})

		it("should return empty array for permission errors", async () => {
			vi.mocked(fs.readFile).mockRejectedValueOnce(new Error("EACCES"))

			const issues = await scanner.scanFile("protected.ts")

			expect(issues).toHaveLength(0)
		})

		it("should check all rules for a file", async () => {
			const content = `
const api_key = "sk_live_1234567890abcdefghijklmnopqrstuvwxyz"
const DEBUG = true
`
			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("config.js")

			// Should find hardcoded secret and debug mode
			expect(issues.length).toBeGreaterThanOrEqual(1)
		})
	})

	describe("getRules method", () => {
		it("should return all rules", () => {
			const rules = scanner.getRules()

			expect(rules).toHaveLength(4)
			expect(rules.map((r) => r.id)).toContain("hardcoded-secret")
			expect(rules.map((r) => r.id)).toContain("debug-mode")
			expect(rules.map((r) => r.id)).toContain("insecure-dependencies")
			expect(rules.map((r) => r.id)).toContain("security-headers")
		})

		it("should return a copy of rules array", () => {
			const rules1 = scanner.getRules()
			const rules2 = scanner.getRules()

			expect(rules1).not.toBe(rules2)
			expect(rules1).toEqual(rules2)
		})
	})

	describe("addRule method", () => {
		it("should add a custom rule", async () => {
			const customRule = {
				id: "custom-rule",
				name: "Custom Rule",
				severity: "low" as const,
				check: (file: string, content: string): SecurityIssue | null => {
					if (content.includes("CUSTOM_ISSUE")) {
						return {
							id: "custom-1",
							severity: "low",
							type: "custom",
							title: "Custom Issue",
							description: "Found custom issue",
							file,
							line: 1,
						}
					}
					return null
				},
			}

			scanner.addRule(customRule)

			const content = "const x = CUSTOM_ISSUE"
			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("test.ts")

			expect(issues.some((i) => i.type === "custom")).toBe(true)
		})

		it("should include custom rule in getRules", () => {
			const customRule = {
				id: "custom-rule",
				name: "Custom Rule",
				severity: "low" as const,
				check: () => null,
			}

			scanner.addRule(customRule)

			const rules = scanner.getRules()
			expect(rules).toHaveLength(5)
			expect(rules.map((r) => r.id)).toContain("custom-rule")
		})
	})

	describe("edge cases", () => {
		it("should handle empty files", async () => {
			vi.mocked(fs.readFile).mockResolvedValueOnce("")

			const issues = await scanner.scanFile("empty.ts")

			expect(issues).toHaveLength(0)
		})

		it("should handle very large files", async () => {
			const largeContent =
				"const x = 1\n".repeat(10000) + 'const api_key = "sk_live_1234567890abcdefghijklmnopqrstuvwxyz"'

			vi.mocked(fs.readFile).mockResolvedValueOnce(largeContent)

			const issues = await scanner.scanFile("large.ts")

			expect(issues).toHaveLength(1)
			expect(issues[0].type).toBe("hardcoded-secret")
		})

		it("should handle files with special characters", async () => {
			const content = `const emoji = "🔑"
const api_key = "sk_live_1234567890abcdefghijklmnopqrstuvwxyz"`

			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("unicode.ts")

			expect(issues).toHaveLength(1)
			expect(issues[0].line).toBe(2)
		})

		it("should handle Windows line endings", async () => {
			const content =
				'const x = 1\r\nconst api_key = "sk_live_1234567890abcdefghijklmnopqrstuvwxyz"\r\nconst y = 2'

			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile("windows.ts")

			expect(issues).toHaveLength(1)
			expect(issues[0].type).toBe("hardcoded-secret")
		})

		it("should handle files with no extension", async () => {
			const content = `DEBUG=true`

			vi.mocked(fs.readFile).mockResolvedValueOnce(content)

			const issues = await scanner.scanFile(".env")

			expect(issues).toHaveLength(1)
			expect(issues[0].type).toBe("debug-mode")
		})
	})
})
