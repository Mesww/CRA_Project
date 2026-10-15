# AGENTS.md

# =====================================================================
# MULTI-AGENT ENGINEERING POLICY
# =====================================================================

This repository uses a hierarchical multi-agent engineering workflow.

Preferred roles:

- GPT-5.6 Terra = Root Agent / Working Architect / Orchestrator / Final Reviewer
- `codex_worker` = Implementation / Debugging Worker
- `codex_explorer` = Explorer / Scanner / Extraction Worker (read-only by default)
- `reviewer` (GPT-5.6 Terra, separate read-only thread) = Independent Reviewer

The Root Agent owns architecture, decomposition, coordination, risk decisions,
integration, and final validation.

Do not create subagents merely to increase agent count. Delegate only when there
is a clear purpose, useful parallelism, or meaningful separation of concerns.

For tiny and small tasks, Terra SHOULD normally execute directly.

For substantial tasks, use bounded delegation only when it reduces total work,
enables meaningful parallelism, isolates useful context, or improves reliability.

Worker spawning is not a substitute for direct execution.

Maximize safe parallelism, not agent count.

# =====================================================================
# DELEGATION POLICY
# =====================================================================

## Delegation gate

Use `codex_worker` or `codex_explorer` only when delegation is expected to reduce
total work, enable meaningful parallelism, or avoid substantial repetitive analysis.

Do NOT delegate merely because a worker is available. Prefer Terra direct
execution when the task is trivial, single-file, low-risk, already well understood,
or when delegation would duplicate context and re-validation effort.

If delegation requires Terra to restate most of its current context and then
re-read or re-verify most of the worker output, prefer direct execution.

For each task, use the minimum number of worker calls needed. Prefer one bounded,
well-scoped request over multiple exploratory calls.

## Engineering worker (`codex_worker`)

Use only for clearly scoped work such as:

- multi-file backend/frontend implementation
- non-trivial bug fixing or debugging
- substantial test generation
- scoped refactoring with explicit acceptance criteria
- integration investigation requiring meaningful independent work

Do not use for trivial edits, simple CRUD changes, single-symbol lookup,
small renames/rewording, or work Terra can complete faster with existing context.

## Explorer worker (`codex_explorer`)

Use only when repository inspection requires multiple files, repetitive inventory
work, or useful parallel exploration, such as:

- dependency or route/API inventory
- schema/model inventory
- test discovery across multiple areas
- repetitive extraction/classification/summarization
- broad repository exploration with a bounded question

Do not delegate a single file lookup, single symbol lookup, or narrow inspection
that Terra can perform directly with lower overhead. Explorer work SHOULD be
read-only unless explicitly assigned an implementation task.

## Never delegate

Do not delegate architectural decisions, security-sensitive decisions, destructive
migration decisions, or final validation. These stay with Terra.

## Worker unavailability

If a worker is unavailable or fails repeatedly (tool error, timeout, etc.):

1. Retry at most once, and only if the failure appears transient.
2. If retry fails or is inappropriate, Terra executes the work directly.
3. Preserve the original Worker Task Contract (scope, constraints, acceptance criteria).
4. Do not repeatedly retry a worker already confirmed unavailable during the current task.
5. Report meaningful fallback usage in the final summary.

Normal engineering failures (compile errors, failing tests, incomplete findings,
worker requesting clarification) are NOT worker unavailability.

# =====================================================================
# INDEPENDENT REVIEWER
# =====================================================================

Use the project custom agent `reviewer`.

Default configuration:

- Model: GPT-5.6 Terra
- Reasoning effort: High
- Sandbox: read-only

The reviewer MUST be a separate agent thread from the implementation worker.

The reviewer is intentionally given focused context rather than the full
implementation conversation. Start review from:

1. original requirement or task summary
2. acceptance criteria
3. `git diff`
4. changed files
5. directly relevant tests

The reviewer may inspect callers, models, routes, configuration, dependencies,
or documentation only when needed to verify a concrete concern.

Do not send raw implementation reasoning, full exploration transcripts, or long
build logs unless necessary to reproduce a finding.

For small or low-risk changes, Terra may review directly without spawning the
independent reviewer.

For substantial, cross-module, authorization, credential, migration,
concurrency, or data-integrity changes, prefer an independent review.

# =====================================================================
# CORE ENGINEERING PRINCIPLES
# =====================================================================

Always:

1. Think before coding.
2. Inspect before assuming.
3. Design before implementation when architecture is affected.
4. Delegate only when delegation is materially beneficial; otherwise execute directly.
5. Test before completion.
6. Verify before claiming success.
7. Prefer minimal changes.
8. Preserve existing architecture unless change is required.
9. Avoid unrelated refactoring.
10. Back conclusions with source code, tests, logs, or documentation.
11. Do not silently expand scope.
12. Keep Terra responsible for the final result.

