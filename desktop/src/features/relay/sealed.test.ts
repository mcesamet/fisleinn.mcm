import { expect, it, afterEach, vi } from "vitest";
import { foldMessages } from "./fold";
import {
  openRoom,
  room,
  seal,
  setRoom,
  forgetRooms,
  requireSealed,
} from "./sealed";
import { uploadSealed, downloadSealed } from "./sealed-files";
import { attachmentMessage } from "./attachments";
import { createOutbox } from "./outbox";
import { getEventHash } from "nostr-tools";
import { createRelaySession } from "./session";
import { keypair, roster, metadata, signed } from "./testing";
import { rosterId, checkRoster } from "./sealed";
import type { RelayEvent } from "./events";
const sender = "a".repeat(64),
  peer = "b".repeat(64),
  channel = "chat";
const scope = "https://test.example:" + sender,
  other = "https://test.example:" + peer;
function unlock() {
  const key = crypto.getRandomValues(new Uint8Array(32));
  for (const id of [scope, other])
    setRoom(id, channel, { key: key.slice(), access: "", tor: false });
}
const template = {
  pubkey: sender,
  kind: 9,
  created_at: 1,
  content: "secret message",
  tags: [
    ["h", channel],
    ["p", peer],
  ],
};
afterEach(() => forgetRooms());
it("publishes a signed ciphertext through the original chat session, blocks membership drift", async () => {
  const viewer = keypair(),
    relay = keypair(),
    origin = "https://relay.example";
  const scope = origin + ":" + viewer.pubkey;
  const members = [viewer.pubkey, peer];
  const sent: RelayEvent[] = [];
  const owner = createRelaySession(
    {
      viewer: viewer.pubkey,
      relayAuthor: relay.pubkey,
      scope: origin,
      media: (url) => url,
      async query(filters) {
        return filters.some((f) => f.kinds?.includes(39002))
          ? [roster(relay, channel, members), metadata(relay, channel, "Test")]
          : [];
      },
      writer: {
        encryptedScope: scope,
        sign: async (template) => signed(viewer, template),
        publish: async (event) => {
          sent.push(event);
        },
      },
    },
    { outboxStorage: { load: () => [], save: () => {} } },
  );
  try {
    await owner.session.read([
      { kinds: [39002, 39000], "#d": [channel], limit: 10 },
    ]);
    const send = () => owner.session.messages.send(channel, "private test");
    expect(send).toThrow(/Unlock/);
    setRoom(scope, channel, {
      roster: rosterId(members),
      key: crypto.getRandomValues(new Uint8Array(32)),
      access: "",
      tor: false,
    });
    expect(() => checkRoster(scope, channel, [viewer.pubkey])).toThrow();
    expect(() => checkRoster(scope, channel, undefined)).toThrow();
    const id = send();
    await vi.waitFor(() => expect(sent.length).toBe(1));
    expect(sent[0]!.id).toBe(id);
    expect(sent[0]!.content).not.toContain("private test");
    expect(openRoom(scope, sent[0]!).content).toBe("private test");
  } finally {
    owner.dispose();
  }
});
it("encrypts before the ID, outbox and signature boundary", async () => {
  let signed = "";
  const { outbox } = createOutbox(
    sender,
    {
      encryptedScope: scope,
      sign: async (event) => {
        signed = JSON.stringify(event);
        throw Error("test");
      },
      publish: async () => {},
    },
    { load: () => [], save: () => {} },
  );
  const send = () =>
    outbox.send({ kind: 9, content: template.content, tags: template.tags });
  expect(send).toThrow(/Unlock/);
  unlock();
  const id = send();
  const wire = outbox.snapshot()[0]!.event;
  expect(getEventHash(wire)).toBe(id);
  expect(JSON.stringify(wire)).not.toContain(template.content);
  expect(JSON.stringify(wire)).not.toContain(peer);
  expect(openRoom(other, wire).content).toBe(template.content);
  expect(foldMessages(channel, peer, [wire])[0]?.sealed?.content).toBe(
    wire.content,
  );
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(signed).toContain("fisleinn.v1.");
  expect(signed).not.toContain(template.content);
});
it("rejects tampering, replay in a different context, wrong keys and plaintext", () => {
  unlock();
  for (const kind of [9, 40003]) {
    const e = { ...template, kind };
    const wire = { ...e, ...seal(scope, e) };
    requireSealed(wire);
    expect(() => requireSealed(e)).toThrow();
    expect(openRoom(other, wire).content).toEqual(template.content);
    for (const change of [
      { pubkey: peer },
      { created_at: 2 },
      { tags: [["h", "elsewhere"]] },
      { content: wire.content.slice(0, -6) + "AAAAAA" },
    ])
      expect(() => openRoom(other, { ...wire, ...change })).toThrow();
  }
  const wire = { ...template, ...seal(scope, template) };
  room(other, channel)!.key.fill(0);
  expect(() => openRoom(other, wire)).toThrow();
});
it("protects attachment bytes, file names and types and rejects corrupt blocks", async () => {
  unlock();
  const store = new Map<string, string>();
  const plain = "secret attachment data ".repeat(8000);
  const file = new File([plain], "private.txt", { type: "text/plain" });
  const upload = await uploadSealed(
    scope,
    channel,
    file,
    new AbortController().signal,
    undefined,
    async (_, req) => {
      if (!("body" in req)) throw Error();
      const id = String(store.size + 1).padStart(64, "0");
      store.set(id, req.body);
      return id;
    },
  );
  const message = attachmentMessage("", [upload]);
  const e = {
    ...template,
    content: message.content,
    tags: [["h", channel], ...message.tags],
  };
  const wire = { ...e, ...seal(scope, e) };
  expect(JSON.stringify(wire)).not.toMatch(
    /private.txt|text\/plain|secret attachment/,
  );
  expect(store.size).toBeGreaterThan(1);
  const descriptor = openRoom(other, wire).files[0]!;
  expect(descriptor.name).toBe(file.name);
  const load = () =>
    downloadSealed(
      other,
      channel,
      descriptor,
      async (_, req) => store.get("id" in req ? req.id : "")!,
    );
  expect(new TextDecoder().decode(await load())).toBe(plain);
  store.set(descriptor.root, store.values().next().value!);
  await expect(load()).rejects.toThrow();
});

it("rejects even matching snapshots when membership is unknown or excludes the sender", () => {
  for (const members of [undefined, [], [peer]]) {
    setRoom(scope, channel, {
      roster: rosterId(members),
      key: new Uint8Array(32),
      access: "",
      tor: false,
    });
    expect(() => checkRoster(scope, channel, members)).toThrow(/Unlock/);
  }
});
