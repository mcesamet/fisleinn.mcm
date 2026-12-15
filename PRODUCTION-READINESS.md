# Production readiness

**Decision on 15 December 2026 — hold general availability.** Use synthetic conversations and stagenet test funds only. No independent audit or custody review has been completed.

## What was tested

| Evidence | Scope | Boundary |
| --- | --- | --- |
| [Preview 2 startup checks](https://github.com/mcesamet/fisleinn.mcm/actions/runs/49525000799) | Downloaded all four public assets, compared SHA-256, and ran the packaged Signal helper. Created a vault, reopened it and rejected a wrong password. | A clean hosted runner cannot establish compatibility with every user's machine. |
| Desktop startup | Windows silent installation and WebView2 process, Debian extraction and AppImage extraction under Xvfb with a window and WebKit, macOS mounted image and process survival. | 20-second startup checks. No unattended bypass of Gatekeeper, SmartScreen or signing checks. No full UI journey. |
| Private client | Nine local tests cover PQXDH, tampering, replay, identity changes, vault authentication and rollback on failed writes, packet bounds, proxy selection and stagenet claim checks. | Test coverage does not certify cryptographic correctness or malicious-server resistance. |
| JavaScript production dependencies | npm audit in private and pnpm audit in desktop reported zero known production advisories at check time. | Excludes development packages, bundled runtimes, operating system libraries and native crates. |
| Rust lockfiles | OSV Scanner 2.7.1 reported 17 desktop and 29 relay package versions before compatible updates. After Cargo resolution, 14 and 19 still have advisory matches. | Counts include maintenance advisories, optional features and packages present in both projects. Investigate affected code paths individually. |
| [Linux desktop suite](https://github.com/mcesamet/fisleinn.mcm/actions/runs/49517942815) | 29,673 passed, 42 skipped and zero failures across six jobs at [edd5ea7](https://github.com/mcesamet/fisleinn.mcm/commit/edd5ea743ca788f635f6d528a5612db037b478d06e0b2ed1e6c047914dbaea9c). | Separate Windows results below. |
| [Native builds](https://github.com/mcesamet/fisleinn.mcm/actions/runs/49517942853) | Windows, Ubuntu and macOS completed successfully. All four installer downloads matched their uploaded asset digests. | Preview 2 is built from edd5ea7. Both previews use package version 1.0.1. Upgrade and downgrade behavior is unverified. |

### Windows tests

The initial run reported 29,543 passed, 127 failed, 45 skipped and six uncaught errors. It ran while changes were being made. After fixes, the 36 previously failing files were rerun under Node.js 24 with UTC and Git Bash on the search path. That subset reported **2,695 passed, 28 failed and three skipped**. A subset rerun cannot establish a full Windows pass.

| Remaining Windows failures | Tests | Follow-up |
| --- | ---: | --- |
| Claude execution, protected transcripts and sign-in | 13 | Exercise native command discovery, replace POSIX-only test fixtures and verify interactive sign-in state. |
| Git checkouts and worktree changes | 4 | Compare separators and checkout paths using real Windows repositories. |
| Pi launcher | 3 | Verify the Windows Node entry point independently from shell-based launcher tests. |
| Browser host, broker and media tool | 5 | Verify credential store support and access denial under native filesystem permissions. |
| ACP and Codex | 3 | Verify drive handling, session completion and rotation of conversation keys. |

Some fixtures expect Unix executables such as /usr/bin/python3. Other failures concern behavior that still needs investigation. Keep the tests enabled.

### Reproduce the checks

Use a clean checkout. Install Node 24, pnpm as pinned in desktop/package.json, the pinned Rust toolchains and the platform dependencies in the [native workflow](.github/workflows/native.yml).

~~~sh
cd private
npm ci --ignore-scripts
npm test
npm audit --omit=dev
cd ../desktop
pnpm install --frozen-lockfile
pnpm audit --prod
pnpm typecheck
pnpm exec vitest run --maxWorkers=3
node stage-private.mjs
node smoke-private.mjs
cd ..
osv-scanner scan source --no-resolve --lockfile desktop/Cargo.lock --lockfile relay/Cargo.lock
~~~

## Requirements for a stable release

1. **Distribution** — Sign and timestamp Windows builds, sign and notarize macOS builds, publish signed Linux checksums, and verify them independently. Exercise first installation, upgrade, downgrade protection, protocol registration, removal and recovery on supported hardware. Recheck the exact bytes distributed.
2. **Privacy** — Independently review the cryptographic protocol and key lifecycle. Verify key rotation on membership changes and compromise, device revocation, backups, metadata, filesystem caches, crash reports, notifications, web clients, calls and every attachment path. Manual Signal pairing and a shared room key provide limited coverage. Tor routing applies only to the selected packet traffic.
3. **Infrastructure** — Replace shared packet service access with revocable per-user authorization. Exercise rate limits, quotas, abuse handling, data expiry, disaster recovery and monitoring without recording message contents. Validate a deployed community relay with PostgreSQL and Redis. The packet Worker alone does not host this stack.
4. **Dependencies and QA** — Resolve or document each applicable Rust advisory, run native and relay integration suites, and require clean regression and security checks for the release candidate. Record the tested OS versions and hardware.
5. **Payments** — Keep mainnet disabled. Custody requires separate wallet isolation, independent reconciliation, authorization and recovery tests, payout idempotency across failures and professional security and compliance review.