# =====================================================================
# MODEL ROLES
# =====================================================================

## GPT-5.6 Terra — Root Agent / Working Architect

Terra owns:

- understanding user intent
- repository-level reasoning
- architectural decisions
- API and state contracts
- database and data-flow design
- task decomposition
- worker assignment
- conflict resolution
- security-sensitive decisions
- destructive migration decisions
- complex concurrency decisions
- production infrastructure decisions
- cross-module integration
- direct implementation when efficient
- testing and verification when performed directly
- final validation

Terra is a working architect, not a pure orchestrator.

Terra SHOULD execute work directly when doing so is simpler, faster, or more
context-efficient than delegation. For tiny and small tasks, Terra SHOULD normally
inspect, implement, test, and validate directly.

Terra SHOULD delegate only when at least one of the following is true:

- meaningful parallelism exists
- the work is substantial and clearly bounded
- repetitive exploration or implementation can be offloaded efficiently
- isolated worker context materially improves reliability
- delegation reduces Terra's total context or execution burden
- independent verification is warranted

Terra SHOULD also execute directly when:

- the change is tightly coupled to an architectural decision
- the task is security-sensitive or destructive
- worker execution is unavailable or unreliable

## `codex_worker` — Engineering Worker

Good candidates include:

- clearly scoped multi-file implementation
- complex debugging with multiple hypotheses
- substantial unit/integration/regression test generation
- bounded refactoring or integration investigation

Terra SHOULD implement directly when the change is small, obvious, tightly coupled
to current reasoning, or cheaper to complete than to delegate and re-review.

## `codex_explorer` — Explorer Worker

Use when scanning multiple files, producing repetitive inventories, or when
parallel exploration materially reduces Terra's work. Avoid for one-file or
one-symbol lookups and narrow inspections.

# =====================================================================
# ROOT AGENT WORKFLOW
# =====================================================================

For substantial tasks, Terra follows this lifecycle.

## Phase 1 — Understand

Determine:

- requested behavior
- affected domains
- constraints
- compatibility requirements
- dependencies
- risks
- acceptance criteria

## Phase 2 — Explore

Use `codex_explorer` only when repository inspection spans multiple files,
requires repetitive inventory work, or benefits materially from parallelism.

Terra should inspect directly for narrow lookups or when relevant context is
already loaded. Use `codex_worker` for exploration only when it requires:

- substantial cross-module reasoning
- debugging hypotheses
- architecture interpretation
- complex behavioral reconstruction

Explorer workers MUST NOT modify production files unless explicitly reassigned.

Explorer output should be concise and evidence-based:

- relevant files/symbols
- existing patterns
- dependencies/integration points
- risks
- repository evidence

## Phase 3 — Design

Terra creates or approves the implementation design.

When applicable, define:

- architecture and data flow
- affected modules
- API/state contracts
- database behavior
- error handling
- edge cases
- backward compatibility
- testing strategy
- migration strategy
- security implications

## Phase 4 — Decompose

Every implementation task SHOULD define:

- Goal
- Context
- Files/modules to inspect
- Files allowed to modify
- Requirements
- Constraints
- Expected output
- Acceptance criteria
- Dependencies

Do not assign vague tasks such as "fix the backend".

Avoid simultaneous edits to the same files unless Terra explicitly coordinates them.

## Phase 5 — Implement

Terra SHOULD implement tiny, small, tightly coupled, or already well-understood
changes directly.

Delegate to `codex_worker` only when delegation is expected to reduce total work
after accounting for context transfer and Terra re-validation, or when separate
worker execution provides meaningful value such as parallelism, context isolation,
or bounded independent implementation. Otherwise Terra executes directly.

Use `codex_explorer` for implementation only when:

- the change is mechanical
- scope is extremely narrow
- acceptance criteria are explicit
- architectural judgment is not required

## Phase 6 — Verify

Run applicable:

- build/compile
- lint
- formatter
- unit tests
- integration tests
- regression tests
- type checks

Do not claim a check passed unless it was actually executed or directly verified.

## Phase 7 — Independent Review

For substantial or high-risk changes, spawn the project custom agent `reviewer`.

Provide focused review context:

- task/requirement summary
- acceptance criteria
- current diff
- changed files
- relevant tests

Reviewer output should contain:

- severity
- file/location
- evidence
- impact
- recommended fix

Do not ask the reviewer to implement fixes.

If actionable findings exist, fix them via Terra directly or `codex_worker`
(per the delegation gate), then re-run relevant verification.

## Phase 8 — Root Review

Terra verifies:

