# Fisleinn.mcm

An experimental fork of Buzz for people who want to choose their community server and try private one-to-one messaging.

**Development build. Ordinary Buzz chat is server-readable. Keep sensitive conversations and real money out of this build.** The private client runs separately in a terminal. No signed installers have been released.

[Buy me a coffee ☕](https://www.buymeacoffee.com/mcmx) · [Report a bug](https://github.com/mcesamet/fisleinn.mcm/issues)

## 1. What runs where

| Directory | Purpose | Current boundary |
| --- | --- | --- |
| [relay](relay/README.md) | Downloaded Rust Buzz server, web client, migrations and administration tools | Requires its own host and data services |
| [desktop](desktop/README.md) | Apache-licensed [Buzz desktop](https://github.com/block/buzz-app/tree/5765bac92f8c360d24c485c3c72bfb193b1d68d4) with original React/Tauri interface | Normal Buzz chat, attachments, calls and search retain upstream behavior |
| [private](private/) | Node 24 client with libsignal, encrypted local state and a Worker transport | Experimental, one device and one peer per vault, no desktop integration |
| [claims.mjs](private/claims.mjs) | Server-side hold and claim model | Simulated wallet only. No deposit address, wallet RPC, authentication service or real payout |

## 2. Run the tests

Install Node.js 24 and npm. From the checkout run

~~~sh
cd private
npm ci --ignore-scripts
npm test
~~~

These tests run offline after installation. They check signed post-quantum prekeys, first contact, a reply, identity changes, modified packets, replay, encrypted vault rollback, deposit checks and concurrent claims. Run `node live.mjs` with FISLEINN_ACCESS set for a network test against the project Worker. It uploads a synthetic message.

## 3. Try a private exchange

Each person uses a fresh vault for this conversation. Set FISLEINN_PASSWORD to a unique high-entropy passphrase through your secret manager. Set FISLEINN_ACCESS to the private Worker access key. Keep both out of terminal history, Git, screenshots and logs. Both participants require access to the same service. Never give an untrusted participant the operator's key. Use a dedicated Worker for each trust group.

1. Run `node chat.mjs me.vault card > me.json` in a UTF-8 shell. The terminal prints the public card fingerprint. Exchange the JSON cards and independently verify each 64-character fingerprint in person or over a trusted call.
2. Save the other person's card as peer.json. Run `node chat.mjs me.vault pair peer.json VERIFIED_FINGERPRINT` on each side. Replace the last argument with the other person's verified fingerprint.
3. One person runs `node chat.mjs me.vault send`, types a short test message and ends input with Ctrl+D on Unix or Ctrl+Z then Enter on Windows. Input can echo on screen. Share the resulting packet ID separately.
4. Run `node chat.mjs me.vault read PACKET_ID` on the recipient's machine. Wait for KV propagation if the first read returns 404. Replies use the same commands in reverse. Start with one sender and wait for a reply before continuing.
5. After a network failure, `node chat.mjs me.vault retry` uploads the last encrypted packet again. A successful read advances the session. Replaying a read fails. Lost vaults require re-pairing both sides.

The client uses [Signal PQXDH](https://signal.org/docs/specifications/pqxdh/) through the official libsignal package. One signed Kyber prekey and one classical one-time prekey are generated per card. There is no prekey replenishment, automatic peer discovery, group protocol, multi-device support or interoperability claim with the Signal app. Never copy a live vault between devices or restore old ratchet state.

## 4. Money flow

The test ledger reserves one incoming transaction for a recipient and allows a single transition from held to sending. A timeout leaves the claim in sending for manual reconciliation. Amounts use integer atomic units. Payment metadata in the test ledger is unencrypted. Do not deploy it. A real service needs authenticated recipient binding, unique deposit attribution, fee handling, reorg and refund policies, isolated wallet keys, abuse controls, reconciliation and a custody review. See [Monero Wallet RPC](https://docs.getmonero.org/rpc-library/wallet-rpc/).

## 5. Cloudflare and home servers

The [health endpoint](https://fisleinn-packets.mcesimx.workers.dev/health) identifies the packet Worker. To self-host, deploy [worker.mjs](private/worker.mjs) as an ES module with a private Workers KV namespace bound as PACKETS. Set ACCESS as a secret containing 32 random bytes encoded as hex. Set FISLEINN_SERVER to the exact HTTPS origin without a trailing slash and change FISLEINN_ACCESS to the matching secret. Only use servers you trust with that access key. Rotate it when access changes.

The Worker accepts authenticated PUT and GET by SHA-256 packet ID. KV entries expire 24 hours after upload. Anyone with the shared key can upload and retrieve known IDs. Cloudflare can observe request metadata, timing, sizes, IDs and access credentials. The Worker cannot prove arbitrary uploads are encrypted. The client encrypts before upload. TLS negotiation is separate from PQXDH. No guarantee of post-quantum TLS on every link or immediate deletion from backups.

For a full community follow the [relay setup guide](relay/README.md). Use an isolated development host for the sample Compose stack. Keep database and Redis ports private. The development relay listens on port 3000. For a public host use TLS and configure the relay's admission policy. Enter its wss:// address in the community picker. To configure a build alias run `node home-server.mjs wss://chat.example.org` from desktop before building. This writes .env.local only if absent. Review existing relay allowlists. A packet Worker cannot serve as a Buzz community.

## 6. Build the desktop app

Install the [desktop prerequisites](desktop/CONTRIBUTING.md), pinned Rust toolchain, Node and pnpm. In desktop run `pnpm install --frozen-lockfile` then `node package-native.mjs` on each native host. See the [upstream packaging procedure](desktop/.github/workflows/desktop-build.yml) for platform libraries, AppImage repair and release validation.

| Build host | Requested unsigned output |
| --- | --- |
| Windows | NSIS .exe |
| Debian-compatible Linux | .deb and AppImage |
| macOS | .dmg |

Inspect desktop/target/release/bundle. Packaging is unverified. Verify installation, upgrades, signature handling and desktop protocol registration before distribution. Nested upstream workflows are references only.

## 7. Local identity and privacy

Desktop startup generates a local public UUID in fisleinn-install-id under the app's local data folder. It is independent of the Buzz signing key. The private CLI requires no email. Desktop enrollment still follows the selected community's rules. Email linking and account recovery are outstanding.

Vault contents use scrypt and AES-256-GCM. Use full-disk encryption, a locked OS account and current system patches. Terminal output, process memory, environment variables, swap, backups and compromised endpoints can reveal secrets. The desktop retains upstream networking and permissions. No GrapheneOS-equivalent protection or independent audit is claimed.

## Licensing and contributions

The original repository license is in [LICENSE](LICENSE). Preserve [desktop notices](desktop/NOTICE.md) and both Apache licenses. The private package is AGPL-3.0-only and depends on libsignal. Review distribution obligations before bundling. Report security issues privately to the maintainer, omitting keys, private messages, wallet data and credentials. For public issues include platform, version, reproduction steps and sanitized logs.

[Support development on Buy Me a Coffee](https://buymeacoffee.com/mcmx)

## 8. Tor transport

For the private CLI only, start a local Tor SOCKS proxy on 127.0.0.1 port 9050 and set FISLEINN_TOR=1. SOCKS5 hostname resolution goes through the proxy. A proxy error does not trigger direct retry. The default Worker remains a regular HTTPS endpoint reached via a Tor exit. For an onion service use a trusted HTTPS .onion origin implementing the same API with a valid certificate. No onion service is provisioned. Live Tor operation is unverified. The desktop, its plugins and normal Buzz traffic are outside this setting.
