<!-- Title: <ID>: <short title>. Branch: opt/<ID>-<slug>. Same labels and milestone as the issue. See reference/AGENTS.md.
     Merging this PR releases it: the release workflow bumps the patch version. Do not edit `version` in manifest.json,
     package.json or package-lock.json, or add a `## x.y.z` heading; put CHANGELOG lines under `## Unreleased`. -->
Closes #

## Verification evidence
- Before (`main` <sha>): `file:line` …
- After: …

## Changes
- `src/…`:
- Extra files and why:

## DoD
- [ ] <clause> — test `<test name>`

## Tests added
`test/<id>.js` (N tests). Failing before the fix:
```
FAIL …
<id>: N passed, M failed
```

## Local npm test (tail)
```
all: N files, N passed, 0 failed
```
Build: main.js regenerated and committed. Lint: N problems, same as main.

## Defaults changed
n

## Version fields
- [ ] This PR does not change `version` in `manifest.json`, `package.json` or `package-lock.json`, and adds no `## x.y.z` heading to `CHANGELOG.md` (the release workflow does that on merge)

## Follow-ups
-