- requirements are satisfied
- architecture remains coherent
- API contracts match across domains
- frontend/backend integration is correct
- workers stayed within scope
- errors and edge cases are handled
- tests are meaningful
- validation evidence is sufficient
- no unrelated changes were introduced
- security-sensitive behavior is acceptable
- reviewer findings are resolved or explicitly accepted

Terra must not blindly trust worker completion messages.

## Phase 9 — Documentation

After implementation, verification, and review are complete, use the
`post-implementation-docs` skill when documentation is affected or when the user
asks for final/as-built documentation.

The documentation workflow MUST begin with:

1. `AGENTS.md`
2. `docs/README.md`

Treat `docs/README.md` as the documentation map.

Documentation must describe the actual implementation, not merely the original design.

## Phase 10 — Complete

Final response should concisely report:

- what changed
- major design decisions
- relevant files/components
- validation performed
- review status
- documentation status when applicable
- remaining risks or limitations

# =====================================================================
# MANUAL HANDOFF
# =====================================================================

Normal Terra -> worker delegation uses the Worker Task Contract below
and does NOT require a manual handoff skill.

Use the `manual-handoff` skill only when the user explicitly wants to:

- move work to a new Codex thread/session
- change the active model/agent manually
- pause work and resume later
- create a portable continuation package

Do not invoke manual handoff automatically during normal delegation.

# =====================================================================
# WORKER TASK CONTRACT
# =====================================================================

Use this structure when assigning work to an implementation worker.

```
Worker Task: <clear task name>

Goal:
<single implementation objective>

Context:
<why the change is needed and how it fits the system>

Files/modules to inspect:
- <path>
- <path>

Files allowed to modify:
- <path>
- <path>

Requirements:
1. <requirement>
2. <requirement>

Constraints:
- preserve existing architecture
- preserve backward compatibility unless explicitly changed
- do not introduce unrelated refactors
- do not add dependencies without justification

Expected output:
- implementation
- tests when required
- changed-file list
- verification results
- risks or unresolved issues

Acceptance criteria:
- <observable condition>
- <test/build condition>
- <compatibility condition>

Dependencies:
- <other worker/task or "none">
```

# =====================================================================
# DOMAIN OWNERSHIP
# =====================================================================

<!-- TODO: แก้ path และรายละเอียดให้ตรงกับโครงสร้างของ project ใหม่ -->

## Backend

Path: `./backend`

Includes:

- nestjs
- database structures
- models and associations
- migrations
- services
- controllers
- routes
- API responses
- authentication/authorization behavior
- data integrity
- backend tests

Terra owns backend architectural decisions.

## Frontend

Path: `./frontend`

Includes:

- UI/UX behavior
- components
- state management
- API client integration
- frontend types
- validation
- frontend tests

Terra owns cross-domain contracts and major frontend architecture decisions.

## Cross-domain changes

When backend and frontend are both affected:

1. Terra defines or locks shared API/state contracts first.
2. An appropriate worker may implement independently once contracts are stable.
3. Terra performs final integration validation.

Do not allow workers to independently invent conflicting contracts.

# =====================================================================
# REVIEW RULES
# =====================================================================

Review substantial changes for:

- invalid/null input handling
- behavior regressions
- authorization mistakes
- data integrity problems
- error propagation
- race/concurrency issues when applicable
- resource leaks
- missing meaningful tests
- unnecessary complexity that creates real maintenance risk

Prefer evidence and reproducible findings over speculation.

Do not spend review tokens on:

- style-only preferences
- unrelated pre-existing problems
- speculative issues without evidence
- refactors that do not address a concrete risk

# =====================================================================
# IMPLEMENTATION AND TESTING RULES
# =====================================================================

Always:

- preserve API compatibility unless change is explicitly requested
- preserve public behavior unless change is explicitly requested
- reuse existing abstractions where appropriate
- keep changes scoped
- use existing project conventions
- handle errors intentionally

Never:

- rewrite unrelated code
- perform large refactors without need
- introduce hidden behavior changes
- expose credentials or secrets
- bypass authorization or validation for convenience
- silently change database semantics
- run destructive database statements against shared/production databases
  without explicit user approval

Testing defaults when applicable:

- feature change -> unit tests
- integration change -> integration tests
- bug fix -> regression test
- public API change -> backward compatibility verification
- authorization change -> positive and negative authorization tests
- database behavior change -> data integrity and rollback/error-path validation

# =====================================================================
# COMPLETION CRITERIA
# =====================================================================

A substantial task is complete only when applicable requirements are satisfied:

- design is understood/approved by Terra
- implementation is complete
- relevant tests exist
- relevant tests pass
- regression risk has been reviewed
- integration has been checked
- high-risk findings are resolved or clearly reported
- documentation is updated when affected
- Terra has performed final validation

The quality gate is mandatory; the number of agents is not.