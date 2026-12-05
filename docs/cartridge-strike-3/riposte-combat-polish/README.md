# Riposte combat polish — HE explosion and equipped knife

Published on the Raspberry Pi through [PR #100](https://github.com/capstere/Cartridge-strike2/pull/100). [Production receipt](production.json) · [Matched clips and independent review](RUN.md) · [Isolated playable build](https://pgp-overnight-prophet-isolation.trycloudflare.com/play/fps/)

Jesper selected Riposte's grenade explosion and knife presentation as visual references. On 5 December he corrected the mobile approach: WEAPON already selects the knife, and Knife must not be added to MORE or become an additional dedicated mobile control. Improve the existing equipped knife's blade, grip and hand-led motion. The prior new quick-melee action, T/R3 mappings, delayed contact and automatic firearm return are withdrawn from this assignment.

The [revised mobile HUD plan](../mobile-hud-controls/PLAN.md) explains the preferred icon direction, USE availability problem and owner-confirmed firing choices (1A, 2A). It is a separately reviewable design proposal, not extra implementation scope silently added to this combat task.

Read the [implementation prompt](CODEX_PROMPT.md), [source map](SOURCE_MAP.md), [acceptance criteria](ACCEPTANCE.md) and [frame analysis](reference/media-analysis.md). The source and media manifests record exact provenance; the [original preparation review](preparation-review.json) is historical and superseded for execution by the owner correction. The [revision review](revision-review.json) covers the corrected planning package, not implemented gameplay.

## The two visible outcomes

| Part | Player-visible result | Implementation boundary |
| --- | --- | --- |
| HE explosion | A brief bright onset, irregular warm fire lobes, then separated darker smoke that rises, spreads and fades. Recognizable on Low too. | Replace/consolidate the two existing HE visual emitters. Reuse the current spatial blast audio and authoritative detonation events. Preserve grenade physics and damage. |
| Equipped knife presentation | A better blade, convincing grip and hand-led sweep, with a clean recovery to the equipped knife. | Adapt the selected donor geometry/pose through current CS3 hands and the existing knife attack. WEAPON remains the route to selection; gameplay and input semantics stay unchanged. |

### Owner's grenade reference

[Play the grenade recording](reference/owner-grenade-reference.mp4)

![Recorded grenade phases](reference/grenade-reference-contact.jpg)

### Owner's knife reference

[Play the knife recording](reference/owner-knife-reference.mp4)

![Recorded quick-knife phases](reference/knife-reference-contact.jpg)

The reference videos keep the original framing, speed and audio, with only the final phone Control Center section removed. Video is re-encoded for repository size; audio is stream-copied. They are owner-supplied visual references, not Cartridge-Strike acceptance footage. The [manifest](reference/reference-manifest.json) records source hashes, trim boundaries and output identities. The 30 fps recording rate is not a measurement of game performance. No subjective sound approval has been made.

## Source is already available

The official public repository was checked at **`31ca050d8ce59f4885c01a3237f68cdf186c9b60`**, version **5.6.0**. Selected explosion, knife, hand and licensing files match both the uploaded archive and the existing `frontline/source/` copies. Codex should reuse those building blocks through the current adapters. Do not fetch a different engine or refresh the entire donor tree.

The website reported build `a2a0c704aafc` when inspected. The public README says source snapshots are updated occasionally. Neither that identifier nor the supplied recordings proves the video's code is identical to the public snapshot. The recordings define the desired appearance; the pinned source provides reusable techniques. See [source-manifest.json](source-manifest.json) and the [source map](SOURCE_MAP.md).

## Keep the scope small

Retain the current engine, maps, collision world, server authority, account and room flows, progression, compatible private content and lighter mobile HUD. No new movement system, automatic knife lunge, aim magnetism, throwing knife, smoke gameplay, gore system, global postprocessing overhaul or asset-framework migration.

Keep the equipped knife's **45 base damage, 1.65 m range, 0.6 s attack cadence and immediate accepted-fire hit rule**. The donor's quick-action contact offset is source documentation, not an instruction to retime CS3. Keep the existing desktop, controller and mobile selection/attack bindings. No new quick-melee network command or protocol change is required by this corrected scope.

The knife recording still documents a temporary quick strike in Riposte; its firearm return is not the selected CS3 interaction. Use its blade/grip/sweep character as inspiration for the existing equipped knife. The HUD proposal considers one stable existing attack control whose icon can change with the equipped weapon; it does not add a separate knife action.

Implement the two parts in separately reviewable commits or focused PRs under this one issue, with a combined preview, matched before/after evidence and independent review. The later [5 December night assignment](../NIGHT_RUN_2026-12-05.md) authorizes reviewed #98 merge and Pi publication after the existing release gates, followed by a separate #99 preview. These preparation documents do not themselves start a task or activate production.

## Baseline and handover

| Identity | Value at preparation |
| --- | --- |
| Reviewed main | `9cfe3ace57aef5009b3dc8dc7f3c7b32dbe6cb88` |
| Last recorded Pi release | #96 / PR #97, `b010ddd6dd9c2d658db0dd4caea904c23da5c244` |
| Last recorded production build | `ee299eb268f8894b1e8ec73fa595f9c234ed27c5811e924b33f5dd273600018c` |
| Production protocol | 26 |
| Immediate rollback | #89 / `fd9c254da32a5a70ddb41cd178783083ba8278c6`, protocol 26 |

Recheck remote refs and production evidence when implementation starts. A documentation commit does not change the Pi release. Read [HANDOVER.md](../../../HANDOVER.md) and [PROJECT_STATUS.md](../PROJECT_STATUS.md) first; this assignment does not reopen the completed CS3 or Experience programs.
