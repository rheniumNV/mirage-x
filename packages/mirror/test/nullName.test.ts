import assert from "node:assert/strict";
import zlib from "node:zlib";
import { describe, it } from "node:test";

import { Document, type Slot } from "@frdt/frdt";
import { UnitProp, generateUnitConfig } from "@mirage-x/core";

import { generateMirrorUnitFromFeedback } from
  "../src/unit/generateMirrorUnitFromFeedback.js";

/**
 * frdt's `set` cannot write null, so set `Name.Data` to null in the BSON:
 * a brson file is a 9-byte FrDT header followed by Brotli-compressed BSON.
 * Only documents/arrays are parsed; other values are kept as raw bytes.
 */
type El = { t: number; name: string; doc?: El[]; raw?: Buffer };
/** The size of a value of each BSON type that is not a document. */
const SIZES: Record<number, (b: Buffer, o: number) => number> = {
  0x01: () => 8, // double
  0x02: (b, o) => 4 + b.readInt32LE(o), // string
  0x05: (b, o) => 5 + b.readInt32LE(o), // binary
  0x07: () => 12, // ObjectId
  0x08: () => 1, // bool
  0x09: () => 8, // datetime
  0x0a: () => 0, // null
  0x10: () => 4, // int32
  0x11: () => 8, // timestamp
  0x12: () => 8, // int64
  0x13: () => 16, // decimal128
};
const parse = (b: Buffer, o = 0): El[] => {
  const end = o + b.readInt32LE(o) - 1;
  const els: El[] = [];
  for (let p = o + 4; p < end; ) {
    const t = b[p++]!;
    const z = b.indexOf(0, p);
    const name = b.toString("utf8", p, z);
    p = z + 1;
    if (t === 0x03 || t === 0x04) {
      els.push({ t, name, doc: parse(b, p) });
      p += b.readInt32LE(p);
    } else {
      const size = SIZES[t];
      if (!size) throw new Error(`BSON type 0x${t.toString(16)}`);
      const n = size(b, p);
      els.push({ t, name, raw: b.subarray(p, p + n) });
      p += n;
    }
  }
  return els;
};
const serialize = (els: El[]): Buffer => {
  const body = Buffer.concat(
    els.map((e) =>
      Buffer.concat([
        Buffer.from([e.t]),
        Buffer.from(`${e.name}\0`),
        e.doc ? serialize(e.doc) : e.raw!,
      ]),
    ),
  );
  const head = Buffer.alloc(4);
  head.writeInt32LE(body.length + 5);
  return Buffer.concat([head, body, Buffer.from([0])]);
};
const field = (els: El[] | undefined, name: string) =>
  els?.find((e) => e.name === name);

const withNullName = (doc: Document, slot: Slot): Document => {
  const file: Buffer = doc.writeBrson();
  const els = parse(zlib.brotliDecompressSync(file.subarray(9)));
  const visit = (s: El[]): boolean => {
    if (field(s, "ID")?.raw?.toString("utf8", 4).startsWith(slot.id())) {
      const data = field(field(s, "Name")?.doc, "Data")!;
      data.t = 0x0a;
      data.raw = Buffer.alloc(0);
      return true;
    }
    return (field(s, "Children")?.doc ?? []).some((c) => visit(c.doc!));
  };
  assert.ok(visit(field(els, "Object")!.doc!), "slot not found");
  return Document.open(
    Buffer.concat([
      file.subarray(0, 9),
      zlib.brotliCompressSync(serialize(els)),
    ]),
  );
};

const config = generateUnitConfig({
  code: "Test/Host",
  propsConfig: { size: UnitProp.Float(1) },
});

describe("slots with a null Name", () => {
  it("are copied from the feedback (Resonite saves names as null)", () => {
    const feedback = generateMirrorUnitFromFeedback({ config });
    const ref = feedback.root().children().find((s) => s.name() === "Ref")!;
    // Beside Main under Ref, where the DV slots are told apart by name.
    const unnamed = feedback.addSlot(ref, "Unnamed");
    const reopened = withNullName(feedback, unnamed);

    // frdt 0.4 and earlier threw "slot has no Name" here.
    const unit = generateMirrorUnitFromFeedback({
      config,
      rawFeedback: reopened,
    });
    const nameState = reopened.slotById(unnamed.id()).readField("Name").state;
    assert.equal(nameState, "null");
    const copied = unit
      .root()
      .subtree()
      .filter((s) => s.readField("Name").state === "null");
    assert.equal(copied.length, 1);
    assert.equal(copied[0]!.name(), "");
  });
});
