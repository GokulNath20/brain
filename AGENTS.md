# Working on this repo

This site is a picture of what [gnvspace.com](https://www.gnvspace.com) says. The website is the source of truth: change it first, then bring the change here.

1. `npm run sync -- <path to the website repo>` refreshes `data/source/` from the website's text.
2. Read `git diff data/source` and update `data/nodes/*.json` and `data/connections.json` to match. The README explains every field.
3. `npm test`. A failing quote means the website no longer says it: update or remove that node or connection. Never edit a file in `data/source/` by hand to make a test pass.
4. If projects were added, removed or hidden, check that `src/state/tour.ts` still reads correctly.

Rules:

- Never add a project, skill, date or relationship the website does not state. Leave it out instead.
- Hide with `"hidden": true` on the node. This repo is public, so anything confidential must not be in it at all.
- Push to `develop`, never to `main`. GitHub Actions tests the change and publishes it.
