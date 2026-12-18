<p align="center"><img src="desktop/public/fisleinn.svg" width="112" alt="fisleinn.mcm logo"></p>

# fisleinn.mcm

An experimental fork of Buzz for people who want to choose their community server and use encrypted desktop conversations.

**Experimental desktop build. Pair contacts and unlock each conversation before sending.** No independent security audit has been performed. Use test data and keep real funds out of this build. No signed installers have been released.

[Buy me a coffee ☕](https://www.buymeacoffee.com/mcmx) · [Report a bug](https://github.com/mcesamet/fisleinn.mcm/issues)

## Download fisleinn.mcm

[Production readiness and outstanding risks](PRODUCTION-READINESS.md)

**[Preview 2 · release notes](https://github.com/mcesamet/fisleinn.mcm/releases/tag/v1.0.1-preview.2)** · [All releases](https://github.com/mcesamet/fisleinn.mcm/releases) · [Installer checks](https://github.com/mcesamet/fisleinn.mcm/actions/workflows/verify-release.yml)

These unsigned test builds come from commit [edd5ea7](https://github.com/mcesamet/fisleinn.mcm/commit/edd5ea743ca788f635f6d528a5612db037b478d06e0b2ed1e6c047914dbaea9c). Check the Preview 2 hash because both previews report version 1.0.1. Use a clean test profile. In-place upgrades are unverified. Keep sensitive conversations and real funds out of this preview.

| System | Direct download | Getting started |
| --- | --- | --- |
| Windows x64 | [Windows installer (.exe)](https://github.com/mcesamet/fisleinn.mcm/releases/download/v1.0.1-preview.2/fisleinn.mcm_1.0.1_x64-setup.exe) | Verify the file, then run the installer. |
| Debian / Ubuntu x64 | [Debian package (.deb)](https://github.com/mcesamet/fisleinn.mcm/releases/download/v1.0.1-preview.2/fisleinn.mcm_1.0.1_amd64.deb) | Open with your package manager to review dependencies. |
| Linux x64 | [Portable AppImage](https://github.com/mcesamet/fisleinn.mcm/releases/download/v1.0.1-preview.2/fisleinn.mcm_1.0.1_amd64.AppImage) | Allow execution in file properties and open the file. |
| Mac with Apple silicon | [macOS disk image (.dmg)](https://github.com/mcesamet/fisleinn.mcm/releases/download/v1.0.1-preview.2/fisleinn.mcm_1.0.1_aarch64.dmg) | Open the disk image and drag the app into Applications. |

If your OS blocks an unsigned file, leave its security settings enabled. Wait for signed builds. Intel Macs and Windows on ARM have no native package here.

<details>
<summary>Check your download before opening it</summary>

Compare the complete hash with the [versioned SHA-256 list](checksums/v1.0.1-preview.2.txt). In the download folder run the command for your file.

~~~powershell
Get-FileHash .\fisleinn.mcm_1.0.1_x64-setup.exe -Algorithm SHA256
~~~

~~~sh
sha256sum fisleinn.mcm_1.0.1_amd64.deb
sha256sum fisleinn.mcm_1.0.1_amd64.AppImage
shasum -a 256 fisleinn.mcm_1.0.1_aarch64.dmg
~~~

Discard the download if the hash differs. Matching checksums detect changed bytes. Publisher authentication still requires signing.

</details>

**First launch** · For community chat you need a compatible server. For the separate Private chat panel, pair a trusted contact and arrange service access with your operator. See [Desktop panel](#desktop-panel) before exchanging test messages.

## First launch in Preview 3

1. Enter a nickname and optionally add a photo. Select **Continue**, review your profile, then choose **Create local profile**. This creates a device identity without an email or agent configuration. The name and picture are local application data. They can become public when you publish a community profile.
2. Already have an identity or an invitation? Choose **Sign in or restore instead** to open the original account and invite options. A saved identity bypasses the wizard. Do not create a replacement for a key you need to recover.
3. Choose a community. Set up private messaging separately using the instructions below. Protect your device and backups. A nickname cannot recover your private key.

## 1. What runs where

| Directory | Purpose | Current boundary |
| --- | --- | --- |
| [relay](relay/README.md) | Downloaded Rust Buzz server, web client, migrations and administration tools | Requires its own host and data services |
| [desktop](desktop/README.md) | Apache-licensed [Buzz desktop](https://github.com/block/buzz-app/tree/5765bac92f8c360d24c485c3c72bfb193b1d68d4) with original React/Tauri interface | Default encryption on the native chat outbox. Calls, web clients and upstream services have separate privacy boundaries |
| [private](private/) | Node 24 client with libsignal, encrypted local state and a Worker transport | Experimental, one device and one peer per vault, dedicated desktop panel and CLI |
| [claims.mjs](private/claims.mjs) | Server-side hold and claim model | Stagenet-only RPC adapter under test. No mainnet payments or public custody service |

## 2. Run the tests

Install Node.js 24 and npm. From the checkout run

~~~sh
cd private
npm ci --ignore-scripts
npm test
~~~

These tests run offline after installation. They check signed post-quantum prekeys, first contact, a reply, identity changes, modified packets, replay, encrypted vault rollback, deposit checks and concurrent claims. Run `node live.mjs` with FISLEINN_ACCESS set for a network test against the project Worker. It uploads a synthetic message.

## 3. Try a private exchange

### Default encryption in the native composer

This revision requires encryption for new desktop kind 9 messages and kind 40003 edits. That covers native direct chats, channels, and thread replies sent through the standard outbox. Open a saved conversation before attaching a file. The ordinary web client, agents and older builds can still publish plaintext. Existing history is unchanged.

1. Have each participant install the same updated desktop build. Join the same community and open the same chat. Pair with each intended recipient in **Private chat** as described below, using a separate vault name for each person.
2. Choose one person to create the conversation key. In the normal composer select **Unlock chat**, enter a vault name and passphrase, then select **Create key**. Enter the Worker key now if you plan to send or receive attachments. Without the Worker key you can still use an existing text conversation key.
3. Select the lock beside the composer, enter the vault paired with the first recipient, its passphrase and the Worker key. Select **Invite paired contact**. Send the resulting packet ID to that contact. Repeat with each participant's paired vault. Only invite people whose fingerprints and membership you have independently verified. Preview 3 requires a community signature over the Signal card, checks both keys against the current roster and checks the sender and recipient inside the encrypted invitation. This proves a key association, not a person's real-world identity. Existing room keys remain usable by everyone who has a copy.
4. Each recipient opens **Unlock chat**, enters their paired vault name, passphrase, service key and invitation ID and selects **Accept invitation**. Use this control for key invitations. The standalone message reader rejects key packets.
5. Type, reply and attach files in the original composer. Select an encrypted file to decrypt it locally and choose a save location. This writes an ordinary readable file to disk. To end access select **Lock conversation**. The separate Private chat panel's idle timer does not lock an open room. After restarting, select **Unlock** with the same vault. A locked room does not fall back to plaintext.

**When membership changes** the client checks the known roster before dispatch. If it differs, create and distribute a new key for the new roster. The client cannot detect a change that the server has not reported. An unavailable roster is treated as unknown. Previously distributed keys cannot be revoked. Keep older vaults safe. History encrypted under other keys can remain unreadable, and reusing a previous roster can select its previous key. Use a fresh conversation and fresh keys after a compromise.

**Cryptography and scope.** Verified pairwise Signal sessions carry the random 256-bit conversation key. XChaCha20-Poly1305 protects the message body, private tags and attachment chunks. Each message authenticates the origin, channel, sender, event kind, timestamp and visible routing tags. Encryption precedes outbox persistence, Nostr ID calculation and signing. Signed ciphertext is retained for retries. The group key is shared across messages. This design does not provide a separate Signal ratchet per room message, automatic multi-device enrollment, or forward secrecy after a room key leaks.

**Limits.** The relay still observes addresses, authors, channel IDs, timestamps, public reply references, approximate lengths and traffic patterns. Reactions, moderation reports, channel metadata, calls, search, local drafts, extensions and notifications are outside this guarantee. Search and server previews cannot reconstruct encrypted content. Some app surfaces show a placeholder. Automatic link previews and scheduled sending are restricted. Legacy media must be reattached. Do not paste private content into an agent or report.

Encrypted files are capped at **8 MiB each** after preparation. The private Worker stores authenticated chunks for **24 hours**. A missing chunk prevents the file from opening. The native panel currently uses the project Worker for invitations and attachments even on a custom Buzz community. The service credential is separate from all encryption keys. For Tor routing, enable the checkbox both when unlocking for files and when exchanging invitations. Normal signed event transport still uses the community connection.

### Desktop panel

In a packaged Fisleinn build select **Private chat**. Finish local identity setup first. Your signed card discloses your community public key. The desktop fingerprint covers this key and the full Signal card. Both sides must exchange new cards to upgrade an older pairing before inviting each other. The original contact must match. Raw terminal cards are separate and cannot be used for desktop pairing. Pick a different vault name for each contact and a unique passphrase of at least 16 characters. Under **Pair a contact**, show your public card and fingerprint. Exchange public cards, verify the fingerprint through a separate trusted channel, then paste the peer card and fingerprint and select **Pair once**.

Enter the packet service key, type a test message and select **Encrypt and send**. Share the displayed packet ID with the paired contact, who enters it under **Incoming packet ID** and selects **Receive**. **Last received** displays the last decrypted message from local encrypted storage. **Lock** clears the panel. It also closes when the document is hidden or after two idle minutes. Closing does not cancel a pending transfer. Neither pairing nor email labels create a Buzz account.

**Optional email** stores a label inside the local encrypted vault. Saving a blank label removes it. This feature provides no proof of email ownership, cloud account or password reset. The Worker never receives that field from the private chat client.

The helper receives per-operation input through stdin. The renderer, OS and native helper must be trusted. For a local smoke test run `node stage-private.mjs` inside desktop and `node bridge-live.mjs` inside private with the Worker access key loaded. This exercises two temporary vaults and a live encrypted round trip without launching Tauri.

### Terminal client

Each person uses a fresh vault for this conversation. Set FISLEINN_PASSWORD to a unique high-entropy passphrase through your secret manager. Set FISLEINN_ACCESS to the private Worker access key. Keep both out of terminal history, Git, screenshots and logs. Both participants require access to the same service. Never give an untrusted participant the operator's key. Use a dedicated Worker for each trust group.

1. Run `node chat.mjs me.vault card > me.json` in a UTF-8 shell. The terminal prints the public card fingerprint. Exchange the JSON cards and independently verify each 64-character fingerprint in person or over a trusted call.
2. Save the other person's card as peer.json. Run `node chat.mjs me.vault pair peer.json VERIFIED_FINGERPRINT` on each side. Replace the last argument with the other person's verified fingerprint.
3. One person runs `node chat.mjs me.vault send`, types a short test message and ends input with Ctrl+D on Unix or Ctrl+Z then Enter on Windows. Input can echo on screen. Share the resulting packet ID separately.
4. Run `node chat.mjs me.vault read PACKET_ID` on the recipient's machine. Wait for KV propagation if the first read returns 404. Replies use the same commands in reverse. Start with one sender and wait for a reply before continuing.
5. After a network failure, `node chat.mjs me.vault retry` uploads the last encrypted packet again. A successful read advances the session. Replaying a read fails. Lost vaults require re-pairing both sides.

The client uses [Signal PQXDH](https://signal.org/docs/specifications/pqxdh/) through the official libsignal package. One signed Kyber prekey and one classical one-time prekey are generated per card. There is no prekey replenishment, automatic peer discovery, group protocol, multi-device support or interoperability claim with the Signal app. Never copy a live vault between devices or restore old ratchet state.

## 4. Money flow

For **stagenet only**, [wallet.mjs](private/wallet.mjs) accepts one JSON request on standard input when FISLEINN_STAGENET=1. It expects an isolated, dedicated stagenet wallet RPC at 127.0.0.1 port 38083. The adapter does not implement RPC credentials. Keep it in a single-user, isolated test environment with no other processes able to access the wallet. Never expose wallet RPC publicly.

- The issue action takes `{"action":"issue"}` and returns a new deposit subaddress and secret claim code. Only the intended recipient should hold the code.
- The sender deposits test coins to the address and communicates the transaction hash. Wait for unlock and at least ten confirmations.
- The recipient supplies `{"action":"confirm","claim":"…","tx":"…","address":"…"}` through the trusted local operator interface. This can broadcast a real **stagenet** transaction. Keep separate test funds for fees. Never retry a payout with an uncertain outcome.
- The claim code is a bearer credential. The local database stores its digest. There is no desktop wallet, external authenticated payment endpoint or live-wallet validation yet. Use synthetic tests by default.

The ledger reserves one incoming transaction for a recipient and allows a single transition from held to sending. A timeout leaves the claim in sending for manual reconciliation. Amounts use integer atomic units. Payment metadata in the test ledger is unencrypted. Do not deploy it. A real service needs authenticated recipient binding, unique deposit attribution, fee handling, reorg and refund policies, isolated wallet keys, abuse controls, reconciliation and a custody review. See [Monero Wallet RPC](https://docs.getmonero.org/rpc-library/wallet-rpc/).

## 5. Cloudflare and home servers

### Preview 3 operator options

- Launch the desktop app with `FISLEINN_PACKET_ORIGIN=https://packets.example.org` in its environment to route private messages, invitations and file chunks to your own Worker-compatible service. Use the exact origin without a path or trailing slash. Invalid settings fail without fallback. This is a process-wide preference, independent of the selected community. Restart the app after changing it. Both parties need the same service and compatible access keys. Never reuse a project key on another server.
- When deploying [the Worker](private/worker.mjs), provision `ACCESS_SHA256` as a secret containing comma-separated lowercase SHA-256 hex hashes of independent random group tokens. Use at least 32 random bytes per token encoded as hex, and hash the resulting ASCII token without a newline. Clients enter the original token. Each hash gets its own KV namespace. A malformed list fails closed. Removing a hash revokes that group's server access. Switching from legacy ACCESS mode hides old packets. Keep the old service available until pending transfers expire or are re-sent. Group members still share access. This repository change does not reconfigure an existing deployment.
- Set `FISLEINN_SEALED_ONLY=1` on a relay built from this revision and restart it to reject ordinary cleartext kind 9 and 40003 submissions at shared HTTP and WebSocket ingestion. Any value enables this option. Unset it for upstream compatibility. Older clients and agents can fail to send in this mode. Envelope validation cannot establish that the sender actually encrypted data. Other event kinds, external servers, calls, notifications, metadata and old history remain outside this check.

### Legacy single-group configuration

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

Inspect desktop/target/release/bundle. Check [native workflow runs](https://github.com/mcesamet/fisleinn.mcm/actions/workflows/native.yml) for current build status. The source ZIP contains no installers. Verify installation, upgrades, signature handling and desktop protocol registration before distribution. Nested upstream workflows are references only.

## 7. Local identity and privacy

Desktop startup generates a local public UUID in fisleinn-install-id under the app's local data folder. It is independent of the Buzz signing key. The private CLI requires no email. Desktop enrollment still follows the selected community's rules. Verified email linking and account recovery are outstanding.

Vault contents use scrypt and AES-256-GCM. Use full-disk encryption, a locked OS account and current system patches. Terminal output, process memory, environment variables, swap, backups and compromised endpoints can reveal secrets. The desktop retains upstream networking and permissions. No GrapheneOS-equivalent protection or independent audit is claimed.

## Licensing and contributions

The original repository license is in [LICENSE](LICENSE). Preserve [desktop notices](desktop/NOTICE.md) and both Apache licenses. The private package is AGPL-3.0-only and depends on libsignal. Review distribution obligations before bundling. Report security issues privately to the maintainer, omitting keys, private messages, wallet data and credentials. For public issues include platform, version, reproduction steps and sanitized logs.

[Support development on Buy Me a Coffee](https://buymeacoffee.com/mcmx)

## 8. Tor transport

For the private panel or CLI, start a local Tor SOCKS proxy on 127.0.0.1 port 9050 and select Use local Tor in the panel or set FISLEINN_TOR=1 in the CLI. SOCKS5 hostname resolution goes through the proxy. A proxy error does not trigger direct retry. The default Worker remains a regular HTTPS endpoint reached via a Tor exit. For an onion service in the CLI use a trusted HTTPS .onion origin implementing the same API with a valid certificate. No onion service is provisioned. A live test exchanged a synthetic encrypted packet with the Worker over a Tor circuit using SOCKS5h. The temporary test proxy was stopped afterward. Regular Buzz traffic and plugins are outside this setting.
