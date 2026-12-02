# Cartridge-Strike 3 — Experience upgrade archive

**Completed release history.** All seven Experience packages shipped in #79; later menu/account work culminated in published [PR #82](https://github.com/capstere/Cartridge-strike2/pull/82#issuecomment-7324015446). Start a new session with [HANDOVER.md](../../../HANDOVER.md), [current project status](../PROJECT_STATUS.md) and the [unified app guide](../unified-app/README.md).

The branch instructions and kickoff below describe the completed November 30 assignment. They are retained as history and must not restart that program. Later owner feedback and #82 supersede the old allowance for separate account/private-room documents. Earlier owner decisions remain in [PLAN.md](PLAN.md), with the historical implementation record in [STATUS.md](STATUS.md).

## Original assignment — 30 November 2026

This was the next assignment after the original CS3 release. Jesper reviewed the first impression and gameplay response, answered the design questionnaire, and requested a concrete continuation plan. Questions 1–22 are resolved to the first/recommended answer, including Yes for the Yes/No questions. His refinements to character replacement and device priorities are recorded in [PLAN.md](PLAN.md).

## Start here

1. Work on `develop/cs3-experience-upgrade`, based on reviewed main `090fd3d0757649831c4659b694bd9772452fd9d3`, in a separate Pi development checkout/worktree.
2. Read [PLAN.md](PLAN.md), [ACCEPTANCE.md](ACCEPTANCE.md), [OWNER_FEEDBACK.md](OWNER_FEEDBACK.md), and [STATUS.md](STATUS.md).
3. Use the original [production receipt](../evidence/release/production/README.md), [architecture](../ARCHITECTURE.md), [content pipeline](../CONTENT_PIPELINE.md), and [recovery guide](../BACKUP_AND_ROLLBACK.md) as technical references.
4. Recheck current repository and production identities. Continue from the first unfinished CS3X package in STATUS. The original CS3-00–CS3-12 packages are historical, completed work; do not restart that program or infer that its verification settles these new experience requirements.
5. When Jesper sends the kickoff below, implement the assignment through its review and release gates. Do not ask the settled design questions again. Use current user instructions for authorization and follow actual environment permissions.

The plan is self-contained for a new Codex chat. The previous 20-hour conversation is useful background, not a required dependency. Source code references are in the repository. OWNER_FEEDBACK records the reviewed screenshot findings so the new session can reproduce a baseline without waiting for the ChatGPT attachments to appear on the Pi.

## Intended result

A visibly simpler blue Cartridge-Strike menu system; predictable Back/Escape; one coherent Solo setup and normal Start action; unified profile/private-room presentation; directly reused Riposte click feedback and a deliberate sound mix; Shift Rush and configurable controls; clear low-health feedback and authoritative regeneration; a bounded improvement of costly or unsuitable models while keeping future personal characters possible.

## Ready-to-send kickoff

Historical kickoff for the completed Experience release; do not resend it as the next assignment.

```text
Implement the Cartridge-Strike 3 Experience upgrade in capstere/Cartridge-strike2.

Use the existing Raspberry Pi development environment. Fetch origin and work on
develop/cs3-experience-upgrade in a separate development worktree/check-out.
Preserve unrelated local work and the running production installation.

Read AGENTS.md and docs/cartridge-strike-3/experience-upgrade/README.md, then
PLAN.md, ACCEPTANCE.md, OWNER_FEEDBACK.md and STATUS.md in that directory.
These contain my settled decisions. Do not repeat the questionnaire and do not
restart the completed original CS3 development program.

Carry out all CS3X packages, not just planning. I authorize implementation,
focused PRs and integration, and the final merge/release to GitHub Pages and
the existing Pi once the documented verification, review and recovery gates
pass. Use the existing deployment process. Do not bypass permissions or gates.

Use Sol High as lead. Delegate bounded work when useful, with one writer per
shared file and at most one heavy job running on the Pi. Make the menu/Solo
vertical slice visible early; keep working from the agreed decisions without
waiting for another design approval. Incorporate any feedback I send.

Windows with mouse/keyboard is primary; also verify Mac and mobile as described.
Distinguish physical-device checks from emulation and hosted browser checks.
If a real access or release blocker remains, finish all independent work,
deliver the playable preview and exact next action, and leave production on
its working release. Do not claim checks you could not perform.

Keep STATUS.md current with exact revisions, evidence and the next step. Finish
with playable links, what changed, actual verification, remaining limitations
and the recovery revision. Start with CS3X-00 now.
```

The owner supplied the execution/release instruction for that completed assignment. The archived kickoff does not launch new work; follow the current user request and root handover.
