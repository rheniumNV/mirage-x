import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, it } from "node:test";

import { Document, compare, type Slot } from "@frdt/frdt";
import { UnitProp, generateUnitConfig } from "@mirage-x/core";

import {
  attachCore,
  attachFrame,
  attachInstallFrame,
  attachSimpleFrame,
} from "../src/feedback/attachCoreAndFrames.js";
import { attachUnits } from "../src/feedback/attachUnits.js";
import { readFeedback } from "../src/feedback/feedbackFile.js";
import {
  isDevelopmentValue,
  sanitizeFeedback,
} from "../src/feedback/sanitize.js";
import { STAGED_FEEDBACK, STAGED_META } from "../src/feedback/staging.js";
import {
  addValueVariable,
  allSlots,
  childNamed,
  importSlots,
  parentOf,
  referenceOf,
  requireChild,
  requireReference,
  setVariableValues,
  stringOf,
  str,
  bool,
} from "../src/frdt/util.js";
import { generateInstallFrame } from "../src/frame/installFrame/index.js";
import { generateSimpleFrame } from "../src/frame/simpleFrame/index.js";
import { generateClient, type GenerateFrame } from "../src/generateClient.js";
import { generateMirrorUnitFromFeedback } from "../src/unit/generateMirrorUnitFromFeedback.js";

const unit = (code: string) =>
  generateMirrorUnitFromFeedback({
    config: generateUnitConfig({
      code,
      propsConfig: { size: UnitProp.Float(1) },
    }),
  });

/** What a feedback saved from a running client looks like. */
const savedClient = (
  generateFrame: GenerateFrame = generateSimpleFrame,
): Document => {
  const doc = generateClient({
    appCode: "TestApp",
    hostCVPath: "",
    useSSLCVPath: "",
    cvOwnerId: "",
    fallbackHost: "localhost:3100",
    fallbackUseSSL: false,
    currentVersion: "1",
    hostAccessReason: { ja: "", en: "", ko: "" },
    resetOnSave: true,
    units: { Test: { Panel: unit("Test/Panel"), Other: unit("Test/Other") } },
    generateFrame,
  });
  // Saved from a local session (the bundled assets may already be clean).
  setVariableValues(doc, "Static.Web.Host", str("localhost:3100"));
  return doc;
};

const META = JSON.stringify({ id: "R-1", creationTime: "2026-01-01" });

