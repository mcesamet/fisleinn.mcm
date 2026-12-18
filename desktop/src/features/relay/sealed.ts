import { sha256 } from "@noble/hashes/sha2.js";
import { xchacha20poly1305 } from "@noble/ciphers/chacha.js";
import { splitPartition } from "./partition";

export type Room = {
  roster?: string;
  key: Uint8Array;
  access: string;
  tor: boolean;
};
export type Wire = {
  kind: number;
  content: string;
  pubkey: string;
  created_at: number;
  tags: readonly (readonly string[])[];
};
export type SealedFile = {
  name: string;
  type: string;
  size: number;
  root: string;
  file: string;
};
const rooms = new Map<string, Room>();
const listeners = new Set<() => void>();
let revision = 0;
export const subscribeRooms = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
export const roomRevision = () => revision;
export const context = (scope: string, channel: string) => {
  const part = splitPartition(scope);
  if (!part?.viewer || !part.communityOrigin || !channel)
    throw Error("Choose a community and conversation first.");
  return JSON.stringify(["fisleinn-room-1", part.communityOrigin, channel]);
};
const index = (scope: string, channel: string) =>
  JSON.stringify([scope, channel]);
export const room = (scope: string, channel: string) =>
  rooms.get(index(scope, channel));
export function setRoom(scope: string, channel: string, value?: Room) {
  const id = index(scope, channel);
  rooms.get(id)?.key.fill(0);
  if (value) rooms.set(id, value);
  else rooms.delete(id);
  revision++;
  for (const notify of listeners) notify();
}
export function forgetRooms(scope?: string) {
  if (scope) {
    for (const id of rooms.keys()) {
      const [owner, channel] = JSON.parse(id);
      if (owner === scope) setRoom(scope, channel);
    }
    return;
  }
  for (const entry of rooms.values()) entry.key.fill(0);
  rooms.clear();
  revision++;
  for (const notify of listeners) notify();
}
export const utf = (s: string) => new TextEncoder().encode(s);
export function encode(bytes: Uint8Array) {
  let str = "";
  for (let i = 0; i < bytes.length; i += 8192)
    str += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(str);
}
export const decode = (s: string) =>
  Uint8Array.from(atob(s), (v) => v.charCodeAt(0));
export const prefix = "fisleinn.v1.";
const channelOf = (e: Wire) => e.tags.find((t) => t[0] === "h")?.[1] ?? "";
const aad = (scope: string, e: Wire) =>
  utf(
    JSON.stringify([
      context(scope, channelOf(e)),
      e.pubkey,
      e.kind,
      e.created_at,
      e.tags,
    ]),
  );
export const rosterId = (members: readonly string[] | undefined) =>
  members
    ? encode(sha256(utf(JSON.stringify([...new Set(members)].sort()))))
    : "unknown";
export function checkRoster(
  scope: string,
  channel: string,
  members: readonly string[] | undefined,
) {
  const current = room(scope, channel);
  if (
    !members?.length ||
    !members.includes(splitPartition(scope)?.viewer ?? "") ||
    !current ||
    current.roster !== rosterId(members)
  )
    throw Error("Unlock a key for the current membership before sending.");
}
export const chatKind = (k: number) => k === 9 || k === 40003;
export function seal(scope: string, e: Wire) {
  const secret = room(scope, channelOf(e));
  if (!secret)
    throw Error("Unlock encryption for this conversation before sending.");
  if (splitPartition(scope)?.viewer !== e.pubkey)
    throw Error("Wrong sending identity");
  const tags = e.tags
    .filter(([name]) =>
      ["h", "e", "broadcast", "client-id", "ms"].includes(name ?? ""),
    )
    .map((t) => [...t]);
  if (tags.some((t) => t[0] === "e" && t[2]))
    throw Error("External thread references are not supported.");
  if (e.tags.some((t) => t[0] === "imeta"))
    throw Error("Reattach this file to encrypt it before sending.");
  const nonce = crypto.getRandomValues(new Uint8Array(24));
  const body = utf(JSON.stringify({ content: e.content, tags: e.tags }));
  const cipher = xchacha20poly1305(
    secret.key,
    nonce,
    aad(scope, { ...e, tags }),
  ).encrypt(body);
  return { content: prefix + encode(nonce) + encode(cipher), tags };
}
export function openRoom(scope: string, e: Wire) {
  const secret = room(scope, channelOf(e));
  if (!secret || !e.content.startsWith(prefix)) throw Error("Locked");
  const value = e.content.slice(prefix.length);
  const plain = xchacha20poly1305(
    secret.key,
    decode(value.slice(0, 32)),
    aad(scope, e),
  ).decrypt(decode(value.slice(32)));
  const result = JSON.parse(new TextDecoder().decode(plain)) as {
    content: string;
    tags: string[][];
  };
  if (typeof result.content !== "string" || !Array.isArray(result.tags))
    throw Error("Invalid envelope");
  const files = result.tags
    .filter((t) => t[0] === "fisleinn-file")
    .map((t) => JSON.parse(t[1]!) as SealedFile);
  for (const f of files) {
    if (
      !f ||
      typeof f.name !== "string" ||
      f.name.length > 512 ||
      typeof f.file !== "string" ||
      !/^[a-f0-9]{64}$/.test(f.root) ||
      !Number.isSafeInteger(f.size)
    )
      throw Error("Malformed file descriptor");
  }
  return { content: result.content, files };
}
export function requireSealed(e: Pick<Wire, "kind" | "content" | "tags">) {
  if (
    chatKind(e.kind) &&
    (!/^fisleinn\.v1\.[a-zA-Z0-9+/]{56,}={0,2}$/.test(e.content) ||
      e.tags.some(
        (t) => !["h", "e", "broadcast", "client-id", "ms"].includes(t[0] ?? ""),
      ))
  )
    throw Error(
      "Unencrypted message blocked. Recompose it with the conversation unlocked.",
    );
}
