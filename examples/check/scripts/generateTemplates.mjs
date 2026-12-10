// Generates the templates (ResFeedback.brson) of the Check/* units, instead
// of making them in Resonite. It copies components from MirageX's bundled
// simple frame (its button, layouts and the ProtoFlux that a button press
// runs) and from the PrimitiveUix feedback, and wires them to the units'
// props. Run it from examples/check: `pnpm generate:templates`.
//
// frdt has no call for a field's id (which a DynamicField's TargetField
// names), so the ids are read from the written BSON.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { Document } from "@frdt/frdt";
import { deserialize, serialize } from "bson";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../../..");
const outRoot = path.resolve(here, "../src/unit");
/** A .brson is a 9-byte header and Brotli-compressed BSON. */
const readBson = (buf) => deserialize(zlib.brotliDecompressSync(buf.subarray(9)));
/** Fixed, so running the script again gives the same files. */
const META = { id: "generated", creationTime: "2026-12-10T00:00:00Z" };
const open = (p) => Document.open(fs.readFileSync(path.join(repo, p)));
const src = {
  text: open("examples/basic/src/unit/PrimitiveUix/PrimitiveText/ResFeedback.brson"),
  image: open("examples/basic/src/unit/PrimitiveUix/PrimitiveImage/ResFeedback.brson"),
  frame: open("packages/mirror/assets/frame/simpleFrame/ResFeedback.brson"),
  core: open("packages/mirror/assets/core/ResFeedback.brson"),
};

const S = (value) => ({ kind: "string", value });
const F = (value) => ({ kind: "float", value });
const B = (value) => ({ kind: "bool", value });

/** The one slot under `parent` (default: the root) with this name or id. */
const slotNamed = (doc, name, parent = doc.root()) => {
  const hits = parent.subtree().filter((x) => x.name() === name || x.id() === name);
  if (hits.length !== 1) throw new Error(`${hits.length} slots named ${name} under ${parent.name()}`);
  return hits[0];
};
const indexOf = (slot, re, nth = 0) => {
  const hits = slot.components().map((c, i) => [c, i]).filter(([c]) => re.test(c.typeName));
  if (!hits[nth]) throw new Error(`no ${re} on ${slot.name()}`);
  return hits[nth][1];
};

