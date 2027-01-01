@AGENTS.md

# Claude Code only

Everything shared is in `AGENTS.md` and `docs/memory/`. Add something here only if it makes no sense to another agent.

- **Memory:** save project knowledge, owner feedback and decisions in `docs/memory/`, not in auto-memory, so Codex sees them too. Auto-memory is only for what is private or about Claude itself. Where an older auto-memory note disagrees with `docs/memory/`, the shared file wins.
- **Subagents** may not have read the shared memory: tell them which file to read, and to mute the game if they open it in a browser.
- **Browser tests** in Claude in Chrome or an open DevTools browser use the owner's own browser, so mute with the storage key and put the old value back, as `lessons.md` describes.
- The project has no custom agents, skills or commands. If you add any, they go in `.claude/`; list here only what needs explaining.
