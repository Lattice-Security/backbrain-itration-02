# AI-Generated Code Issue Research Methodology

> How to systematically identify what AI code generation tools get wrong, so we can build comprehensive detection rules.

## Overview

This document outlines a research methodology for discovering AI code generation failures, the ideal team to conduct this research, and what they would likely discover. This feeds directly into improving BackBrain's `VibeCodeScanner` and detection rules.

---

## Research Methodology

### 1. **Telemetry & Real-World Data Collection**

#### Approach

- **Collect failure logs**: Instrument Cursor, GitHub Copilot, ChatGPT, Claude Code Completions to track when generated code fails
- **Stack Overflow mining**: Analyze questions tagged with `ai-generated-code`, `copilot-error`, `cursor-bug`
- **Git commit analysis**: Look for patterns in commits that revert AI-generated code (`git log --grep="revert|fix.*ai|fix.*copilot"`)

#### What to Track

```
- Import errors (module not found)
- Runtime exceptions (TypeError, ReferenceError)
- Type mismatches
- Logic errors that pass compilation but fail runtime
- Security vulnerabilities introduced
- Performance anti-patterns
- Style inconsistencies
```

#### Tools

- **GitHub API**: Search issues/PRs mentioning AI tools
- **Reddit/Stack Overflow scrapers**: Targeted subreddits (`r/cursor`, `r/githubcopilot`, `r/ChatGPT`)
- **Telemetry SDK**: Optional opt-in from users (privacy-first)

---

### 2. **Controlled Generation & Fuzzing**

#### Approach

Generate code systematically and test it:

#### Test Matrix

```
Language × Task Type × Complexity × Context Size
```

**Languages**: Python, JavaScript/TypeScript, Java, Go, Rust

**Task Types**:

- CRUD operations
- API endpoints
- Data processing
- Async/concurrency
- File I/O
- Database queries
- Error handling
- Authentication/authorization

**Complexity Levels**:

- Single function (10-20 lines)
- Module (100-200 lines)
- Multi-file project (500+ lines)

**Context Sizes**:

- Zero context (fresh start)
- Partial context (similar examples)
- Full context (entire codebase)

#### Execution

1. Generate 1000s of code samples per combination
2. Run static analysis (ESLint, pylint, etc.)
3. Run tests (if provided)
4. Execute code (sandboxed)
5. Categorize failures

#### Expected Discoveries

- **Context window failures**: AI loses track of variables in large files
- **Multi-file consistency**: Mismatches across files
- **Edge case handling**: Missing null checks, boundary conditions
- **Async race conditions**: Improper promise/await usage

---

### 3. **Pattern Mining from Existing Detections**

#### Current BackBrain Detections

From `vibe-code-scanner.ts`:

1. **Missing imports** ✅
2. **Name mismatches** ✅
3. **Unhandled promises** ✅
4. **Dead code** ✅
5. **Type mismatches** ✅
6. **Hallucinated dependencies** ✅

#### Pattern Expansion Strategy

For each detection, ask:

- **What variations exist?**
    - Example: "Missing imports" → also check for incorrect import paths, wrong default vs named exports
- **What related issues occur?**
    - Example: "Name mismatches" → also check for shadowed variables, scope confusion
- **What edge cases aren't caught?**
    - Example: "Unhandled promises" → what about Promise.all without catch?

---

### 4. **Reddit/Discord/Community Mining**

#### Target Communities

- **r/cursor** - Cursor IDE users
- **r/githubcopilot** - GitHub Copilot discussions
- **r/ChatGPT** - AI coding discussions
- **r/learnprogramming** - Often see AI-generated code issues
- **Discord servers**: Cursor, GitHub Copilot official communities

#### Search Patterns

```
- "AI generated code that doesn't work"
- "Copilot bug"
- "Why does this AI code fail?"
- "Cursor generated broken code"
- "AI hallucination in code"
```

#### Extraction

- Categorize by issue type
- Track frequency
- Note language/framework
- Collect before/after fixes

---

### 5. **Academic Research Review**

#### Papers to Review

