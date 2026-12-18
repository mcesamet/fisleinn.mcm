# Preview 3 security boundaries

This is test software. Use synthetic data. The installers are unsigned. Production deployment and mainnet payments remain out of scope for this preview.

| Area | What changed | Remaining risk |
| --- | --- | --- |
| Room keys | Desktop checks that the current sender appears in the known roster. Signed pairing cards and addressed invitations constrain future distribution. | The room still uses one shared key per roster. A return to a previous roster can recover an earlier key. No group ratchet, forward secrecy, cryptographic removal or automatic compromise recovery. Use a new room after membership changes or suspected exposure. |
| Setup | Optional local profile with review and restore paths. | Private vaults, separate passphrases, service credentials, packet IDs and manual room unlocks remain. |
| Identity | The local community key signs a domain-separated hash covering the account key and Signal card. Both parties must verify fingerprints independently. | No directory transparency, automated identity recovery or proof of personal identity. Old room keys cannot be recalled. |
| Cleartext | Optional shared relay ingress check and native composer guard. | Web clients, non-participating relays, auxiliary events, search, caches and history require separate review. The app cannot prevent a malicious member from copying data. |
| Hosting | Custom packet origin and optional independent group credentials. | The default service remains centralized. Members sharing a token can access known packet IDs in their group. No per-device authorization or guaranteed erasure. |
| Devices | One contact per private vault. | No replenishment service, device list, device removal or multi-device support. |
| Payments | No wallet or claim code is staged by the desktop packaging script. | The separate stagenet demonstration uses bearer claims. No production custody, authenticated payouts, reorg or refund policy, abuse controls or legal review. |
| Maintenance | Manifest-only dependency patches can be reproduced with vendor/verify.py. | Maintain upstream diffs, review unmaintained crates, retain upstream notices and review distribution obligations for MIT, Apache-2.0 and AGPL-3.0-only components before wider release. |

Run `npm test` in private, then `node stage-private.mjs` and `node smoke-private.mjs` in desktop. From private run `node bridge-live.mjs --offline` to test signed pairing, replay, misaddressed invitations and file transfer with a simulated packet service. The test uses generated identities and does not access the public Worker. Live operation, malicious servers and external cryptographic review remain separate requirements.
