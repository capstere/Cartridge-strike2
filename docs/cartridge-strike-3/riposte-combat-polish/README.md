# Riposte combat polish — HE explosion and quick knife

**Next bounded assignment: issue #98. Prepared 4 December 2026. Implementation has not started.**

Jesper selected two concrete improvements after sharing iPhone recordings of [Riposte: Frontline](https://www.playriposte.com/): the grenade's fire-to-smoke explosion and the quick knife sweep followed by the held firearm's return. He asked for relevant reusable code and a clear Codex assignment, with no restart or extensive replacement of Cartridge-Strike 3.

Read the [implementation prompt](CODEX_PROMPT.md), [source map](SOURCE_MAP.md), [acceptance criteria](ACCEPTANCE.md) and [frame analysis](reference/media-analysis.md). The source and media manifests record exact provenance; the [preparation review](preparation-review.json) concerns this plan, not implemented gameplay.

## The two visible outcomes

| Part | Player-visible result | Implementation boundary |
| --- | --- | --- |
| HE explosion | A brief bright onset, irregular warm fire lobes, then separated darker smoke that rises, spreads and fades. Recognizable on Low too. | Replace/consolidate the two existing HE visual emitters. Reuse the current spatial blast audio and authoritative detonation events. Preserve grenade physics and damage. |
| Quick knife | The firearm lowers, a properly held blade rises at the right, the hand sweeps across the body and withdraws, then the same firearm returns. | Add one shared, sequenced quick-melee action and adapt the existing donor geometry/pose through CS3's current hands. This is a small new action, not merely an equipped-knife reskin. |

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

The new quick action keeps the firearm selected and uses the existing knife's **45 base damage, 1.65 m range and 0.6 s attack cadence**. Its initial contact reference is **142.8 ms** into a **420 ms** visual gesture, taken from donor constants and resolved on simulation ticks. These are implementation starting points, not timings measured from the recording. Existing equipped-knife hit timing stays unchanged. Details and cancellation rules are in the prompt.

Default keyboard action: editable **T**; controller: **R3**. Touch: **Knife** in MORE, with an optional movable quick button disabled by default. Preserve saved bindings and the nine ordinary default touch control footprints.

Implement the two parts in separately reviewable commits or focused PRs under this one issue. Finish with one combined preview, matched before/after evidence and independent review. This preparation does not activate a new production release.

## Baseline and handover

| Identity | Value at preparation |
| --- | --- |
| Reviewed main | `9cfe3ace57aef5009b3dc8dc7f3c7b32dbe6cb88` |
| Last recorded Pi release | #96 / PR #97, `b010ddd6dd9c2d658db0dd4caea904c23da5c244` |
| Last recorded production build | `ee299eb268f8894b1e8ec73fa595f9c234ed27c5811e924b33f5dd273600018c` |
| Production protocol | 26 |
| Immediate rollback | #89 / `fd9c254da32a5a70ddb41cd178783083ba8278c6`, protocol 26 |

Recheck remote refs and production evidence when implementation starts. A documentation commit does not change the Pi release. Read [HANDOVER.md](../../../HANDOVER.md) and [PROJECT_STATUS.md](../PROJECT_STATUS.md) first; this assignment does not reopen the completed CS3 or Experience programs.
