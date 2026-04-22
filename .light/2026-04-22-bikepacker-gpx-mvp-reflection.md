# Reflection — Bikepacker GPX MVP Session

**Date:** 2026-04-22
**Session topic:** RPI-driven build of a SvelteKit bikepacking-GPX curation MVP
**Skills used:** `praxis:research`, `praxis:plan-tasks`, `praxis:implement`, `superpowers:simplify`, `superpowers:code-reviewer`
**Tracker:** yaks (`bikepacker-gpx-mvp` epic, 8 phases)
**Outcome:** Shipped (initial commit `a334bd9`, then `reflect:` commits on `main`). 100/100 tests green, 0 TS errors, 8 AC verified including one real `claude` CLI invocation.

## Context

This session took an empty directory through research → plan → implement → simplify → review → commit for a local-first SvelteKit app that curates GPX stops via `claude -p`. This reflection captures the *friction* that surfaced — particularly around YAGNI overshoot on security controls, manual phase-group closure, and absent project-level context — and proposes targeted improvements to skills and project files so the next RPI session on this repo starts smoother.

## Agent Dispatch Manifest

| Agent | Type | Status | Key Finding |
|-------|------|--------|-------------|
| Git Historian | Explore | completed | 1 commit, 52 files, 19 dispatches / 18 passes / 1 resume / 0 blocks; 8 `[NOTE]` deviations clustering around library drift and YAGNI |
| Artifact Scout | Explore | completed | 8 phases all PASS; 2 orchestrator correction cycles; recurring theme: test-driven vs. constraint-driven |
| Context Reader | Explore | completed | No `./CLAUDE.md`, no `./.claude/settings.json`; `.claude/settings.local.json` allowlist is one-entry-narrow |
| Skill Inspector | Explore | completed | 3 operational gaps in praxis: YAGNI-vs-constraint, phase-group auto-close, resume signal |

## What Worked Well

- **Strict agent isolation across TDD gates.** Write-tests / implement / validate as separate agents with isolated context produced 0 VALIDATE-gate failures across 5 TDD phases. No remediation cycles needed.
- **Self-contained task contexts.** Each yak's `context` field carried the full Agent Context (file paths, test spec, gates, constraints). Agents never needed to read the plan file mid-execution.
- **Tests-as-contract over spec-as-contract.** Twice, the spec and the tests diverged (P5 port path, P5 violation shape). Both times the impl agent correctly trusted the tests. The orchestrator didn't have to intervene — the agents worked it out.
- **One-shot real `claude` invocation.** Item 2 of the P7 acceptance gate needed a live CLI call; the UI + contract tests covered everything else with stubs. One ~45s invocation proved the full spawn → stdout → parse → snap → render pipeline end-to-end without billing CI.
- **Simplify + code-review as a post-implement pair.** Simplify produced 20+ findings; code-review flagged 4 real concerns the three simplify agents missed (empty-track landmine, fenced-block parse fallback, newline-in-preferences injection, unhandled `request.json()` error). Running them sequentially (not parallel) meant the review saw the cleaned state.

## Friction Points

### 1. YAGNI overshoot on architectural constraints *(2 occurrences)*

- **P5/02:** `sanitizePreferences()` (strip control chars, 2000-char clamp) was removed as YAGNI because no test asserted it. It was a security control specified in the task's architectural constraints — an explicit prompt-injection defense. Required orchestrator send-back.
- **P6/02:** try/catch around `request.json()` was removed as YAGNI; acceptable in that case, but the pattern (strip anything no test checks) is the same.
- The agent-impl YAGNI pass asks "is this demanded by a failing test?" but not "does this implement an architectural constraint?"

### 2. Phase-group parent nodes don't auto-close

- `yx done` on all leaves left `P3-Coros-Validators`, `P4-Claude-Parser`, `P5-Curate-Feature`, `P6-Curate-Route` in `wip`. `yx done` on the epic refused with "has incomplete children."
- Required manual `yx done` on each phase group at the very end.

### 3. Resume signal is not explicitly detected

- An earlier P3/01 dispatch had `[DISPATCHED]` with no following terminal event. Detecting "this task was dispatched but never closed" required reading the log by hand.
- The skill's Session Recovery section says "no special recovery logic needed" for YAKS — but in practice, a re-dispatch decision was needed with disk-state verification.

### 4. No project-level `CLAUDE.md`

- Hexagonal layout, test seam pattern, subprocess decision, gate commands — none of it documented outside the plan and session artifacts. *(Addressed: CLAUDE.md added in commit 281798f.)*

### 5. `.claude/settings.local.json` is one-entry-narrow

- Allowlist contained only `Bash(plannotator annotate *)`. Every `git status`, `npm run test`, `ls`, `grep` triggered a permission prompt. *(Addressed locally; file is in global `~/.config/git/ignore` so not version-controlled, but the edit persists on this machine.)*

### Not friction (but noted for signal)

- **Library drift** (Tailwind v3 vs v4, fast-check `stringOf` removal) — external pace-of-change. Not addressable via skills.
- **TS inference loss** (P2/02) — one-off.
- **Repeated `TaskCreate` reminders while using yaks** — harness-level, not skill-level.

## Improvement Proposals — Status