const dirs: string[] = [];
const tempDir = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mirage-x-feedback-"));
  dirs.push(dir);
  return dir;
};
afterEach(() => {
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

/** A staging directory holding `doc` as the fetched feedback. */
const staged = (doc: Document) => {
  const dir = tempDir();
  fs.writeFileSync(path.join(dir, STAGED_FEEDBACK), doc.writeBrson());
  fs.writeFileSync(path.join(dir, STAGED_META), META);
  return dir;
};

const names = (slot: Slot) => slot.children().map((child) => child.name());

const variableValues = (doc: Document, name: string) =>
  allSlots(doc.root()).flatMap((slot) =>
    slot.components().flatMap((_, i) =>
      stringOf(slot.tryComponentValue(i, "VariableName")) === name
        ? [stringOf(slot.tryComponentValue(i, "Value"))]
        : [],
    ),
  );

describe("feedback attach", () => {
  it("attachCore keeps AppRoot/Main without ENV and units", () => {
    const input = staged(savedClient());
    const output = tempDir();
    attachCore({ inputPath: input, outputPath: output });

    const core = readFeedback(path.join(output, "ResFeedback.brson"));
    const root = core.root();
    assert.equal(root.name(), "AppRoot");
    assert.deepEqual(names(root), ["Main"]);
    const main = requireChild(root, "Main");
    assert.equal(childNamed(requireChild(main, "DV"), "ENV"), undefined);
    assert.deepEqual(names(requireChild(main, "Package")), []);
    // The local host is cleared on attach.
    assert.deepEqual(
      [...new Set(variableValues(core, "Static.Web.Host").filter((v) => v !== null))],
      [""],
    );
    // Pointed at the frame it was saved in, which is not part of the core.
    assert.equal(referenceOf(root, "Static.FrameRoot"), null);
    assert.equal(
      fs.readFileSync(path.join(output, "ResFeedbackMeta.json"), "utf-8"),
      META,
    );
  });

  it("attachSimpleFrame removes the core and ENV; other frames are skipped", () => {
    const input = staged(savedClient());
    const simple = tempDir();
    attachSimpleFrame({ inputPath: input, outputPath: simple });

    const frame = readFeedback(path.join(simple, "ResFeedback.brson"));
    const root = frame.root();
    assert.equal(root.name(), "TestApp");
    assert.equal(childNamed(requireChild(root, "DV"), "ENV"), undefined);
    const appRoot = frame.slotById(requireReference(root, "Static.AppRoot"));
    assert.equal(childNamed(appRoot, "Main"), undefined);

    const install = tempDir();
    attachInstallFrame({ inputPath: input, outputPath: install });
    assert.deepEqual(fs.readdirSync(install), []);
  });

  it("attachSimpleFrame keeps an ENV of another app placed before MirageX's", () => {
    const doc = savedClient();
    const dv = requireChild(doc.root(), "DV");
    const ours = dv.children().filter((child) => child.name() === "ENV");
    assert.equal(ours.length, 1);
    // Another app's ENV, then MirageX's again last (as placeCore leaves it).
    const foreign = doc.addSlot(dv, "ENV");
    addValueVariable(doc, foreign, "Env.AppCode", str("OtherApp"));
    doc.moveSlot(ours[0]!, doc.root());
    doc.moveSlot(ours[0]!, dv);
    const warnings: unknown[] = [];
    const original = console.warn;
    console.warn = (message: unknown) => warnings.push(message);
    const simple = tempDir();
    try {
      attachSimpleFrame({ inputPath: staged(doc), outputPath: simple });
    } finally {
      console.warn = original;
    }
    const frame = readFeedback(path.join(simple, "ResFeedback.brson"));
    const envs = requireChild(frame.root(), "DV")
      .children()
      .filter((child) => child.name() === "ENV");
    assert.equal(envs.length, 1);
    const appCode = envs[0]!.components().map((_, i) => ({
      name: stringOf(envs[0]!.tryComponentValue(i, "VariableName")),
      value: stringOf(envs[0]!.tryComponentValue(i, "Value")),
    }));
    assert.deepEqual(appCode, [{ name: "Env.AppCode", value: "OtherApp" }]);
    assert.ok(warnings.some((w) => String(w).includes("2 ENV slots")));
  });

  it("attachFrame takes a frame with its own FrameCode", () => {
    const doc = savedClient();
    setVariableValues(doc, "Static.FrameCode", str("Festa"));
    const input = staged(doc);

    const other = tempDir();
    assert.equal(
      attachFrame({ inputPath: input, outputPath: other, expectedFrameCode: "Simple" }),
      false,
    );
    assert.deepEqual(fs.readdirSync(other), []);

    const festa = tempDir();
    assert.equal(
      attachFrame({ inputPath: input, outputPath: festa, expectedFrameCode: "Festa" }),
      true,
    );
    const frame = readFeedback(path.join(festa, "ResFeedback.brson"));
    const root = frame.root();
    assert.equal(childNamed(requireChild(root, "DV"), "ENV"), undefined);
    const appRoot = frame.slotById(requireReference(root, "Static.AppRoot"));
    assert.equal(childNamed(appRoot, "Main"), undefined);
  });

  it("attachInstallFrame removes the core and ENV; other frames are skipped", () => {
    const input = staged(savedClient(generateInstallFrame));
    const install = tempDir();
    attachInstallFrame({ inputPath: input, outputPath: install });

    const frame = readFeedback(path.join(install, "ResFeedback.brson"));
    const root = frame.root();
    assert.equal(root.name(), "TestAppRoot");
    assert.equal(childNamed(requireChild(root, "DV"), "ENV"), undefined);
    const appRoot = frame.slotById(requireReference(root, "Static.AppRoot"));
    assert.equal(appRoot.name(), "AppRoot");
    assert.equal(childNamed(appRoot, "Main"), undefined);
    assert.ok(
      variableValues(frame, "Static.Web.Host").every((v) => v === null || v === ""),
    );

    const simple = tempDir();
    attachSimpleFrame({ inputPath: input, outputPath: simple });
    assert.deepEqual(fs.readdirSync(simple), []);
  });

  it("attachUnits writes the matching units, once", () => {
    const input = staged(savedClient());
    const unitsRoot = tempDir();
    for (const name of ["Panel", "Other", "Missing"]) {
      fs.mkdirSync(path.join(unitsRoot, "Test", name), { recursive: true });
    }

    attachUnits({ feedbackDir: input, unitsRoot, matchPattern: "Test/(Panel|Missing)" });
    const panelFile = path.join(unitsRoot, "Test/Panel/ResFeedback.brson");
    const panel = readFeedback(panelFile);
    assert.equal(panel.root().name(), "Test/Panel");
    assert.deepEqual(fs.readdirSync(path.join(unitsRoot, "Test/Other")), []);
    assert.deepEqual(fs.readdirSync(path.join(unitsRoot, "Test/Missing")), []);

    // The same feedback again: the file is left as it is.
    const before = fs.readFileSync(panelFile);
    fs.rmSync(path.join(unitsRoot, "Test/Panel/ResFeedbackMeta.json"));
    attachUnits({ feedbackDir: input, unitsRoot, matchPattern: "Test/Panel" });
    assert.ok(fs.readFileSync(panelFile).equals(before));
    assert.equal(
      fs.existsSync(path.join(unitsRoot, "Test/Panel/ResFeedbackMeta.json")),
      false,
    );

    // The attached unit builds again.
    const config = generateUnitConfig({
      code: "Test/Panel",
      propsConfig: { size: UnitProp.Float(1) },
    });
    assert.equal(
      generateMirrorUnitFromFeedback({ config, rawFeedback: panel }).root().name(),
      "Test/Panel",
    );
  });

  it("a feedback wrapped in a Holder gives the same parts", () => {
    const client = savedClient();
    const holder = Document.empty(
      "Holder",
      client.versionNumber(),
      client.featureFlags(),
    );
    importSlots(holder, holder.root(), [client.root()]);

    const plain = tempDir();
    const wrapped = tempDir();
    attachCore({ inputPath: staged(client), outputPath: plain });
    attachCore({ inputPath: staged(holder), outputPath: wrapped });
    assert.deepEqual(
      compare(
        readFeedback(path.join(plain, "ResFeedback.brson")),
        readFeedback(path.join(wrapped, "ResFeedback.brson")),
      ),
      [],
    );
  });

  it("parts are written with stable ids", () => {
    const write = () => {
      const output = tempDir();
      attachCore({ inputPath: staged(savedClient()), outputPath: output });
      return fs.readFileSync(path.join(output, "ResFeedback.brson"));
    };
    assert.ok(write().equals(write()));
  });
});

describe("sanitizeFeedback", () => {
  it("clears the local host and debug URLs", () => {
    const doc = savedClient();
    const ws = allSlots(doc.root()).find((slot) => slot.name() === "WS");
    assert.ok(ws);
    const client = ws.components().findIndex(({ typeName }) =>
      typeName === "[FrooxEngine]FrooxEngine.WebsocketClient",
    );
    ws.setComponentValue(client, "URL", str("ws://localhost:3100/"));
    ws.setComponentValue(client, "IsConnected", bool(true));

    assert.ok(variableValues(doc, "Static.Web.Host").includes("localhost:3100"));
    assert.ok(sanitizeFeedback(doc) > 0);

    for (const name of ["Static.Web.Host", "Env.Host.Fallback"]) {
      const values = variableValues(doc, name).filter((v) => v !== null);
      assert.ok(values.length > 0, name);
      assert.deepEqual([...new Set(values)], [""], name);
    }
    assert.deepEqual(ws.componentValue(client, "URL"), str(""));
    assert.deepEqual(ws.componentValue(client, "IsConnected"), bool(false));
    // Other values are left alone.
    assert.deepEqual(variableValues(doc, "Env.Version.Current"), ["1", "1"]);
  });

  it("keeps a production host (another app's, embedded in a frame)", () => {
    const doc = savedClient();
    // Only the string variables (other components share the name).
    const setHost = (name: string) =>
      setVariableValues(doc, name, str("app.example.com"), (slot) =>
        slot.components().some(
          ({ typeName }, i) =>
            typeName.endsWith("DynamicValueVariable<string>") &&
            stringOf(slot.tryComponentValue(i, "VariableName")) === name,
        ),
      );
    setHost("Static.Web.Host");
    setHost("Env.Host.Fallback");
    sanitizeFeedback(doc);
    for (const name of ["Static.Web.Host", "Env.Host.Fallback"]) {
      const values = variableValues(doc, name).filter((v) => v !== null);
      assert.ok(values.length > 0, name);
      assert.deepEqual([...new Set(values)], ["app.example.com"], name);
    }
  });

  it("disconnects a WebsocketClient on the LAN, keeps a production one", () => {
    const urlAfterSanitize = (url: string) => {
      const doc = savedClient();
      const ws = allSlots(doc.root()).find((slot) => slot.name() === "WS");
      assert.ok(ws);
      const client = ws.components().findIndex(({ typeName }) =>
        typeName === "[FrooxEngine]FrooxEngine.WebsocketClient",
      );
      ws.setComponentValue(client, "URL", str(url));
      ws.setComponentValue(client, "IsConnected", bool(true));
      sanitizeFeedback(doc);
      return [
        ws.componentValue(client, "URL"),
        ws.componentValue(client, "IsConnected"),
      ];
    };
    assert.deepEqual(urlAfterSanitize("wss://192.168.1.2:3100/"), [
      str(""),
      bool(false),
    ]);
    assert.deepEqual(urlAfterSanitize("wss://app.example.com/"), [
      str("wss://app.example.com/"),
      bool(true),
    ]);
  });

  it("clears a cloud variable's local fallback, keeps one that is not a host", () => {
    const fallbacksAfterSanitize = (value: string) => {
      const doc = savedClient();
      const drivers = allSlots(doc.root()).flatMap((slot) =>
        slot
          .components()
          .map(({ typeName }, i) => ({ slot, i, typeName }))
          .filter(({ typeName }) =>
            typeName.startsWith("[FrooxEngine]FrooxEngine.CloudValueVariableDriver<"),
          ),
      );
      assert.ok(drivers.length > 0);
      for (const { slot, i } of drivers) {
        slot.setComponentValue(i, "FallbackValue", str(value));
      }
      sanitizeFeedback(doc);
      return [
        ...new Set(
          drivers.map(({ slot, i }) =>
            stringOf(slot.componentValue(i, "FallbackValue")),
          ),
        ),
      ];
    };
    assert.deepEqual(fallbacksAfterSanitize("localhost:3100"), [""]);
    assert.deepEqual(fallbacksAfterSanitize("192.168.1.2"), [""]);
    assert.deepEqual(fallbacksAfterSanitize("app.example.com"), ["app.example.com"]);
    assert.deepEqual(fallbacksAfterSanitize("ws://mypc:3100/"), [""]);
    for (const text of ["Guest", "My App", "true", "42", "mypc", "10:30", "3:1"]) {
      assert.deepEqual(fallbacksAfterSanitize(text), [text], text);
    }
  });

  it("tells development values from production ones", () => {
    const development = [
      "localhost:3100",
      "LOCALHOST",
      "app.localhost:3000",
      "mypc.local:3100",
      "127.0.0.1:3100",
      "10.0.0.5",
      "172.16.1.2:80",
      "172.31.255.255",
      "192.168.1.20:3100",
      "169.254.1.1",
      "0.0.0.0:3100",
      "[::1]:3100",
      "http://app.example.com/",
      "ws://app.example.com/ws",
      "wss://localhost:3100/ws",
      "https://user@192.168.0.3:8443/",
      "HTTP://app.example.com/",
      "@ws://localhost:3100/",
      "  wss://localhost:3100  ",
      "desktop-abc:3100",
      "localhost.",
      "app.local.",
      "mypc.lan",
      "host.docker.internal",
      "nas.home.arpa",
      "100.64.0.1",
      "100.127.255.254",
      "::1",
      "[0:0:0:0:0:0:0:1]:3100",
      "[::]:3100",
      "[fe80::1]",
      "[fd12:3456::1]:3100",
      "[::ffff:127.0.0.1]:3100",
    ];
    const production = [
      "app.example.com",
      "app.example.com:443",
      "wss://app.example.com/ws",
      "https://app.example.com/",
      "172.32.0.1",
      "11.0.0.1",
      "192.169.0.1",
      "localhost.example.com",
      "https://app.example.com/?next=http://x",
      "wss://app.example.com/p?r=ws://",
      "100.63.0.1",
      "100.128.0.1",
      "10.0.0.256",
      "10..0.1",
      "0x0a.0.0.1",
      "[2001:db8::1]:443",
      "[::ffff:8.8.8.8]",
      "",
    ];
    for (const value of development) {
      assert.equal(isDevelopmentValue(value), true, value);
    }
    for (const value of production) {
      assert.equal(isDevelopmentValue(value), false, value);
    }
  });
});

describe("parentOf", () => {
  it("finds the parent from the tree, not from ParentReference", () => {
    const doc = Document.empty("Root", "2025.1.1", []);
    const a = doc.addSlot(doc.root(), "A");
    const b = doc.addSlot(a, "B");
    // A file saved by Resonite: ParentReference is not the parent's id.
    b.set("ParentReference", str("00004aa8-0000-0000-0000-000000000000"));
    assert.equal(parentOf(doc, b)?.id(), a.id());
    assert.equal(parentOf(doc, a)?.id(), doc.root().id());
    assert.equal(parentOf(doc, doc.root()), undefined);
  });
});
