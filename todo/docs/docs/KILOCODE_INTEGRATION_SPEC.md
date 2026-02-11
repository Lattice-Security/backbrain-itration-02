# Kilo Code x BackBrain Integration Specification

> **Mission**: Port BackBrain's "Proactive Guardian" capabilities into the Kilo Code agentic platform to ensure "Code that just works" at scale.

## 1. Project High-Level Goal

Transition from a standalone VS Code extension (BackBrain) to an integrated security and quality layer within **Kilo Code**. Kilo Code will provide the agentic muscle (terminal, browser, MCP), and BackBrain will provide the **Security & Quality Guardrails**.

## 2. Core Functional Requirements

The following features must be ported from BackBrain:

### A. Agentic Security Scan (Scan Engine v2)

- **Ralph Loop**: Iterative agent coordination for deep analysis.
- **Context Curator**: Smart RAG logic for passing security patterns to agents.
- **Product Profiler**: Auto-detection of tech stacks to customize security rules.

### B. Static Analysis Integration

- **Multi-Scanner Support**: Integration of Semgrep, Gitleaks, and Config Rules.
- **Vibe-Code Detection**: Catching AI-specific hallucinations (slopsquatting, missing imports).

### C. Auto-Fix & Verification

- **One-Click Repair**: AI-generated fixes for detected vulnerabilities.
- **Checklist Validation**: Verification that code meets the dynamic threat model generated during profiling.

## 3. Architectural Mapping (BackBrain -> Kilo)

| BackBrain Component   | Kilo Target Location                 | Implementation Strategy                                              |
| :-------------------- | :----------------------------------- | :------------------------------------------------------------------- |
| `packages/core`       | `packages/core-security`             | Move as a standalone package in Kilo's pnpm workspace.               |
| `packages/extension`  | `src/core/security`                  | Integrate into Kilo's main extension logic (TS).                     |
| `Severity Panel (UI)` | `webview-ui/src/components/security` | Port React components to Kilo's webview UI.                          |
| `Scan Engine v1/v2`   | `src/services/security`              | Register as a core service available to all Modes (Architect/Coder). |

## 4. Integration touchpoints in Kilo Code

Agents should focus on these Kilo files for integration:

1.  **Modes**: Add a "Security" capability or mode to `src/core/modes`.
2.  **Task Life-cycle**: Hook into `src/core/Cline.ts` (or equivalent) to trigger scans _before_ a task is marked complete.
3.  **Webview Messages**: Update `src/shared/WebviewMessage.ts` to include security finding events.

## 5. Migration Reference Docs

Agents should consult these files in the original BackBrain codebase:

- `docs/IMPLEMENTATION_PLANS.md`: For deep design logic (v1-v5).
- `docs/ROADMAP.md`: To understand feature completion status.
- `packages/core/src/services/scan-engine-v2.ts`: The current "North Star" for the scan pipeline.

---

**Last Updated**: 2026-01-29
**Status**: Initial Integration Plan