| # | Proposal | Type | Priority | Status |
|---|----------|------|----------|--------|
| 1 | agent-impl YAGNI gate for architectural constraints | skill-update | P1 | **Applied** to plugin cache 1.16.0 (no commit — not a git repo; upstream PR advised for durability) |
| 2 | Create `./CLAUDE.md` documenting project conventions | claude-md | P1 | **Applied** (commit `281798f`) |
| 3 | `implement` skill auto-close phase-group parents | skill-update | P2 | **Applied** to plugin cache 1.16.0 (see note on Proposal 1) |
| 4 | `implement` skill resume-signal detection | skill-update | P2 | **Applied** to plugin cache 1.16.0 (see note on Proposal 1) |
| 5 | Expand `.claude/settings.local.json` allowlist | settings | P3 | **Applied locally** (no commit — file is globally gitignored) |

### Proposal 1 — agent-impl YAGNI gate for architectural constraints

- **Type:** `skill-update`
- **Priority:** P1
- **Target file:** `~/.claude/plugins/cache/lightfactory/praxis/1.16.0/agents/agent-impl.md` (YAGNI Simplification Pass section)
- **Current state:** The YAGNI pass asks "Is there a failing test that requires this line?" If no, consider removal.
- **Proposed change:** Add a second gate before removal: *"Does this code implement an architectural constraint from the task's Agent Context (security control, documented invariant, mandated boundary)? If yes, keep it even if no test fails when it's removed."* Include the `sanitizePreferences` case as a worked example.
- **Rationale:** The single highest-consequence friction in the session. An agent removed a prompt-injection defense specified in constraints because no test drove it — could have shipped a real vulnerability.

### Proposal 2 — Create `./CLAUDE.md`  *(APPLIED)*

- **Type:** `claude-md`
- **Priority:** P1
- **Target file:** `/Users/ericolson/dev/research/bikepacker/CLAUDE.md`
- **Applied in commit:** `281798f`
- **Content covers:** hexagonal layers + dependency rule, `__setRunnerForTests` test seam, `claude -p` vs. SDK decision, two-variant GPX build, `sanitizePreferences` as documented security control, Coros ceilings, gate commands, yaks usage, testing conventions incl. intentional test-haversine duplication, prerequisites, known follow-ups.

### Proposal 3 — Implement skill auto-closes phase-group parents

- **Type:** `skill-update`
- **Priority:** P2
- **Target file:** `~/.claude/plugins/cache/lightfactory/praxis/1.16.0/skills/implement/SKILL.md` (Orchestration Loop section, step f)
- **Proposed change:** After marking a task done, if its parent phase group has all children done, mark the parent done as well. Applies to YAKS and BEADS (NATIVE doesn't have hierarchical parents).
- **Rationale:** Every completed phase required a manual `yx done` on the parent. Easy fix, removes 4 manual commands per epic.

### Proposal 4 — Implement skill resume-signal detection

- **Type:** `skill-update`
- **Priority:** P2
- **Target file:** `~/.claude/plugins/cache/lightfactory/praxis/1.16.0/skills/implement/SKILL.md` (Session Recovery section)
- **Proposed change:** Before the orchestration loop, scan the execution log for `[DISPATCHED]` entries not followed by `[GATE PASS]`/`[GATE FAIL]`/`[CLOSED]`/`[REMEDIATION]`. For each orphan, check disk state; if no artifacts exist, append `[RESUME]` and re-dispatch. If artifacts exist, escalate.
- **Rationale:** The session experienced exactly this (P3/01 first dispatch). Resolved manually by reading the log. Codifying makes resumes deterministic.

### Proposal 5 — Expand local settings allowlist  *(APPLIED LOCALLY)*

- **Type:** `settings`
- **Priority:** P3
- **Target file:** `/Users/ericolson/dev/research/bikepacker/.claude/settings.local.json`
- **Applied:** Added read-only bash patterns for `git status/diff/log/show/ls-files`, `npm run test/check/build/dev`, `yx list/context/done`, `ls`, `find`, `grep`, `rg`.
- **Note:** File is in `~/.config/git/ignore` (Claude Code convention for personal config). Persists locally, not version-controlled.

## Out of Scope

- **Library version pinning** (Tailwind, fast-check) — external pace-of-change; brittle to automate.
- **TS inference tightening templates** — one-off issues.
- **Spec-vs-test divergence reconciliation** — resolved correctly by agents; more rules would over-engineer.
- **Sanitization negative test** — project-level follow-up already captured in the session artifact.

## Commits

- `281798f` — `reflect: add project CLAUDE.md with hexagonal architecture and conventions`
- `422dfb5` — `reflect: add session reflection for bikepacker-gpx-mvp`
- `(next)`   — `reflect: update status table after plugin-cache proposals applied`

## Plugin-Cache Changes (not under version control here)

Applied directly to `~/.claude/plugins/cache/lightfactory/praxis/1.16.0/`:

- `agents/agent-impl.md` — YAGNI pass now has two gates (tests AND architectural constraints). Includes `sanitizePreferences` as a worked example.
- `skills/implement/SKILL.md` — Orchestration Loop step (f) now auto-closes parent phase groups when all children are done.
- `skills/implement/SKILL.md` — Session Recovery now defines orphaned-`[DISPATCHED]` detection and the re-dispatch-vs-escalate decision.

**Durability caveat:** these are local edits to a plugin cache. A plugin upgrade (e.g., to 1.17.0) will revert them. For durability, file upstream PRs against the praxis plugin repo.
