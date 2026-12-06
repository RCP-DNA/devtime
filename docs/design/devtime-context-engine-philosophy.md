# DevTime Context Engine — Philosophy & Requirements Draft

**Date**: 2026-09-13  
**Version**: 0.1 (draft)  
**Author**: Grok + KuRunNow (discussion)  
**Status**: Philosophy captured; to be refined after remote sync and desk verification  

---

## 1. Core Philosophy (to be placed at the top of requirements)

> Time is not the measure. Value is.
>
> We do not measure presence, lines of code, or hours sat at a desk.  
> We measure what was designed, what algorithm was chosen, what function was brought into the world — and when.
>
> This record is not for surveillance. It is for the person who created value to be able to say, with evidence: "I did this."
>
> In an age of remote work, flex time, annual salary, parental leave — the old proof of existence (being at the desk) is primitive.  
> The new proof is the timeline of decisions and artifacts.

This philosophy is the design criterion for every feature. If a feature does not help a creator claim their value, it does not belong.

---

## 2. The Problem We Solve

- Multiple projects (3–5+) in parallel.
- After 3+ days away, the engineer cannot recall "where I left off, what I decided, why."
- Sticky notes, ByteRover, Context7, and even long-context agents still leave the *cross-project, cross-time snapshot* fragmented or invisible.
- When resuming, the cost is paid again: re-reading, re-deciding, risk of duplication or omission.

**Goal**: On resume, in seconds, the previous final state — decisions, open questions, next actions — is restored to mind (text + voice).

---

## 3. Who It Serves & What It Replaces

| Current (primitive) | DevTime (target) |
|---|---|
| Desk presence = existence proof | Timeline of value created = existence proof |
| Daily/weekly reports (truth unknown) | Structured, timestamped record of decisions & artifacts |
| Sticky notes / fine-grained memos that rot | Project-and-time-linked context that stays coherent |
| ByteRover / Context7 (single-purpose, context lost across tools) | Unified engine: dev logs + (later) browser + (later, with permission) mail |

---

## 4. Product Shape (System of Systems)

**Working name**: DevTime Context Engine (final name TBD)

**Components**:
- DevTime core: session logs, `task_start` / `task_finish` / `timeline_append`, timeline.md
- Session Summary System: automatic summarization of sessions
- Timeline: cross-project, time-ordered view
- (Phase 2+) Cursor / Claude Code / Codex local log ingestion
- (Later) Browser history linkage (organic, not bolted-on)
- (Later, with explicit permission) Mail send/receive history embedded in the same timeline

**Output modes**:
- Text summary (bullets) — necessary but not sufficient
- Mind-map / Mapify-style structure — for visual grasp
- Voice + text dual channel on resume — ear + eye, highest retention

---

## 5. Boundary & Packaging (the "mask" model)

**Principle**: No duplicated code. One source of truth.

- **DevTime (devtime)** is the sole positive source for:
  - Recording engine (timestamps, timeline, summaries)
  - Default rules, hooks, scripts (AGENTS.md / CLAUDE.md / .cursor snippets)
  - Default call patterns for agents
- **my-first-repo** is the *overlay* (the "mask"): it does **not** copy DevTime code. It only adds company-specific rules, distribution logic, and packaging on top.
- Distribution: each project pins `@rcp-dna/devtime@x.y.z`. When DevTime releases, my-first-repo's updater bumps the pin; downstream projects update via overlay script.
- devtime must remain **standalone-publishable** to the public. It must never require my-first-repo to function.

**Current debt (found 2026-09-13)**:
- AGENTS.md / CLAUDE.md exist in both repos with diverging versions (my-first-repo v8 vs devtime v5) and diverging instructions ("read all rules" vs "read only relevant").
- This duplication is exactly the failure mode the boundary is meant to prevent. It must be cleaned: DevTime holds the canonical rules; my-first-repo references or overlays only.

---

## 6. Privacy & Local Processing (for mail / sensitive data)

- Browser and especially mail carry the highest privacy walls.
- Approach: **explicit user permission** (same model as Gmail+Gemini). Opt-in; those who decline simply do not use that module.
- Processing: run a **local / quantized small model** (e.g. 4-bit Llama 3 8B, ~4 GB) on-demand for summarization and metadata extraction. Only summaries/metadata enter the timeline; raw bodies stay local.
- On-demand launch has startup latency (seconds–tens of seconds). Acceptable for infrequent mail processing; not for every keystroke.

---

## 7. Path to Value (personal → team → enterprise)

1. **Personal proof**: Use DevTime on own projects. Measure resume speed and decision quality. Numbers become the sales artifact.
2. **Team aggregation**: Day/week reports auto-generated from the timeline, linked to schedule. Management gets the data it actually wants; creators get credit.
3. **Enterprise / groupware layer**: Only after personal + team evidence exists. Security review and competition with Teams/Notion are the real walls — not technology.

Do **not** start with enterprise. Start with personal, prove, then expand.

---

## 8. Open Questions / Next Steps

- [ ] Desk verification: confirm exact current state of rules/hooks in both repos after the 2.x→3.x divergence.
- [ ] Decide canonical home for default agent rules (DevTime) vs overlay (my-first-repo).
- [ ] Prototype the dual-channel resume view (text + voice).
- [ ] Define the minimal standalone rule/hook/script bundle for public devtime.
- [ ] Decide whether browser linkage is Phase 2 or later; mail is explicitly later.
- [ ] Write the one-line value statement for the top of the public README.

---

*This document captures the 2026-09-13 late-night discussion. It is a living draft. Refine after the desk check.*