/** A unit under construction: the frdt document plus helpers. */
const makeUnit = (code) => {
  const doc = Document.empty(code, src.core.versionNumber(), src.core.featureFlags());
  const copy = (dst, srcSlot, indices) => {
    const r = doc.copyComponents(dst, srcSlot, indices);
    return r.indices.map((index, k) => ({ slot: dst, index, id: r.ids[k] }));
  };
  const set = (c, field, value) => c.slot.setComponentValue(c.index, field, value);

  const textRoot = src.text.root();
  const root = doc.root();
  copy(root, textRoot, [indexOf(textRoot, /DynamicVariableSpace/)]);
  const dv = doc.addSlot(root, "DV");
  const ref = doc.addSlot(root, "Ref");
  const [refVar] = copy(dv, slotNamed(src.text, "DV"), [0]);
  set(refVar, "VariableName", S("Static.Ref"));
  set(refVar, "Reference", S(ref.id()));
  copy(ref, slotNamed(src.text, "Ref"), [indexOf(slotNamed(src.text, "Ref"), /DynamicVariableSpace/)]);
  // The unit's visible root, named after the unit (as in the PrimitiveUix
  // templates), so it is easy to tell apart in the Inspector.
  const main = doc.addSlot(ref, code.split("/").pop());

  // DynamicField<T> templates from PrimitiveText's DV/Props, by type.
  const textProps = slotNamed(src.text, "DV/Props");
  const fieldType = {
    string: /DynamicField<string>/,
    float: /DynamicField<float>/,
    colorX: /DynamicField<colorX>/,
    bool: /DynamicField<bool>/,
    TextHorizontalAlignment: /TextHorizontalAlignment/,
    TextVerticalAlignment: /TextVerticalAlignment/,
  };
  /** Wiring done after the ids are known: [variable name, type, resolve target]. */
  const props = [];
  const extraFields = []; // more DynamicFields with an existing name (in the main slot)
  const after = []; // reference fixes that need field ids

  return {
    doc, root, ref, main, copy, set,
    prop: (name, type, target) => props.push({ name, type, target }),
    /** Another DynamicField with the same name, kept in the template. */
    syncedProp: (slot, name, type, target) => extraFields.push({ slot, name, type, target }),
    after: (fn) => after.push(fn),
    finish: () => {
      const dvStatic = doc.addSlot(ref, "DV/Static");
      const statics = copy(dvStatic, slotNamed(src.text, "DV/Static"), [0, 1, 2]);
      const pairs = [["Static.Root", ref.id()], ["Static.Main", main.id()], ["Static.ChildrenParent", main.id()]];
      pairs.forEach(([n, id], k) => { set(statics[k], "VariableName", S(n)); set(statics[k], "Reference", S(id)); });
      const dvProps = doc.addSlot(ref, "DV/Props");
      const made = props.map((p) => ({ ...p, c: copy(dvProps, textProps, [indexOf(textProps, fieldType[p.type])])[0] }));
      const madeExtra = extraFields.map((p) => ({ ...p, c: copy(p.slot, textProps, [indexOf(textProps, fieldType[p.type])])[0] }));
      // Field ids are not in frdt's API: read them from the written BSON.
      const ids = fieldIds(doc);
      for (const p of [...made, ...madeExtra]) {
        set(p.c, "VariableName", S(`Props.${p.name}`));
        set(p.c, "TargetField", S(p.target(ids)));
      }
      for (const fn of after) fn(ids);
      return doc;
    },
  };
};

/** `{ field(ownerId, name) }`: the id of a component's or slot's field. */
const fieldIds = (doc) => {
  const raw = readBson(Buffer.from(doc.writeBrson()));
  const map = new Map();
  const add = (ownerId, data) => {
    const fields = {};
    for (const [k, v] of Object.entries(data)) if (v && typeof v === "object" && "ID" in v) fields[k] = v.ID;
    map.set(ownerId, { fields, data });
  };
  const walk = (s) => {
    add(s.ID, s); // a slot's own fields, such as Active
    for (const c of s.Components.Data) add(c.Data.ID, c.Data);
    for (const c of s.Children ?? []) walk(c);
  };
  walk(raw.Object);
  return {
    field: (ownerId, name) => {
      const id = map.get(ownerId)?.fields[name];
      if (!id) throw new Error(`no field ${name} on ${ownerId}`);
      return id;
    },
  };
};

// Sources in the simple frame. The lookups fail when the frame changes shape.
const frame = src.frame;
// The "Update" panel of the frame's NotConnectedVisual (its first Canvas).
const updatePanel = slotNamed(frame, "UpdatePanel");
const frameButton = slotNamed(frame, "Button", updatePanel);
const frameButtonText = slotNamed(frame, "Text", frameButton);
const frameVL = slotNamed(frame, "Vertical layout", updatePanel);
const frameHL = slotNamed(frame, "Title layout", updatePanel);
// Any LayoutElement will do: its values are reset to -1 (unset).
const frameLayoutElement = frameHL.children().find((c) => c.name() === "Spacer");
// The ProtoFlux that the frame's update button runs when pressed.
const flux = slotNamed(frame, "Trigger.Button.Update");
const fluxChild = (name) => flux.children().find((c) => c.name() === name);
const fluxNamed = (pred) => flux.children().find(pred);
const imageMain = slotNamed(src.image, "PrimitiveImage");
const textMain = slotNamed(src.text, "PrimitiveText");

