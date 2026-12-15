# Instructions for the coding agent

Read `docs/ROADMAP.md` first. Then, for the lowest open issue labelled `step`:

1. `git checkout main && git pull && git checkout -b step/NN-slug` (slug from the issue's Branch line).
2. Do exactly what the issue lists: port named functions verbatim from `reference/main.js`, apply its stubs, remove what it lists.
3. `node tools/gate.js NN` until exit 0. Two honest failed attempts → comment the gate output on the issue, add label `blocked`, stop.
4. Commit (`type(scope): summary` + `Refs #<issue>`), push, open PR `Step NN: <title>` with `Closes #<issue>`, gate output, ported/removed list, `wc -l main.js`.
5. After CI is green: squash-merge, delete branch, `git tag step-NN <merge sha> && git push --tags`.
6. Next issue. Never edit `reference/`, `test/`, `tools/gate.js`.
