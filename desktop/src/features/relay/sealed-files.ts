import { invoke } from "@tauri-apps/api/core";
import { xchacha20poly1305 } from "@noble/ciphers/chacha.js";
import {
  context,
  decode,
  encode,
  room,
  utf,
  type Room,
  type SealedFile,
} from "./sealed";
import { splitPartition } from "./partition";
import type { UploadedAttachment, UploadProgress } from "./attachments";

const block = 60000,
  limit = 8 * 1024 * 1024;
type Transfer = (
  options: Room,
  packet: { id: string } | { body: string },
) => Promise<string>;
async function transfer(
  { access, tor }: Room,
  packet: Parameters<Transfer>[1],
) {
  if (!access || access.length < 40)
    throw Error("Enter the packet service key for encrypted files.");
  return invoke<string>("private_chat", {
    request: JSON.stringify({ action: "file", access, tor, ...packet }),
  });
}
function bytesFor(
  scope: string,
  channel: string,
  file: string,
  size: number,
  i: number,
) {
  return utf(
    JSON.stringify(["file-v1", context(scope, channel), file, size, i]),
  );
}
export async function uploadSealed(
  scope: string,
  channel: string,
  file: File,
  signal: AbortSignal,
  progress?: UploadProgress,
  send: Transfer = transfer,
): Promise<UploadedAttachment> {
  const current = room(scope, channel);
  if (!current) throw Error("Unlock encryption before attaching files.");
  if (!file.size || file.size > limit)
    throw Error("Encrypted files must be 1 byte to 8 MiB.");
  const id = crypto.randomUUID();
  let root = "0".repeat(64);
  // A backwards authenticated chain avoids leaking a manifest or a file name.
  for (let i = Math.ceil(file.size / block) - 1; i >= 0; i--) {
    signal.throwIfAborted();
    if (room(scope, channel) !== current) throw Error("Conversation locked");
    const part = new Uint8Array(
      await file.slice(i * block, (i + 1) * block).arrayBuffer(),
    );
    const nonce = crypto.getRandomValues(new Uint8Array(24));
    const data = new Uint8Array(64 + part.length);
    data.set(utf(root));
    data.set(part, 64);
    const cipher = xchacha20poly1305(
      current.key,
      nonce,
      bytesFor(scope, channel, id, file.size, i),
    ).encrypt(data);
    root = await send(current, { body: encode(nonce) + encode(cipher) });
    if (!/^[a-f0-9]{64}$/.test(root)) throw Error("Invalid file receipt");
    progress?.(file.size - i * block, file.size);
  }
  signal.throwIfAborted();
  const sealed = {
    root,
    name: file.name,
    size: file.size,
    type: file.type || "application/octet-stream",
    file: id,
  };
  return {
    name: sealed.name,
    size: file.size,
    type: sealed.type,
    sha256: root,
    sealed,
    url: splitPartition(scope)!.communityOrigin + "/media/" + root,
  };
}
export async function downloadSealed(
  scope: string,
  channel: string,
  file: SealedFile,
  read: Transfer = transfer,
) {
  const current = room(scope, channel);
  if (
    !current ||
    !Number.isSafeInteger(file.size) ||
    file.size < 1 ||
    file.size > limit
  )
    throw Error("Invalid file or locked conversation");
  const result = new Uint8Array(file.size);
  let root = file.root;
  for (let i = 0; i * block < file.size; i++) {
    if (!/^[a-f0-9]{64}$/.test(root) || room(scope, channel) !== current)
      throw Error("Invalid link");
    const body = await read(current, { id: root });
    const data = xchacha20poly1305(
      current.key,
      decode(body.slice(0, 32)),
      bytesFor(scope, channel, file.file, file.size, i),
    ).decrypt(decode(body.slice(32)));
    if (data.length !== 64 + Math.min(block, file.size - i * block))
      throw Error("Invalid length");
    root = new TextDecoder().decode(data.subarray(0, 64));
    result.set(data.subarray(64), i * block);
  }
  if (root !== "0".repeat(64) || room(scope, channel) !== current)
    throw Error("Incomplete file");
  return result;
}