/** RectTransform + LayoutElement, with the layout props and `active`. */
const layoutProps = (u, slot) => {
  const [le] = u.copy(slot, frameLayoutElement, [indexOf(frameLayoutElement, /LayoutElement/)]);
  for (const f of ["MinWidth", "MinHeight", "PreferredWidth", "PreferredHeight", "FlexibleWidth", "FlexibleHeight"]) u.set(le, f, F(-1));
  u.prop("preferredWidth", "float", (ids) => ids.field(le.id, "PreferredWidth"));
  u.prop("preferredHeight", "float", (ids) => ids.field(le.id, "PreferredHeight"));
  u.prop("flexibleWidth", "float", (ids) => ids.field(le.id, "FlexibleWidth"));
  u.prop("flexibleHeight", "float", (ids) => ids.field(le.id, "FlexibleHeight"));
  u.prop("active", "bool", (ids) => ids.field(slot.id(), "Active"));
  return le;
};

const stack = (code, vertical) => {
  const u = makeUnit(code);
  const [image] = u.copy(u.main, imageMain, [indexOf(imageMain, /UIX\.Image/), indexOf(imageMain, /RectTransform/)]);
  const layoutSrc = vertical ? frameVL : frameHL;
  const [layout] = u.copy(u.main, layoutSrc, [indexOf(layoutSrc, vertical ? /VerticalLayout/ : /HorizontalLayout/)]);
  u.set(layout, "HorizontalAlign", S("Left"));
  u.set(layout, "VerticalAlign", S(vertical ? "Top" : "Middle"));
  layoutProps(u, u.main);
  u.prop("color", "colorX", (ids) => ids.field(image.id, "Tint"));
  u.prop("spacing", "float", (ids) => ids.field(layout.id, "Spacing"));
  u.prop("padding", "float", (ids) => ids.field(layout.id, "PaddingTop"));
  for (const side of ["PaddingRight", "PaddingBottom", "PaddingLeft"]) {
    u.syncedProp(u.main, "padding", "float", (ids) => ids.field(layout.id, side));
  }
  u.prop("forceExpandWidth", "bool", (ids) => ids.field(layout.id, "ForceExpandWidth"));
  u.prop("forceExpandHeight", "bool", (ids) => ids.field(layout.id, "ForceExpandHeight"));
  return u.finish();
};

const label = () => {
  const u = makeUnit("Check/Label");
  const [text] = u.copy(u.main, textMain, [indexOf(textMain, /UIX\.Text/), indexOf(textMain, /RectTransform/)]);
  layoutProps(u, u.main);
  u.prop("content", "string", (ids) => ids.field(text.id, "Content"));
  u.prop("size", "float", (ids) => ids.field(text.id, "Size"));
  u.prop("color", "colorX", (ids) => ids.field(text.id, "Color"));
  u.prop("horizontalAlign", "TextHorizontalAlignment", (ids) => ids.field(text.id, "HorizontalAlign"));
  u.prop("verticalAlign", "TextVerticalAlignment", (ids) => ids.field(text.id, "VerticalAlign"));
  return u.finish();
};

/**
 * A button that, when pressed, sends `Func.EmitInteractionEvent.SetArgs`
 * with `argsJson` and then `Func.EmitInteractionEvent.Trigger` with the
 * function id (the output of `fnNode`) to the core's call slot.
 */
