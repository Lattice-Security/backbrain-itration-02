// kilocode_change - new file
// Sample vulnerable code for scanner tests

const { exec } = require("child_process")
const fs = require("fs")

// SQL injection via numeric concat
function getUserById(id) {
	return `SELECT * FROM users WHERE id = ${id}` // VULN_SQL_INJECTION_MARKER
}

// SQL injection via string concatenation
function getUserByName(name) {
	return "SELECT * FROM users WHERE name = '" + name + "'" // VULN_SQL_INJECTION_MARKER
}

// Command injection by concatenating unsanitized input
function listFiles(userInput) {
	exec("ls " + userInput) // VULN_COMMAND_INJECTION_MARKER
}

// Path traversal by concatenating filename
function readUpload(filename) {
	return fs.readFileSync("/var/data/uploads/" + filename, "utf8") // VULN_PATH_TRAVERSAL_MARKER
}

// Dangerous use of eval
function runUserCode(code) {
	return eval(code) // VULN_EVAL_MARKER
}

module.exports = { getUserById, getUserByName, listFiles, readUpload, runUserCode }
