# Task 3.3: Create Threat Modeler

# ================================

# Copy this prompt to a new chat session in your IDE.

## YOUR ROLE

You are a Ralph Agent implementing Task 3.3: Creating the threat modeler.

## PROJECT CONTEXT

**Goal:** Generate security checklist using Karpathy method based on product profile.
**Location:** /home/v3idt/Documents/backbrain-itration-02
**Your Focus:** src/services/security/threat-modeler.ts

## REQUIRED READING

Before making changes, read these files:

1. `.ralphy/AGENTS.md` - Codebase patterns
2. `.ralphy/progress.txt` - Prior findings (especially Phase 3)
3. `src/services/security/product-profiler.ts` - Product profile input
4. `src/api/providers/` - How to use AI providers
5. `todo/scanner-architecture.md` - Section 3: Threat Modeler

## YOUR TASK

**Create threat-modeler.ts with:**

1. **Karpathy Method Implementation:**

    - Use AI to generate security checklist based on product profile
    - Prompt engineering for comprehensive threat coverage
    - Structured output (categories, priorities, examples)

2. **Core Methods:**

    ```typescript
    export class ThreatModeler {
    	constructor(private apiProvider: ApiProvider) {}

    	async generateChecklist(profile: ProductProfile): Promise<SecurityChecklist>

    	private buildPrompt(profile: ProductProfile): string
    	private parseResponse(response: string): SecurityChecklist
    }
    ```

3. **Prompt Template:**

    ```
    You are a security expert analyzing a codebase.

    Product Profile:
    - Framework: {frameworks}
    - Auth: {authMethods}
    - Database: {databases}
    - Deployment: {deployments}

    Generate a comprehensive security checklist covering:
    1. Authentication & Authorization
    2. Input Validation & Injection
    3. Data Protection & Privacy
    4. API Security
    5. Infrastructure & Deployment
    6. Third-party Dependencies

    For each category, provide:
    - Priority (critical/high/medium/low)
    - Specific checks relevant to this tech stack
    - Example vulnerable patterns
    - Recommended fixes

    Format as JSON.
    ```

4. **Checklist Structure:**

    ```typescript
    interface SecurityChecklist {
    	categories: ChecklistCategory[]
    	totalChecks: number
    	estimatedTime: string
    }

    interface ChecklistCategory {
    	name: string
    	priority: "critical" | "high" | "medium" | "low"
    	checks: SecurityCheck[]
    }

    interface SecurityCheck {
    	id: string
    	description: string
    	examples: string[]
    	fixes: string[]
    	relevance: number // 0-1 based on product profile
    }
    ```

## INTEGRATION WITH KILO CODE AI

Use existing provider infrastructure:

```typescript
import { ApiProvider } from '../../api/providers/types'

// In constructor
constructor(private apiProvider: ApiProvider) {}

// Generate checklist
const response = await this.apiProvider.complete({
  messages: [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: this.buildPrompt(profile) }
  ],
  temperature: 0.3, // Lower for more consistent output
  maxTokens: 4000
})

const checklist = this.parseResponse(response.content)
```

## DELIVERABLES

1. New `src/services/security/threat-modeler.ts`
2. Types in `src/services/security/types.ts`
3. Tests in `src/services/security/__tests__/threat-modeler.spec.ts`
4. Example checklist outputs for common stacks

## TESTING

Test with mock product profiles:

```bash
cd src && pnpm test services/security/__tests__/threat-modeler.spec.ts
```

## WHEN DONE

Append to `.ralphy/progress.txt`:

```
## 2026-01-XX - Task: 3.3 Threat Modeler
**Findings:**
- [list what you implemented]
- [prompt effectiveness notes]

**Learnings for future agents:**
- [any new patterns discovered]
```

---

**BEGIN TASK NOW**
