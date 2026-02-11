# BackBrain Extension Testing Guide

## Prerequisites

1. **VS Code** installed
2. **Node.js** or **Bun** installed
3. **Semgrep** installed (or let extension auto-install)

## Quick Test (5 minutes)

### 1. Build the Extension

```bash
cd /home/v3idt/Documents/BackBrain
bun install
cd packages/extension
bun run build
```

### 2. Launch Extension in VS Code

**Option A: Press F5 in VS Code**

- Open `/home/v3idt/Documents/BackBrain` in VS Code
- Open `packages/extension/src/extension.ts`
- Press `F5` (starts Extension Development Host)

**Option B: Manual Launch**

```bash
code --extensionDevelopmentPath=/home/v3idt/Documents/BackBrain/packages/extension
```

### 3. Test Core Features

#### Test 1: Extension Activates ✅

- New VS Code window opens (Extension Development Host)
- Check Output panel → "BackBrain" channel
- Should see: "BackBrain extension activated successfully"

#### Test 2: Security Panel Opens ✅

- Click BackBrain icon in Activity Bar (left sidebar)
- OR: `Ctrl+Shift+P` → "BackBrain: Show Security Panel"
- Panel should open with "Security Issues" header

#### Test 3: Scan File ✅

Create test file with vulnerability:

```javascript
// test-vulnerable.js
const password = "hardcoded123"
eval(userInput)
const x = require("nonexistent-package")
```

- Open the file
- `Ctrl+Shift+P` → "BackBrain: Scan File"
- Security panel should show issues (3-5 issues expected)

#### Test 4: Navigate to Issue ✅

- Click any issue in the panel
- Editor should jump to that line

#### Test 5: Apply Fix ✅

- Click "Apply Fix" on an auto-fixable issue
- Code should update
- Notification: "✓ 1 issue fixed"

#### Test 6: Revert Fix ✅

- Click "Revert" in notification OR
- Check Fix History section → Click "Revert"
- Code should revert to original

#### Test 7: Generate Report ✅

- `Ctrl+Shift+P` → "BackBrain: Generate Report"
- Select "JSON Data" or "HTML Report"
- Choose save location
- File should be created

## Detailed Test (15 minutes)

### Test AI Features (Requires API Key)

#### Setup AI Provider

```bash
# Set environment variable
export OPENAI_API_KEY="your-key-here"
# OR use any other provider (ANTHROPIC_API_KEY, GOOGLE_API_KEY, etc.)
```

#### Test 8: Explain Issue ✅

- Scan a file with issues
- Select an issue in panel
- `Ctrl+Shift+P` → "BackBrain: Explain Issue"
- Output channel should show AI explanation

#### Test 9: Suggest Fix ✅

- Select an issue
- `Ctrl+Shift+P` → "BackBrain: Suggest Fix"
- Should show AI-generated fix suggestion

### Test Workspace Scanning

#### Test 10: Scan Workspace ✅

- Open a project folder
- `Ctrl+Shift+P` → "BackBrain: Scan Workspace"
- Progress notification should appear
- Panel should populate with all issues

### Test Batch Operations

#### Test 11: Batch Fix ✅

- Scan file with multiple auto-fixable issues
- `Ctrl+Shift+P` → "BackBrain: Batch Fix"
- All fixable issues should be resolved
- Summary notification appears

## Automated Tests

### Run Unit Tests

```bash
cd /home/v3idt/Documents/BackBrain
bun run test:unit
```

**Expected:** All tests pass (10+ test files)

### Run Integration Tests

```bash
bun run test:integration
```

**Expected:** All tests pass (3 test files)

### Run Performance Tests

```bash
bun run test:performance
```

**Expected:** All benchmarks pass (<100ms, <5s, <1s)

### Type Check

```bash
bun run typecheck
```

**Expected:** 0 errors

### Bundle Size Check

```bash
bun run analyze:bundle
```

**Expected:** Total size < 5MB

## Common Issues & Fixes

### Issue: "Semgrep not found"

**Fix:** Click "Install Semgrep" in notification OR install manually:

```bash
pip install semgrep
```

### Issue: "No AI provider available"

**Fix:** Set API key:

```bash
export OPENAI_API_KEY="sk-..."
```

### Issue: Extension doesn't activate

**Fix:** Check Output panel → "BackBrain" for errors

### Issue: Panel is empty after scan

**Fix:**

1. Check file has actual issues
2. Check Output panel for scan errors
3. Try scanning a different file

## Test Checklist

```
Core Features:
[ ] Extension activates without errors
[ ] Security panel opens
[ ] Scan file detects issues
[ ] Click issue navigates to code
[ ] Apply fix works
[ ] Revert fix works
[ ] Generate report (JSON)
[ ] Generate report (HTML)

AI Features (if API key available):
[ ] Explain issue works
[ ] Suggest fix works
[ ] Rate limiting prevents spam
[ ] Caching works (same issue twice)

Advanced:
[ ] Workspace scan works
[ ] Batch fix works
[ ] Fix history tracks changes
[ ] Vibe rules load from .backbrain/
[ ] Semgrep auto-install works

Tests:
[ ] Unit tests pass
[ ] Integration tests pass
[ ] Performance tests pass
[ ] Type check passes
[ ] Bundle size < 5MB
```

## Quick Smoke Test Script

Create this file and run it:

```bash
#!/bin/bash
# smoke-test.sh

echo "🧪 BackBrain Smoke Test"
echo ""

echo "1. Building extension..."
cd packages/extension && bun run build
if [ $? -ne 0 ]; then echo "❌ Build failed"; exit 1; fi
echo "✅ Build successful"

echo ""
echo "2. Running unit tests..."
cd ../.. && bun run test:unit
if [ $? -ne 0 ]; then echo "❌ Unit tests failed"; exit 1; fi
echo "✅ Unit tests passed"

echo ""
echo "3. Type checking..."
bun run typecheck
if [ $? -ne 0 ]; then echo "❌ Type check failed"; exit 1; fi
echo "✅ Type check passed"

echo ""
echo "4. Analyzing bundle..."
bun run analyze:bundle
if [ $? -ne 0 ]; then echo "⚠️  Bundle size warning"; fi

echo ""
echo "✅ All automated tests passed!"
echo ""
echo "Next: Test manually in VS Code (Press F5)"
```

Run it:

```bash
chmod +x smoke-test.sh
./smoke-test.sh
```

## Success Criteria

✅ **Extension is working** if:

1. All automated tests pass
2. Extension activates in VS Code
3. Can scan a file and see issues
4. Can apply and revert fixes
5. Can generate reports
6. No errors in Output panel

🚀 **Ready for launch** if all checkboxes above are checked!
