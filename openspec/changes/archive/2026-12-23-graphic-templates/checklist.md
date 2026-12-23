# Cross-repo checklist: graphics

End-to-end order of the four graphics changes. Each line points to the detailed tasks.
- **G** = private repo `snake-game` (local folder `../snake-game/Hipersnake 19`), change `engine-graphic-previews`.
- **M1** = this repo, change `graphic-templates`.
- **M2** = this repo, change `graphic-assignment`.
- **M3** = this repo, change `ai-graphic-generation`.

`[user]` = done by the user; Claude gives the steps and waits for confirmation.

**Resuming in a new session:** read this file, find the first unticked box, open the `tasks.md` of the change it names and continue with `/opsx apply <change>` in that repo. Tick the box here and in `tasks.md` when each step is done and verified.

## Stage 1: engine 1.8.0 (G)
- [ ] 1. Graphics in place, schema, limits, API functions and guide (G groups 1 to 6)
- [ ] 2. [user] Read the guide before it is public (G task 5.3)

## Stage 2: graphic templates (M1)
- [x] 3. API (M1 group 1); needs the schema of step 1
- [x] 4. Editor (M1 groups 2 to 4)
- [x] 5. [user] Walk-through with the sample templates (M1 task 5.2)

## Stage 3: assignment (M2)
- [ ] 6. Defaults, items, effects and wall zones (M2 groups 1 to 4)
- [ ] 7. [user] Walk-through (M2 task 5.2)

## Stage 4: generation (M3)
- [ ] 8. [user] Console account, prepaid credits and API key (M3 task 1.1)
- [ ] 9. Model comparison, before building the rest (M3 group 1)
- [ ] 10. API and editor (M3 groups 2 to 5)
- [ ] 11. Azure resources (M3 group 6)

## Stage 5: release
- [ ] 12. [user] Merge G to `main` and check that `/play/engine/snake-engine.js` reports 1.8.0 in production
- [ ] 13. [user] Merge the monorepo changes, API before site, together or one by one in the order M1, M2, M3
- [ ] 14. [user] In production: generate a graphic, assign it, play the adventure and publish the template
