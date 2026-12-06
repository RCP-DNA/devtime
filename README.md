# DevTime MCP (`@rcp-dna/devtime`)

> **Status: v0.1 public snapshot (alpha).** Package version 0.2.0. APIs may change.

DevTime is a small local **Model Context Protocol (MCP) server** that gives AI coding agents
(Cursor, Claude Code, Codex, Grok-based agents, …) a reliable sense of **time and work history**:

- the real current date/time in any IANA timezone (agents are notoriously bad at this),
- measured task durations vs. the agent's own prediction,
- an append-only project **timeline** (`docs/project/timeline.md`),
- a verifier that checks the agent actually printed the timestamp it fetched.

It is the data layer of a larger idea: an **"history OS" for AI-assisted development**, where every
agent session leaves a timestamped, comparable trace that can later be summarized and visualized
(see the companion project **all-projects-dashboard**).

## Why

When you run several AI agents across many repositories, you quickly lose track of *what was done,
when, and how long it really took*. LLMs hallucinate dates, under/over-estimate effort, and forget
earlier sessions. DevTime gives them a tiny, deterministic toolset to ground those facts locally,
without any cloud service.

## MCP tools

| Tool | What it does |
| --- | --- |
| `get_datetime` | Current date/time. Default timezone `Asia/Tokyo`; `timezone` accepts any IANA name. `format`: `iso` (default, with offset), `timestamp`, `locale`, `unix` |
| `get_now` | Current time as ISO 8601 in JST. No arguments |
| `verify_timestamp_display` | Checks that the first `[YYYY-MM-DD HH:MM:SS]` line in the first 10 lines of a response matches the last time fetched by this server process |
| `task_start` | Records predicted seconds + start time in memory, returns a task ID |
| `task_finish` | Returns actual seconds and prediction error; appends to `.cursor/devtime-task-log.jsonl` in the workspace |
| `timeline_append` | Appends a timestamped line to `docs/project/timeline.md` in the workspace |

Workspace root resolution: tool argument `workspace_root` → env `DEVTIME_WORKSPACE_ROOT` → server cwd.

## Architecture

```
AI agent (MCP client)
   │ stdio
   ▼
DevTime server (src/index.ts)
   ├─ timezone.ts  – IANA timezone resolution & offset-correct formatting (DST, +05:30, +05:45 …)
   ├─ task.ts      – task start/finish, JSONL task log (1-year retention, atomic rename)
   └─ state.ts     – per-process state (last fetched time, running task)
        │
        ▼
<workspace>/.cursor/devtime-task-log.jsonl   <workspace>/docs/project/timeline.md
        │
        ▼
scripts/generate-session-summary.sh  → session summary for the next agent session
```

More detail (Japanese): `docs/architecture.md`, `docs/design/`.

## Quick start

Requires Node.js 18+.

```bash
npm ci
npm run build
npm test            # 18 tests (stdio MCP round-trip, task log, timezones)
node bin/devtime.js # starts the stdio MCP server
```

MCP client config example:

```json
{
  "mcpServers": {
    "devtime": {
      "command": "node",
      "args": ["/absolute/path/to/devtime/bin/devtime.js"],
      "env": { "DEVTIME_WORKSPACE_ROOT": "/absolute/path/to/your-project" }
    }
  }
}
```

## Limitations

- One running task per server process; a new `task_start` replaces the previous one. State is lost on restart.
- Concurrent writers to the same task log are not coordinated. Not an audit log.
- `verify_timestamp_display` is a strict check, not an enforcement mechanism.
- Default timezone is JST (changed from UTC in 0.2.0). Pass `timezone: "UTC"` if needed.

## Roadmap

- Reverse lookup: from a timeline entry back to the agent chat thread that produced it
- Session summaries shown automatically when a workspace opens
- Feeding the dashboard (all-projects-dashboard) with cross-project history

## License

MIT — see `LICENSE`. Built by RCP-DNA / Quadmoon. Support is best effort.
