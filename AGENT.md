# Instructions for the coding agent

This plugin is Rollover Plus Next (id `rollover-plus-next`; `rollover-plus` up to 5.2.0).

**Read [`reference/AGENTS.md`](reference/AGENTS.md) first.** It has the module map, the gate command, the work and security rules, and the style of issues, branches, commits, PRs and reviews.

In short: write code in `src/`, never in `main.js` (run `npm run build` and commit both); run `npm ci --ignore-scripts && npm run build && git diff --exit-code -- main.js && npm test && npm run lint` before every commit; one matrix ID = one issue = one branch = one PR.

The 5.2 rewrite is finished. Its step replay lives in `docs/ROADMAP.md` and `reference/src/` (with `tools/gate.js`); `rollover-plus-next-agent-kit/` is the earlier kit.
