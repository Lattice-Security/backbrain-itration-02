// kilocode_change - new file
const fs = require("fs").promises
const path = require("path")

const ROOT = process.argv[2] || "."
const RE = /VULN_|SCANNER_TEST_OK/

async function walk(dir) {
	const entries = await fs.readdir(dir, { withFileTypes: true })
	for (const e of entries) {
		const p = path.join(dir, e.name)
		if (e.isDirectory()) {
			if (["node_modules", ".git"].includes(e.name)) continue
			await walk(p)
		} else {
			if (!/\.(js|ts|jsx|tsx|txt|json)$/.test(e.name)) continue
			let content
			try {
				content = await fs.readFile(p, "utf8")
			} catch (err) {
				continue
			}
			const lines = content.split("\n")
			lines.forEach((ln, i) => {
				if (RE.test(ln)) {
					console.log(`${p}:${i + 1}: ${ln.trim()}`)
				}
			})
		}
	}
}

walk(ROOT).catch((err) => {
	console.error("scan error:", err)
	process.exit(2)
})
