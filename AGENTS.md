# Exhale Agent Instructions

This file is for Codex and other coding agents. Claude Code reads `CLAUDE.md` directly.

1. Read `CLAUDE.md`. Despite the name, it is the canonical project guide for every agent: mission, mechanics, invariants, storage keys, design rules, and agent tooling.
2. Read `docs/HANDOFF.md` for the current state and next steps.
3. Run `git status -sb` and `git log --oneline -10` before assuming the code matches the handoff. The owner works from two machines and with more than one agent.

Project skills live in `.agents/skills/`. Run `exhale-ship` only when app changes are ready to ship, not for docs-only work.

Never push, deploy, or change production data or settings without the owner's explicit approval. Pushing `master` deploys production.