const button = (u, parent, name, { labelText, argsJson, fnNodeId, fluxParent }) => {
  const slot = u.doc.addSlot(parent, name);
  const comps = u.copy(slot, frameButton, [
    indexOf(frameButton, /UIX\.Image/),
    indexOf(frameButton, /RectTransform/),
    indexOf(frameButton, /UIX\.Button/),
    indexOf(frameButton, /SmoothValue/),
    indexOf(frameButton, /HorizontalLayout/),
  ]);
  const [, , btn, , hl] = comps;
  for (const f of ["PaddingTop", "PaddingRight", "PaddingBottom", "PaddingLeft"]) u.set(hl, f, F(4));
  const textSlot = u.doc.addSlot(slot, "Text");
  const [text] = u.copy(textSlot, frameButtonText, [indexOf(frameButtonText, /UIX\.Text/), indexOf(frameButtonText, /RectTransform/)]);
  u.set(text, "Content", S(labelText));

  const f = u.doc.addSlot(fluxParent, `${name} Flux`);
  const node = (label, srcSlot) => {
    const s = u.doc.addSlot(f, label);
    return u.copy(s, srcSlot, srcSlot.components().map((_, i) => i));
  };
  const [events, globalRef] = node("Button Events", fluxChild("Button Events"));
  const triggerSrc = fluxNamed((c) => c.components().some((x) => /DynamicImpulseTriggerWithObject/.test(x.typeName)));
  const voiSrc = fluxNamed((c) => c.components().some((x) => /ValueObjectInput/.test(x.typeName)));
  const voi = (label, value) => { const [c] = node(label, voiSrc); u.set(c, "Value", S(value)); return c; };
  const [setArgs] = node("SetArgs", triggerSrc);
  const [trigger] = node("Trigger", triggerSrc);
  const setArgsTag = voi("SetArgs Tag", "Func.EmitInteractionEvent.SetArgs");
  const triggerTag = voi("Trigger Tag", "Func.EmitInteractionEvent.Trigger");
  const args = voi("Args", argsJson);

  u.set(globalRef, "Reference", S(btn.id));
  u.set(events, "Pressed", S(setArgs.id));
  for (const n of ["Pressing", "Released", "HoverEnter", "HoverStay", "HoverLeave"]) u.set(events, n, null);
  u.set(setArgs, "Tag", S(setArgsTag.id));
  u.set(setArgs, "Value", S(args.id));
  u.set(setArgs, "Next", S(trigger.id)); // TargetHierarchy: see fixCaller
  u.set(trigger, "Tag", S(triggerTag.id));
  u.set(trigger, "Value", S(fnNodeId));
  u.set(trigger, "Next", null);
  return { slot, btn, text };
};

/** The nodes shared by a unit's buttons: the call slot and the function id. */
const callNodes = (u) => {
  const fluxRoot = u.doc.addSlot(u.ref, "Flux");
  const callerSlot = u.doc.addSlot(fluxRoot, "Call Slot");
  const dvInput = fluxNamed((c) => c.name() === "DynamicVariableObjectInput`1");
  const [caller, varName] = u.copy(callerSlot, dvInput, dvInput.components().map((_, i) => i));
  u.set(varName, "Value", S("AppRoot/Static.System.Func.EmitInteractionEvent"));
  const fnSlot = u.doc.addSlot(fluxRoot, "Function Id");
  const voiSrc = fluxNamed((c) => c.components().some((x) => /ValueObjectInput/.test(x.typeName)));
  const [fn] = u.copy(fnSlot, voiSrc, [0]);
  u.set(fn, "Value", S(""));
  return { fluxRoot, caller, fn };
};

const buttonUnit = () => {
  const u = makeUnit("Check/Button");
  const { fluxRoot, caller, fn } = callNodes(u);
  // The main slot holds the size (RectTransform, LayoutElement); Body fills it.
  u.copy(u.main, imageMain, [indexOf(imageMain, /RectTransform/)]);
  const b = button(u, u.main, "Body", { labelText: "", argsJson: "[]", fnNodeId: fn.id, fluxParent: fluxRoot });
  layoutProps(u, u.main);
  u.prop("label", "string", (ids) => ids.field(b.text.id, "Content"));
  u.prop("textColor", "colorX", (ids) => ids.field(b.text.id, "Color"));
  u.prop("color", "colorX", (ids) => ids.field(b.btn.id, "BaseColor"));
  u.prop("enabled", "bool", (ids) => ids.field(b.btn.id, "Enabled"));
  u.prop("onPress", "string", (ids) => ids.field(fn.id, "Value"));
  u.after((ids) => fixCaller(u, ids, caller));
  return u.finish();
};

