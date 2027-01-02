@AGENTS.md

# Claude Code only

- Keep auto-memory for Claude-specific or private context. Leave older project notes as historical references. Follow the shared files when they disagree.
- Give subagents the relevant shared files and the browser mute rule. They may start without project instructions.
- Claude in Chrome and attached DevTools can use the owner's browser. Restore the original mute setting after testing as described in `docs/memory/lessons.md`.
- Keep Claude-specific skills, agents and commands in `.claude/`. Explain any special workflow here.