- "Asleep at the Keyboard? Assessing the Security of GitHub Copilot's Code Contributions" (Pearce et al., 2021)
- "CodexGLUE: A Machine Learning Benchmark Dataset for Code Understanding and Generation" (Lu et al., 2021)
- "Evaluating Large Language Models Trained on Code" (Chen et al., 2021) - OpenAI Codex paper
- Recent LLM evaluation papers from NeurIPS, ICSE, ASE

#### Findings to Extract

- Failure modes documented in research
- Common vulnerability patterns
- Language-specific issues
- Test datasets we can use

---

### 6. **Differential Testing**

#### Approach

Compare AI-generated code to human-written code for the same task.

#### Process

1. Collect human-written solutions to common problems (LeetCode, HackerRank)
2. Generate AI solutions to the same problems
3. Run both through:
    - Static analyzers
    - Fuzzers
    - Security scanners
    - Performance profilers
4. Identify differences

#### Tools

- **Semgrep**: Compare rule hits
- **CodeQL**: Security analysis
- **AFL/libFuzzer**: Fuzzing
- **Valgrind**: Memory issues (C/C++)

---

## Ideal Team Composition

### **The "Crack Team" to Figure This Out**

#### **Core Team (3-4 people)**

1. **Security Researcher / Penetration Tester**

    - **Role**: Find security vulnerabilities AI introduces
    - **Skills**: OWASP Top 10 expertise, vulnerability assessment, exploit development
    - **Focus**: SQL injection patterns, XSS, auth bypasses, insecure defaults
    - **Output**: Security-focused detection rules

2. **Static Analysis Engineer**

    - **Role**: Build AST-based detectors
    - **Skills**: Compiler theory, tree-sitter, pattern matching, rule engines
    - **Focus**: Logic errors, type issues, control flow problems
    - **Output**: Fast, precise detection rules (like current `VibeCodeScanner`)

3. **Data Scientist / ML Researcher**

    - **Role**: Analyze patterns, build classification models
    - **Skills**: NLP, clustering, pattern recognition, statistical analysis
    - **Focus**: Discover new failure modes, categorize issues, predict high-risk patterns
    - **Output**: Issue taxonomy, priority scoring, new detection ideas

4. **Full-Stack Developer / Code Quality Engineer**
    - **Role**: Real-world testing, integration
    - **Skills**: Multiple languages, testing frameworks, CI/CD
    - **Focus**: Reproduce issues, validate fixes, integrate into tooling
    - **Output**: Test cases, integration code, user feedback loop

#### **Extended Team (2-3 people)**

5. **DevOps / Infrastructure Engineer**

    - **Role**: Scalable data collection, telemetry
    - **Skills**: Cloud infrastructure, data pipelines, privacy compliance
    - **Focus**: Collect real-world data safely and at scale

6. **UX Researcher** (Part-time)

    - **Role**: Understand developer pain points
    - **Skills**: User interviews, surveys, analytics
    - **Focus**: Which issues matter most to developers? What's the priority?

7. **Academic Collaborator** (Advisor)
    - **Role**: Research insights, paper reviews
    - **Skills**: Published research, peer review, academic connections
    - **Focus**: Latest findings, benchmark datasets, validation

---

## Expected Discoveries

### **Category 1: Syntax & Import Errors** (High Frequency, Low Impact)

#### Current Coverage: ✅ Partial

- Missing imports ✅
- Hallucinated dependencies ✅

#### Likely Additions:

- **Incorrect import paths** (typos, wrong case)
- **Wrong import syntax** (default vs named exports)
- **Circular dependencies** (AI doesn't check dependency graphs)
- **Version mismatches** (importing v2 API when v3 is installed)
- **Missing type definitions** (TypeScript `@types` packages)

#### Detection Methods:

- AST parsing (tree-sitter)
- Package.json validation
- Dependency graph analysis

---

### **Category 2: Type & Logic Errors** (Medium Frequency, High Impact)

#### Current Coverage: ⚠️ Basic

- Type mismatches ⚠️ (basic heuristics)
- Name mismatches ✅

#### Likely Additions:

- **Null/undefined access** (forgetting optional chaining)
- **Off-by-one errors** (array indices, loop bounds)
- **Race conditions** (improper async/await, missing locks)
- **Type narrowing failures** (TypeScript)
- **Generic type misuse** (wrong inference)
- **Incorrect operator precedence** (parentheses missing)

#### Detection Methods:

- Control flow analysis
- Type checking (tsserver integration)
- Symbolic execution (advanced)

---

### **Category 3: Security Vulnerabilities** (Low Frequency, Critical Impact)

#### Current Coverage: ✅ Semgrep integration

- Traditional vulns via Semgrep ✅

#### AI-Specific Security Issues:

- **Insecure defaults** (AI picks first solution, may not be secure)
- **Hardcoded secrets** (API keys, passwords in code)
- **Missing input validation** (trusting user input)
- **SQL injection** (string concatenation instead of parameterized queries)
- **XSS vulnerabilities** (unescaped user content)
- **Path traversal** (file operations without sanitization)
- **SSRF** (fetching URLs from user input)
- **Insecure randomness** (using `Math.random()` for crypto)

#### Detection Methods:

- Pattern matching (Semgrep rules)
- Taint analysis (advanced)
- Security-focused AST analysis

---

### **Category 4: Performance Anti-Patterns** (Medium Frequency, Medium Impact)

#### Current Coverage: ❌ None

#### Likely Discoveries:

- **N+1 queries** (loops with database calls)
- **Inefficient algorithms** (O(n²) when O(n) possible)
- **Memory leaks** (unclosed resources, event listeners)
- **Synchronous blocking** (fs.readFileSync in async context)
- **Unnecessary re-renders** (React components)
- **Large bundle sizes** (importing entire libraries)

#### Detection Methods:

- AST analysis (query patterns, loop detection)
- Bundle analyzer integration
- Performance profiling hints

---

### **Category 5: Framework/Library Misuse** (High Frequency, Medium Impact)

#### Current Coverage: ⚠️ Partial (deprecated APIs only)

#### Likely Additions:

- **Wrong API version** (using old React patterns)
- **Missing hooks dependencies** (React useEffect)
- **Incorrect lifecycle usage** (React, Vue)
- **Wrong async patterns** (Node.js callbacks vs promises)
- **ORM misuse** (N+1 queries, missing indexes)
- **State management errors** (Redux, Zustand immutability)

#### Detection Methods:

- Framework-specific linters
- Version-aware rule sets
- AST pattern matching

---

### **Category 6: Context & Consistency Issues** (AI-Specific, High Frequency)

#### Current Coverage: ✅ Partial

- Name mismatches ✅

#### Likely Additions:

- **Variable shadowing** (naming conflicts across scopes)
- **Inconsistent naming conventions** (camelCase vs snake_case)
- **Mixed async patterns** (callbacks, promises, async/await in same codebase)
- **Inconsistent error handling** (some functions throw, others return null)
- **Code style drift** (tabs vs spaces, quote styles)
- **Import organization** (random order, missing grouping)

#### Detection Methods:

- Cross-file analysis
- Style guide enforcement
- Consistency checks

---

### **Category 7: Edge Cases & Error Handling** (Medium Frequency, High Impact)

#### Current Coverage: ⚠️ Partial (unhandled promises)

#### Likely Additions:

- **Missing error handling** (try/catch blocks)
- **Swallowed errors** (empty catch blocks)
- **Incorrect error types** (catching wrong exceptions)
- **Missing boundary checks** (array out of bounds)
- **Division by zero** (numeric operations)
- **Empty/null collection handling** (iterating empty arrays)
- **Timeout handling** (network requests without timeouts)

#### Detection Methods:

- Control flow analysis
- Exception flow tracking
- Boundary value analysis

---

### **Category 8: Dead Code & Unreachable Logic** (Low Frequency, Low Impact)

#### Current Coverage: ✅ Yes

- Dead code after return ✅

#### Likely Additions:

- **Unused imports** (imported but never used)
- **Unused variables** (declared but never referenced)
- **Always-true conditions** (if (true) { ... })
- **Always-false conditions** (if (false) { ... })
- **Duplicate code blocks** (AI regenerates same logic)

#### Detection Methods:

- Symbol table analysis
- Unused symbol detection
- Constant propagation

---

## Prioritization Matrix

### **Impact × Frequency = Priority**

| Category                 | Frequency | Impact   | Priority |
| ------------------------ | --------- | -------- | -------- |
| Security Vulnerabilities | Low       | Critical | **P0**   |
| Type & Logic Errors      | Medium    | High     | **P0**   |
| Context & Consistency    | High      | Medium   | **P1**   |
| Framework Misuse         | High      | Medium   | **P1**   |
| Edge Cases & Errors      | Medium    | High     | **P1**   |
| Performance Issues       | Medium    | Medium   | **P2**   |
| Syntax & Imports         | High      | Low      | **P2**   |
| Dead Code                | Low       | Low      | **P3**   |

---

## Research Output Format

### **Issue Taxonomy**

Each discovered issue should be documented as:

```typescript
{
  id: 'vibe-code.{category}.{specific-issue}',
  title: 'Human-readable title',
  description: 'What the issue is',
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info',
  frequency: 'high' | 'medium' | 'low', // How often AI makes this mistake
  impact: 'critical' | 'high' | 'medium' | 'low', // Severity if it occurs
  detectionMethod: 'regex' | 'ast' | 'type-check' | 'ai',
  examples: [
    {
      bad: 'code with issue',
      good: 'fixed code',
      explanation: 'why this is wrong'
    }
  ],
  languages: ['typescript', 'javascript', 'python'],
  frameworks: ['react', 'express'], // If framework-specific
  rulePattern?: RegExp,
  astPattern?: string, // Tree-sitter query
  aiPrompt?: string // For AI-based detection
}
```

---

## Next Steps

1. **Phase 1 (Week 1-2)**: Set up data collection infrastructure

    - GitHub API scraper
    - Community mining scripts
    - Telemetry opt-in (if applicable)

2. **Phase 2 (Week 3-4)**: Controlled generation testing

    - Build test matrix
    - Generate 1000s of samples
    - Categorize failures

3. **Phase 3 (Week 5-6)**: Pattern analysis

    - Mine collected data
    - Identify top 20 failure modes
    - Prioritize by impact × frequency

4. **Phase 4 (Week 7-8)**: Rule implementation

    - Implement top 10 detections in `VibeCodeScanner`
    - Write test cases
    - Validate against real codebases

5. **Phase 5 (Ongoing)**: Iteration
    - Collect user feedback
    - Monitor false positives/negatives
    - Continuously refine

---

## Resources & Tools

### **Data Sources**

- GitHub Issues/PRs: `ai-generated`, `copilot`, `cursor`
- Stack Overflow: Tag filtering
- Reddit: Subreddit scraping
- Academic papers: Google Scholar, ArXiv

### **Analysis Tools**

- **tree-sitter**: AST parsing for detection rules
- **Semgrep**: Pattern matching engine
- **CodeQL**: Advanced security analysis
- **ESLint/TSLint**: Existing rule sets
- **Jupyter Notebooks**: Data analysis and visualization

### **Testing Infrastructure**

- **Sandbox environments**: Docker containers for safe execution
- **Fuzzers**: AFL, libFuzzer
- **Static analyzers**: ESLint, pylint, golangci-lint

---

## Success Metrics

### **Research Phase**

- **Issue catalog size**: Target 50+ unique issue types
- **Coverage**: 80%+ of real-world AI code failures detected
- **False positive rate**: < 5%
- **False negative rate**: < 10%

### **Implementation Phase**

- **Detection speed**: < 100ms per file
- **Rule maintenance**: Easy to add new rules (< 30 min)
- **Developer satisfaction**: Positive feedback on caught issues

---

## Conclusion

The ideal team combines **security expertise**, **static analysis skills**, **data science**, and **real-world development experience**. They would systematically discover **50-100 distinct failure modes** across 8 major categories, with security vulnerabilities and logic errors being the highest priority.

The research would feed directly into BackBrain's detection rules, making it the most comprehensive tool for securing AI-generated code.