/** A row of buttons; each calls the function with its own constant argument. */
const choiceUnit = (code, choices) => {
  const u = makeUnit(code);
  const { fluxRoot, caller, fn } = callNodes(u);
  u.copy(u.main, imageMain, [indexOf(imageMain, /RectTransform/)]);
  const [hl] = u.copy(u.main, frameHL, [indexOf(frameHL, /HorizontalLayout/)]);
  for (const f of ["PaddingTop", "PaddingRight", "PaddingBottom", "PaddingLeft"]) u.set(hl, f, F(0));
  u.set(hl, "Spacing", F(8));
  u.set(hl, "ForceExpandWidth", B(true));
  u.set(hl, "ForceExpandHeight", B(true));
  u.set(hl, "HorizontalAlign", S("Left"));
  u.set(hl, "VerticalAlign", S("Middle"));
  layoutProps(u, u.main);
  const buttons = choices.map(([labelText, argsJson], k) =>
    button(u, u.main, `Choice ${k}`, { labelText, argsJson, fnNodeId: fn.id, fluxParent: fluxRoot }),
  );
  u.prop("onSelect", "string", (ids) => ids.field(fn.id, "Value"));
  // One color for every button: the first through DV/Props, the others
  // through DynamicFields of the same name (they share the value).
  buttons.forEach((b, k) => {
    const target = (ids) => ids.field(b.btn.id, "BaseColor");
    if (k === 0) u.prop("color", "colorX", target);
    else u.syncedProp(b.slot, "color", "colorX", target);
  });
  u.after((ids) => fixCaller(u, ids, caller));
  return u.finish();
};

/** Point every trigger's TargetHierarchy at the call slot node's output. */
const fixCaller = (u, ids, caller) => {
  const out = ids.field(caller.id, "Value");
  for (const s of u.ref.subtree()) {
    s.components().forEach((c, i) => {
      if (/DynamicImpulseTriggerWithObject/.test(c.typeName)) s.setComponentValue(i, "TargetHierarchy", S(out));
    });
  }
};

const units = {
  "Check/VStack": () => stack("Check/VStack", true),
  "Check/HStack": () => stack("Check/HStack", false),
  "Check/Label": label,
  "Check/Button": buttonUnit,
  "Check/NumberChoice": () => choiceUnit("Check/NumberChoice", [0, 0.25, 0.5, 0.75, 1].map((n) => [String(n), JSON.stringify([n])])),
  "Check/TextChoice": () => choiceUnit("Check/TextChoice", ["Hello", "テスト", 'a "quote"'].map((t) => [t, JSON.stringify([t])])),
};

/**
 * Fixes on the written file that frdt has no call for:
 * - Every copy of a button brought its own assets (sprite, fonts, material).
 *   Keep one of each identical asset and point the references at it.
 * - `copyComponents` and `renumberIds` keep the legacy `*-ID` entries, so the
 *   copies share them (and share them with the frame in the output). Give
 *   each one its own value, in a range the saved files do not use.
 */
