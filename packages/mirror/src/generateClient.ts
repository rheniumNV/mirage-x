import { Document } from "@frdt/frdt";

import { assetPath } from "./assets.js";
import { readFeedback } from "./feedback/feedbackFile.js";
import {
  WARNING_PARTS_SHOWN,
  formatWarning,
  partVersions,
  typeVersionWarnings,
  type Part,
  type VersionSource,
} from "./frdt/versions.js";
import {
  addValueVariable,
  bool,
  importSlots,
  requireChild,
  str,
  type BoolValue,
  type StringValue,
} from "./frdt/util.js";

/** Units by category: `{ [category]: { [name]: unit } }`. */
export type MirrorUnits = {
  [category: string]: { [name: string]: Document };
};

/**
 * Builds the output from the core and ENV. The output must have the layout
 * `placeCore` makes: the root's `Static.AppRoot` pointing at the core root,
 * ENV in the root's `DV`, and the core's own ENV in `Main/DV` (`build` checks
 * this and finds MirageX's ENV there).
 */
export type GenerateFrame = (option: {
  appCode: string;
  /** The core with the units and its ENV in place. */
  core: Document;
  /** The ENV slot (a separate document) to place in the frame. */
  env: Document;
}) => Document;

export const generateClient = ({
  appCode,
  hostCVPath,
  useSSLCVPath,
  cvOwnerId,
  fallbackHost,
  fallbackUseSSL,
  currentVersion,
  hostAccessReason,
  units,
  generateFrame,
  developCode,
  resetOnSave,
  versionSource = "oldest",
}: {
  appCode: string;
  hostCVPath: string;
  useSSLCVPath: string;
  cvOwnerId: string;
  fallbackHost: string;
  fallbackUseSSL: boolean;
  currentVersion: string;
  hostAccessReason: {
    ja: string;
    en: string;
    ko: string;
  };
  developCode?: string | undefined;
  resetOnSave: boolean;
  units: MirrorUnits;
  generateFrame: GenerateFrame;
  /** Where the output's VersionNumber and FeatureFlags come from (default `"oldest"`). */
  versionSource?: VersionSource | undefined;
}): Document => {
  const core = readFeedback(assetPath("core/ResFeedback.brson"));

  const env = Document.empty(
    "ENV",
    core.versionNumber(),
    core.featureFlags(),
  );
  const envVariables: Array<[string, StringValue | BoolValue]> = [
    ["Env.Host.CVPath", str(hostCVPath)],
    ["Env.Host.Fallback", str(fallbackHost)],
    ["Env.UseSSL.CVPath", str(useSSLCVPath)],
    ["Env.CVOwnerID", str(cvOwnerId)],
    ["Env.UseSSL.Fallback", bool(fallbackUseSSL)],
    ["Env.Version.Current", str(currentVersion)],
    ["Env.AppCode", str(appCode)],
    ["Env._IsCompatibleWithGeneralHub", bool(true)],
    ["ENV.HostAccessReason.Ja", str(hostAccessReason.ja)],
    ["ENV.HostAccessReason.En", str(hostAccessReason.en)],
    ["ENV.HostAccessReason.Ko", str(hostAccessReason.ko)],
    ["ENV.DEVELOP_CODE", str(developCode ?? "")],
    ["ENV.ResetOnSave", bool(resetOnSave)],
  ];
  for (const [name, value] of envVariables) {
    addValueVariable(env, env.root(), name, value);
  }

  const main = requireChild(core.root(), "Main");
  const packageSlot = requireChild(main, "Package");
  for (const [category, categoryUnits] of Object.entries(units)) {
    const categorySlot = core.addSlot(packageSlot, category);
    for (const [name, unit] of Object.entries(categoryUnits)) {
      importSlots(core, categorySlot, [unit.root()], {
        label: `Unit ${category}/${name} (${unit.root().name()})`,
      });
    }
  }

  // ENV goes to Main/DV of the core as well as to the frame.
  importSlots(core, requireChild(main, "DV"), [env.root()], {
    label: "ENV (core)",
  });

  const output = generateFrame({ appCode, core, env });

  // The frame keeps its own version while the core and units are imported;
  // with "oldest", write the oldest part's instead.
  const imported: Part[] = [
    { label: "core", doc: core },
    ...Object.entries(units).flatMap(([category, categoryUnits]) =>
      Object.entries(categoryUnits).map(([name, doc]) => ({
        label: `${category}/${name}`,
        doc,
      })),
    ),
  ];
  // `output` still has the frame's version and flags here.
  const { versionNumber, featureFlags, warnings } = partVersions(
    [{ label: "frame", doc: output }, ...imported],
    versionSource,
  );
  // A warning names a few parts; MIRAGE_X_FULL_WARNINGS=1 names all of them.
  const full = /^(1|true)$/i.test(process.env.MIRAGE_X_FULL_WARNINGS ?? "");
  const all = [...warnings, ...typeVersionWarnings(output, imported)];
  for (const warning of all) {
    console.warn(formatWarning(warning, full));
  }
  if (!full && all.some((w) => w.parts.length > WARNING_PARTS_SHOWN + 1)) {
    console.warn("Set MIRAGE_X_FULL_WARNINGS=1 to list every part.");
  }
  output.setVersionNumber(versionNumber);
  output.setFeatureFlags(featureFlags);
  return output;
};
