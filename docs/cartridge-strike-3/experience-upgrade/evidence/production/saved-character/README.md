# Saved private character on published Pages

The test opened `https://capstere.github.io/Cartridge-strike2` in native Pi Chromium 156 with V3D. The served build module matched the SHA-256 of main `3bb067c4039f652a2325ef694f77f9412c792336`, build `6e91b09c3366ce0291dffbb35bfde40a6f47f001ea35c373d2b5a0deb6566a8e`, protocol 23. The normal Pages gameplay pages used their standard countdown and mouse capture behavior. The generated regression GLB was stored in this browser profile through the shipped private-character store. The run made zero write requests, and the model bytes stayed local. [Browser receipt](receipt.json)

| Step | Observed result |
| --- | --- |
| Ordinary reload | Before request interception, a normal browser reload had navigation type `reload` and kept the same selected ID and loaded saved-design label. The version-one test record also remained listed. |
| Cancel | Holding the original rig request made the normal Cancel button observable. After Cancel and delivery of the response, the selection remained, the HUD stayed hidden and no match-launch event fired. [Return to Solo](cancel-return.jpg) |
| Retry | One intercepted Floor 5 request returned a deliberate HTTP 503 after Start had opened loading. The published error screen offered Retry and no match had launched. One Retry reloaded the real page, retained the model, team and Scout class, and launched once. The standard **Enable mouse look** action restored capture after browser reload. [Visible Retry](retry-visible.jpg) |
| Both Solo teams | A normal match rendered the selected model on Counter Analysts after Retry and on Analysts after returning to Solo and switching sides. The mounted renderer drew ten private skinned meshes in a nearby observation view per team. The live first-person assembly used the saved glove and sleeve materials. A second operator kept the issued model. [Counter Analysts HUD](counter-analysts.jpg) · [Analysts HUD](analysts.jpg) |
| Incompatible record | A deliberate rig-hash mismatch stopped deployment and exposed the default-operator recovery route. Selecting the default restored play, and the saved records remained listed. |

The browser loaded real Pages files throughout. Fault injection was limited to the requested Cancel and Retry cases. The model was a compatible generated fixture, and the mounted renderer was inspected after deployment. This covers local private Solo designs. The online runtime uses its published roster models.
