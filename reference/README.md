# reference/

| File | What it is |
|---|---|
| `AGENTS.md` | The agent guide: repository structure, gates, work and security rules, style of issues, branches, commits, PRs and reviews. Start here |
| `README.md` | This file |
| `src/` | Snapshot of the 5.2 source, the source the 5.2 rewrite ported from. Read-only |
| `styles.css` | Snapshot of the 5.2 styles. Read-only |
| `manifest.json` | Snapshot of the 5.2 manifest (`rollover-plus` 5.2.0). Read-only |

Nothing builds from or imports the snapshot; `tools/gate.js` and `docs/ROADMAP.md` keep the 5.2 step replay. Archiving it needs the owner's go (decision on #38).
