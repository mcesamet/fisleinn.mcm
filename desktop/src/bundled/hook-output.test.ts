import { expect, it } from "vitest";
import { nativeHookOutput, piHookOutput } from "./hook-output";

it("attributes native hook explanations without rewriting decisions or tool payloads", () => {
  const output = {
    decision: "block",
    reason: "Reply first",
    continue: false,
    stopReason: "Stop here",
    systemMessage: "Policy notice",
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: "deny",
      permissionDecisionReason: "Reply first",
      additionalContext: "Policy context",
      updatedInput: { reason: "literal argument", command: "echo hello" },
      decision: { behavior: "deny", message: "Permission denied" },
    },
  };
  const original = structuredClone(output);
  expect(nativeHookOutput(output, "berd-call")).toEqual({
    ...output,
    reason: "[fisleinn.mcm plugin: berd-call] Reply first",
    stopReason: "[fisleinn.mcm plugin: berd-call] Stop here",
    systemMessage: "[fisleinn.mcm plugin: berd-call] Policy notice",
    hookSpecificOutput: {
      ...output.hookSpecificOutput,
      permissionDecisionReason: "[fisleinn.mcm plugin: berd-call] Reply first",
      additionalContext: "[fisleinn.mcm plugin: berd-call] Policy context",
      decision: {
        behavior: "deny",
        message: "[fisleinn.mcm plugin: berd-call] Permission denied",
      },
    },
  });
  expect(output).toEqual(original);
  expect(nativeHookOutput({ decision: "block" }, "policy")).toEqual({
    decision: "block",
    reason: "[fisleinn.mcm plugin: policy]",
  });
  expect(
    nativeHookOutput(
      { hookSpecificOutput: { permissionDecision: "deny" } },
      "policy",
    ),
  ).toEqual({
    hookSpecificOutput: {
      permissionDecision: "deny",
      permissionDecisionReason: "[fisleinn.mcm plugin: policy]",
    },
  });
  expect(nativeHookOutput({ continue: false }, "policy")).toEqual({
    continue: false,
    stopReason: "[fisleinn.mcm plugin: policy]",
  });
  expect(nativeHookOutput({}, "policy")).toEqual({});
});

it("attributes Pi blocks and replacement output without changing arguments or image data", () => {
  expect(piHookOutput({ block: "Reply first" }, "berd-call")).toEqual({
    block: "[fisleinn.mcm plugin: berd-call] Reply first",
  });
  expect(piHookOutput({ block: "" }, "policy")).toEqual({
    block: "[fisleinn.mcm plugin: policy]",
  });
  const args = { arguments: { text: "literal text", block: "literal block" } };
  expect(piHookOutput(args, "policy")).toEqual(args);
  const output = {
    output: [
      { type: "text", text: "Replacement" },
      { type: "image", data: "bytes", mimeType: "image/png" },
    ],
    details: { text: "metadata" },
  };
  expect(piHookOutput(output, "policy")).toEqual({
    ...output,
    output: [{ type: "text", text: "[fisleinn.mcm plugin: policy]" }, ...output.output],
  });
  expect(piHookOutput(null, "policy")).toBeNull();
});