const usedPrefixes = new Set();
const postProcess = (bytes, code) => {
  const header = bytes.subarray(0, 9);
  const doc = deserialize(zlib.brotliDecompressSync(bytes.subarray(9)), { promoteValues: false });
  const isRef = (v) => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);

  // In UIX only the backmost Image of a canvas needs a material. With the
  // materials copied from the sources, overlapping Images Z-fight, so drop
  // them (the app puts a PrimitiveImage, which has one, at the back). Texts
  // keep theirs, which they need.
  const typeName = (c) => doc.Types[Number(c.Type.value ?? c.Type)];
  const stripImageMaterials = (slot) => {
    for (const c of slot.Components.Data) {
      const field = (name) => {
        if (!c.Data[name]) throw new Error(`${code}: ${typeName(c)} on ${slot.Name.Data} has no ${name}`);
        return c.Data[name];
      };
      if (/FrooxEngine\.UIX\.Image$/.test(typeName(c))) field("Material").Data = null;
    }
    for (const child of slot.Children ?? []) stripImageMaterials(child);
  };
  stripImageMaterials(doc.Object);

  // Identical assets: same type and data once ids are left out and asset
  // references are replaced by the signature of what they point at.
  const assets = doc.Assets;
  const byId = new Map(assets.map((a) => [a.Data.ID, a]));
  const sigs = new Map();
  const sig = (a) => {
    if (!sigs.has(a.Data.ID)) {
      const norm = (v, key) => {
        if (key === "ID" || key === "persistent-ID" || (key && key.endsWith("-ID"))) return undefined;
        if (isRef(v) && byId.has(v)) return `asset:${sig(byId.get(v))}`;
        if (v && typeof v === "object" && !Array.isArray(v) && v._bsontype) return JSON.stringify(v);
        if (Array.isArray(v)) return v.map((x) => norm(x));
        if (v && typeof v === "object") return Object.fromEntries(Object.keys(v).sort().map((k) => [k, norm(v[k], k)]));
        return v;
      };
      sigs.set(a.Data.ID, JSON.stringify([String(a.Type), norm(a.Data)]));
    }
    return sigs.get(a.Data.ID);
  };
  const kept = new Map(); // signature -> asset id
  const replace = new Map(); // dropped asset id -> kept asset id
  for (const a of assets) {
    const s = sig(a);
    if (kept.has(s)) replace.set(a.Data.ID, kept.get(s));
    else kept.set(s, a.Data.ID);
  }
  doc.Assets = assets.filter((a) => !replace.has(a.Data.ID));

  // Rewrite references and legacy ids everywhere.
  let n = 0;
  const prefix = (code.split("").reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 0xefff) + 0x1000;
  if (usedPrefixes.has(prefix)) throw new Error(`${code}: legacy id prefix ${prefix.toString(16)} is taken`);
  usedPrefixes.add(prefix);
  const legacyId = () => {
    if (n > 0xffff) throw new Error(`${code}: too many legacy ids`);
    return `${prefix.toString(16)}${(n++).toString(16).padStart(4, "0")}-0000-0000-0000-000000000000`;
  };
  const walk = (o) => {
    if (Array.isArray(o)) return o.forEach((x, i) => { if (isRef(x) && replace.has(x)) o[i] = replace.get(x); else walk(x); });
    if (!o || typeof o !== "object" || o._bsontype) return;
    for (const [k, v] of Object.entries(o)) {
      // Not the (already unique) persistent ids of components and slots.
      if (!/^persistent-ID$/i.test(k) && k.endsWith("-ID") && typeof v === "string") o[k] = legacyId();
      else if (isRef(v) && replace.has(v) && k !== "ID") o[k] = replace.get(v);
      else walk(v);
    }
  };
  walk(doc.Object);
  walk(doc.Assets);

  // Drop every asset nothing refers to any more (now: the Images' materials).
  for (;;) {
    const used = new Set();
    // Every id-like string except the `ID`s that define something.
    const collect = (o) => {
      if (Array.isArray(o)) return o.forEach((x) => (isRef(x) ? used.add(x) : collect(x)));
      if (!o || typeof o !== "object" || o._bsontype) return;
      for (const [k, v] of Object.entries(o)) if (k !== "ID" && isRef(v)) used.add(v); else collect(v);
    };
    collect(doc.Object);
    for (const a of doc.Assets) collect(a.Data);
    const before = doc.Assets.length;
    doc.Assets = doc.Assets.filter((a) => used.has(a.Data.ID));
    if (doc.Assets.length === before) break;
  }
  const out = Buffer.concat([header, zlib.brotliCompressSync(serialize(doc))]);
  Document.open(out); // still a document frdt reads
  return out;
};

for (const [code, build] of Object.entries(units)) {
  const doc = build();
  // Fixed ids, so running the script again gives the same files.
  doc.renumberIds(1);
  const dir = path.join(outRoot, code);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "ResFeedback.brson"), postProcess(Buffer.from(doc.writeBrson()), code));
  fs.writeFileSync(
    path.join(dir, "ResFeedbackMeta.json"),
    `${JSON.stringify(META)}\n`,
  );
  console.log(code, doc.slotCount(), "slots", doc.componentCount(), "components");
}
