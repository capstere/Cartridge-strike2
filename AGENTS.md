# Cartridge-Strike development

## Start here — current CS3 follow-up

Read [HANDOVER.md](HANDOVER.md) and [current project status](docs/cartridge-strike-3/PROJECT_STATUS.md) before beginning work. They identify the last verified #82 production release, the canonical game at `https://cs2.capstere.com/play/fps/`, retained owner decisions and open limits. Recheck current remote refs and later release evidence; a documentation commit on main is not proof of a Pi deployment.

Use the current user request to define the assignment. For new implementation, branch from current `main` in an isolated worktree as appropriate. Original CS3-00–CS3-12 and Experience CS3X-00–CS3X-06 are completed. Do not restart their task DAGs or use their old integration branches by default. Their plans, launch prompts and checkpoints are historical unless the current assignment explicitly uses them.

## Requirements and recovery

- Preserve the full game's same-app/same-tab account and private-room navigation on desktop and mobile. Keep Options → Back in the same room connection and Leave → Main behavior.
- Maintain English player-facing UI, Cartridge-blue navigation, saved compatible private characters/levels, accounts, progression and family access. The retained owner decisions are in the current handover.
- Keep feature changes off main until the applicable review and verification gates pass. Follow the user's existing execution and release authorization; do not infer a new deployment from an archived kickoff.
- Use the existing [recovery procedure](docs/cartridge-strike-3/BACKUP_AND_ROLLBACK.md), verify actual active/previous releases and preserve current private state before any production activation. Retain historical CS2 recovery material without treating its old revision as current production.
- The FPS imports shared modules from `furniture-editor/build/` and `furniture-editor/library/`. Keep public entry points focused on the game.
- Read the [documentation index](docs/README.md) for supporting material. Run relevant existing checks and applicable repository gates; distinguish physical-device evidence from emulated or hosted browser checks.

## Agent coordination

- The lead agent coordinates the work and is Jesper’s only point of contact. Spawn the project’s named specialists when their expertise is useful. Use `performance` for measurements, `gameplay` for gameplay changes and behavior checks, and `reviewer` for independent review. Small tasks may need only one specialist or none.
- Give each delegation a goal, scope, edit permissions and file ownership, verification expectations, and a deliverable. A subagent works only on its assignment, reports to the lead agent, and does not start a handover task or spawn further agents.
- Assign one writer for overlapping code. Use separate worktrees for independent implementations that need to proceed in parallel. Coordinate builds and tests so at most one heavy job runs at a time on the Raspberry Pi.
- The lead agent integrates and verifies the results, handles PRs, merges, and deployment within the current assignment, and updates HANDOVER.md with the outcome and next step. Reuse Jesper’s existing authorization without introducing extra approvals just for delegation.

