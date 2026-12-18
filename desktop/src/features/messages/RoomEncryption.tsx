import { useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { invoke, isTauri } from "@tauri-apps/api/core";
import {
  rosterId,
  room,
  roomRevision,
  subscribeRooms,
  setRoom,
  context,
  encode,
  decode,
  openRoom,
  type SealedFile,
} from "../relay/sealed";
import { splitPartition } from "../relay/partition";
import { downloadSealed } from "../relay/sealed-files";
import type { ChannelMessage } from "../relay/contracts";

export function RoomEncryption({
  scope,
  channel,
  members,
}: {
  scope: string;
  channel: string;
  members: readonly string[] | undefined;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [status, report] = useState("");
  const [pending, busy] = useState(false);
  useSyncExternalStore(subscribeRooms, roomRevision, roomRevision);
  if (!isTauri() || !channel) return null;
  const roster = rosterId(members);
  const current = room(scope, channel);
  const included = members?.includes(splitPartition(scope)?.viewer ?? "");
  const active = included && current?.roster === roster ? current : undefined;
  return (
    <>
      <button
        type="button"
        aria-label="Conversation encryption"
        title="Conversation encryption"
        onClick={() => modal.current?.showModal()}
      >
        {active ? "🔒" : "Unlock chat"}
      </button>
      {createPortal(
        <dialog
          ref={modal}
          className="private-chat"
          onClose={() => {
            modal.current?.querySelector("form")?.reset();
            report("");
          }}
        >
          <form
            autoComplete="off"
            onSubmit={async (event) => {
              event.preventDefault();
              event.stopPropagation();
              const action = (
                event.nativeEvent as SubmitEvent
              ).submitter?.getAttribute("value");
              if (!action || pending) return;
              const form = event.currentTarget;
              const data = Object.fromEntries(new FormData(form));
              const tor = data.tor === "on";
              const viewer = splitPartition(scope)?.viewer;
              const request = JSON.stringify({
                ...data,
                tor,
                action,
                viewer,
                members,
                context: JSON.stringify([
                  ...JSON.parse(context(scope, channel)),
                  roster,
                ]),
                ...(action === "shareRoom" && active
                  ? { key: encode(active.key) }
                  : {}),
              });
              busy(true);
              report("Working…");
              try {
                const reply = await invoke<{ key?: string; id?: string }>(
                  "private_chat",
                  { request },
                );
                if (!modal.current?.open) return;
                if (reply.key) {
                  setRoom(scope, channel, {
                    roster,
                    key: decode(reply.key),
                    access: String(data.access ?? ""),
                    tor,
                  });
                  modal.current.close();
                } else
                  report(
                    "Send this invitation ID to your verified contact: " +
                      reply.id,
                  );
              } catch {
                report(
                  "Could not complete the operation. Check the vault, packet ID and service key. Both contacts must pair signed cards from current members. Existing keys cannot be replaced.",
                );
              } finally {
                busy(false);
              }
            }}
          >
            <header>
              <strong>Conversation encryption</strong>
              <button type="button" onClick={() => modal.current?.close()}>
                Close
              </button>
            </header>
            <p>
              Use the vault paired in Private chat. Only one person creates the
              key. Everyone else accepts an invitation. A shared key grants
              access to previous messages. This room has no forward secrecy.
              Verify the contact’s pairing fingerprint and community identity
              separately before sharing. Calls and reactions are outside this
              lock.
            </p>
            {current && !active && (
              <p>
                Membership changed. Create a new key or accept a new invitation
                before sending.
              </p>
            )}
            <p>
              Encrypted files expire after 24 hours. Maximum size 8 MiB. Only
              share a key with a verified member of this conversation.
            </p>
            {!included && (
              <p role="alert">
                Wait for the member list. Only listed members can unlock this
                chat.
              </p>
            )}
            <fieldset disabled={pending || !included}>
              <label>
                Paired vault
                <input
                  name="profile"
                  defaultValue="personal"
                  required
                  pattern="[a-z0-9\-]{1,40}"
                />
              </label>
              <label>
                Vault passphrase
                <input
                  name="password"
                  type="password"
                  required
                  minLength={16}
                  autoComplete="new-password"
                />
              </label>
              <label>
                Packet service key for invitations and files
                <input name="access" type="password" autoComplete="off" />
              </label>
              <label>
                <input type="checkbox" name="tor" /> Route invitations and files
                via Tor
              </label>
              {active ? (
                <>
                  <button value="shareRoom">Invite paired contact</button>{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setRoom(scope, channel);
                      modal.current?.close();
                    }}
                  >
                    Lock conversation
                  </button>
                </>
              ) : (
                <>
                  <button value="unlockRoom">Unlock</button>{" "}
                  <button value="createRoom">Create key</button>
                  <label>
                    Invitation ID
                    <input name="id" spellCheck={false} />
                  </label>
                  <button value="acceptRoom">Accept invitation</button>
                </>
              )}
            </fieldset>
            <output>{status}</output>
          </form>
        </dialog>,
        document.body,
      )}
    </>
  );
}
export function useClearRow(
  row: ChannelMessage,
  scope?: string,
): ChannelMessage {
  useSyncExternalStore(subscribeRooms, roomRevision, roomRevision);
  if (!row.sealed) return row;
  try {
    if (!scope) throw Error();
    const { content, files } = openRoom(scope, row.sealed);
    const attachments =
      row.sealedOriginal && !files.length
        ? openRoom(scope, row.sealedOriginal).files
        : files;
    return { ...row, content, sealedFiles: attachments };
  } catch {
    return {
      ...row,
      content: "Encrypted message · Unlock this conversation to read it.",
    };
  }
}
export function EncryptedFile({
  file,
  scope,
  channel,
}: {
  file: SealedFile;
  scope: string;
  channel: string;
}) {
  const [state, set] = useState("");
  return (
    <button
      type="button"
      disabled={state === "Decrypting…"}
      onClick={async () => {
        set("Decrypting…");
        try {
          const bytes = await downloadSealed(scope, channel, file);
          const saved = await invoke<boolean>("save_sealed_file", bytes, {
            headers: { "x-buzz-file-name": encodeURIComponent(file.name) },
          });
          set(saved ? "Saved" : "");
        } catch {
          set("Unavailable or expired · Retry");
        }
      }}
    >
      📎 {file.name} · {state || "Download"}
    </button>
  );
}
