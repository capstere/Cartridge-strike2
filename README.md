# Cartridge-Strike 3

**[Play Cartridge-Strike 3](https://cs2.capstere.com/play/fps/)** · [JESPERS-ROOM](https://cs2.capstere.com/room/JESPERS-ROOM) · [Transfer saves from the old Pages app](https://capstere.github.io/Cartridge-strike2/fps/)

This repository contains the standalone Cartridge-Strike FPS, its shared Solo/multiplayer simulation and the server used by the private family room. It is separate from the original `capstere/cartridge-strike` editor project.

## Continue development

Start with [HANDOVER.md](HANDOVER.md), then [AGENTS.md](AGENTS.md) and [project status](docs/cartridge-strike-3/PROJECT_STATUS.md). The handover records the latest verified game release, owner decisions, open issues and how to begin a focused follow-up from current `main`. The original CS3 and Experience programs are completed history.

[PR #82](https://github.com/capstere/Cartridge-strike2/pull/82#issuecomment-7324015446) published the unified app on 1 December 2026. Its game release is `6d2684f`, build `0cd7940a`; later documentation commits can advance the repository without activating a new Pi release. Use the linked production receipt and actual running revision when checking deployment status.

## Play

- Open the game at `https://cs2.capstere.com/play/fps/`.
- Choose **Play → Solo**, **Family play**, or **Play → With friends**.
- **Guest · Sign in** opens sign-in, registration and account recovery inside the game.
- Account and private-room navigation stay in the same app/window. **Options → Back** preserves the lobby; **Leave room** returns to Main.
- On mobile, use landscape orientation. Touch settings are available in **Options**.
- An older Pages installation keeps its own local storage. Export its saves and import them in the new game under **Options → Game**. See the [app and migration guide](docs/cartridge-strike-3/unified-app/README.md).

## Structure

- `fps/` — game document, menus, HUD and responsive layout.
- `src/fps/` — simulation, rendering, bots, weapons and shared game systems.
- `server/` — authoritative multiplayer, accounts and private rooms.
- `levels/`, `assets/fps/`, `audio/`, `vendor/` — maps, models, sound and dependencies.
- `furniture-editor/build/` and `furniture-editor/library/` — shared level/model modules imported by the FPS; this repository does not expose the original editors.
- `deploy/`, `tools/` — deployment, distribution and verification tooling.
- `docs/` — [current documentation and historical evidence](docs/README.md).
- `credits.html`, `licenses/` — attribution and licenses.

Compatible locally saved characters and levels remain supported. Do not discard their source data during a migration.

## Verification and development

Use the current commands and prerequisites in [.github/workflows/fps-regression.yml](.github/workflows/fps-regression.yml) and [.github/workflows/release-distribution.yml](.github/workflows/release-distribution.yml). Server dependencies are in `server/package.json`; there is no root npm package.

Serve development files over HTTP(S), not `file://`. The published full app is on the Pi at `/play/fps/`; the old Pages entry provides save migration. See [HANDOVER.md](HANDOVER.md) for the distinction between repository state, deployment evidence and remaining physical-device checks.
