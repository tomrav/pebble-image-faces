# Updating the pinned Modern Web Guidance CLI (Q)

`scripts/mwg` pins one version of the npm package `modern-web-guidance` (`VERSION`) and its
npm integrity hash (`INTEGRITY`). On first use it downloads the tarball from the npm
registry, refuses it unless the SHA-512 matches, and unpacks it to
`~/.local/share/devbox/modern-web-guidance/<version>/`. Every call runs that copy with
`DISABLE_TELEMETRY=1` under `node --permission`. It gets no `--allow-net` and no
`--allow-child-process`, can read only the CLI, the current directory and `$TMPDIR`, and can
write only to `$TMPDIR`. Only `search`, `retrieve`, `list` and `legacy-scan` are passed
through.

The daily health check prints the pinned and latest versions and flags a newer one. Bumps
aren't urgent: the guides change, but the pinned set stays usable.

Upstream publishes a release each Monday at about 15:00 UTC. Since 2026-12-12 (Tom's decision), this pin follows the same 3-day hold after publication as the devbox's other npm pins, so a release becomes due on the Thursday; the monthly cadence of 2026-12-08 is cancelled. Once a release is 3 days old, the health check flags it and the Daily health check thread messages Q, who does the bump below. A release fixing a security advisory in the CLI is not held and is reported to Q at once.

## Bump

1. `npm view modern-web-guidance@<new> version dist.integrity`.
2. Download the tarball into a new empty directory under `/tmp` and review it without running
   it. Compare it with the pinned version:
   - `package.json`: still no `scripts`, `dependencies` or install hooks.
   - `skills/modern-web-guidance/modern-web.mjs`: telemetry still checks
     `DISABLE_TELEMETRY` before it creates the sender (`isTelemetryEnabled`,
     `ClearcutLogger`). The commands we pass through still don't spawn processes or use the
     network.
   - `watchdog/main.js`: the only `fetch`, to `play.googleapis.com/log`.
   - `search.mjs`, `legacy-scan.mjs`: no new `fetch`, `http`, `net` or `child_process` use
     (legacy-scan's `git ls-files` is expected; the sandbox refuses it and the CLI falls
     back).
   - The upstream `SKILL.md`: changes to the workflow, query style or commands worth carrying
     into ours.
   If anything new phones home or runs code at install, stop and tell Tom.
3. Set `VERSION` and `INTEGRITY` in `scripts/mwg`, then run `scripts/mwg check` from the
   devbox checkout. It downloads and verifies the new copy and runs two sandboxed searches:
   telemetry off must pass, and a telemetry-on control must be refused when it tries to start
   the sender. Run one real search and retrieve from a project checkout.
   Since CLI `1.0.4`, the control run of `scripts/mwg check` is allowed to read `~/.mwgrc`, because the CLI treats a refused read of that file as "telemetry off" and would then never start its sender. If a later version makes the control run fail again, find out what new check turns telemetry off before changing the control, and never loosen the normal run.
4. Reinstall in each project that uses it:
   `npx skills add ~/projects/devbox/config/skills/modern-web-guidance -a claude-code -a codex -y`,
   then commit that project's skill files by named paths.
   After the reinstall in vacay, check `skills-lock.json` before committing: the skills CLI blanks the `computedHash` of the `agent-browser` entry there, so put the value from the previous commit back (`git show HEAD:skills-lock.json` shows it).
5. Remove the old version's directory, checking the exact path first:
   `~/.local/share/devbox/modern-web-guidance/<old version>`.
6. Add a change-log entry to `docs/host-baseline.md`.

Rollback: restore the previous `VERSION` and `INTEGRITY` (the old copy downloads again if
it was removed) and reinstall the project copies.
