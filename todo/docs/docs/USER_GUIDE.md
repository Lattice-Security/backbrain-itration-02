# BackBrain User Guide

## Quick Start

1. **Install Extension**: Search "BackBrain" in VS Code Extensions
2. **Open Security Panel**: Click BackBrain icon in Activity Bar
3. **Scan Your Code**: Click "Scan Workspace" or use `Ctrl+Shift+P` → "BackBrain: Scan File"
4. **Review Issues**: Click any issue to navigate to code
5. **Apply Fixes**: Click "Apply Fix" for auto-fixable issues

## Features

### 🔒 Security Scanning

- **Semgrep Integration**: Industry-standard security rules
- **Vibe-Code Detection**: AI-specific issues (hallucinations, missing imports)
- **Real-time Scanning**: Scan on save or on-demand

### 🤖 AI-Powered Analysis

- **Explain Issues**: Get detailed explanations of security vulnerabilities
- **Suggest Fixes**: AI-generated fix suggestions
- **6 AI Providers**: OpenAI, Claude, Gemini, Grok, Deepseek, Kimi

### ⚡ Auto-Fix & Revert

- **One-Click Fix**: Apply fixes instantly
- **Easy Revert**: Undo any fix with one click
- **Batch Fix**: Fix multiple issues at once
- **Fix History**: Track all applied fixes

### 📊 Report Generation

- **HTML Reports**: Professional security reports
- **JSON Export**: For CI/CD integration
- **Compliance Mapping**: OWASP, CWE standards
- **Risk Scoring**: Automated risk assessment

## Commands

| Command                          | Shortcut | Description                      |
| -------------------------------- | -------- | -------------------------------- |
| `BackBrain: Scan File`           | -        | Scan current file                |
| `BackBrain: Scan Workspace`      | -        | Scan entire workspace            |
| `BackBrain: Show Security Panel` | -        | Open security panel              |
| `BackBrain: Generate Report`     | -        | Export security report           |
| `BackBrain: Explain Issue`       | -        | AI explanation of selected issue |
| `BackBrain: Suggest Fix`         | -        | AI-suggested fix                 |
| `BackBrain: Apply Fix`           | -        | Apply fix to issue               |
| `BackBrain: Revert Fix`          | -        | Undo applied fix                 |
| `BackBrain: Batch Fix`           | -        | Fix all auto-fixable issues      |

## Configuration

### Vibe Rules (`.backbrain/vibe-rules.json`)

Customize AI-specific detection rules:

```json
{
	"rules": [
		{
			"id": "missing-import",
			"title": "Missing Import",
			"severity": "high",
			"pattern": "import.*from\\s+['\"]([^'\"]+)['\"]",
			"description": "Detects potentially missing imports"
		}
	]
}
```

### Compliance Mapping (`.backbrain/compliance.json`)

Map custom rules to compliance standards:

```json
{
	"custom-rule-id": {
		"owasp": ["A03:2021"],
		"cwe": ["CWE-89"]
	}
}
```

## AI Provider Setup

1. Open Settings: `Ctrl+,` → Search "BackBrain"
2. Select AI Provider: Choose from 6 providers
3. Add API Key: Securely stored in VS Code
4. Configure Options: Context lines, streaming, etc.

## Troubleshooting

### Semgrep Not Found

- **Auto-Install**: Extension prompts to install automatically
- **Manual Install**: `pip install semgrep` or download from [semgrep.dev](https://semgrep.dev)

### AI Features Not Working

- Check API key in settings
- Verify internet connection
- Check rate limits (wait 60s between requests)

### Scan Taking Too Long

- Reduce workspace size
- Exclude folders in `.gitignore`
- Use "Scan File" for single files

## Privacy & Security

- **No Code Sent**: Only issue metadata sent to AI (optional)
- **Local Scanning**: Semgrep runs entirely locally
- **Secure Storage**: API keys encrypted in VS Code
- **Opt-in Telemetry**: Usage stats only (no code content)

## Support

- **Issues**: [GitHub Issues](https://github.com/backbrain/backbrain/issues)
- **Docs**: [Documentation](https://backbrain.dev/docs)
- **Discord**: [Community](https://discord.gg/backbrain)

## License

Proprietary © BackBrain
