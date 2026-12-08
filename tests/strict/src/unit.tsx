// Not run: `tsc` checks the README's patterns where a value may be undefined.
import { UnitProp, UnitRef, generateUnitConfig } from "@mirage-x/core";
import {
  type BuildConfig,
  generateMirrorUnitFromFeedback,
  readFeedbackIfExists,
} from "@mirage-x/mirror";
import {
  Logger,
  type MirageXServerConfig,
  generateMain,
  useMirrorRef,
} from "@mirage-x/server";

export const detail = {
  code: "Test/Label",
  propsConfig: {
    text: UnitProp.String(""),
    size: UnitProp.Float(1),
    align: UnitProp.EnumTextHorizontalAlignment("Left"),
    onPress: UnitProp.Function<[string, number]>(() => {}),
  },
  refsConfig: { target: UnitRef.Slot() },
  children: "multi",
} as const;
export const unitConfig = generateUnitConfig(detail);
export const Label = generateMain(unitConfig);

// The README's mirror.ts: readFeedbackIfExists may return undefined.
export const mirror = generateMirrorUnitFromFeedback({
  config: unitConfig,
  rawFeedback: readFeedbackIfExists(
    new URL("./ResFeedback.brson", import.meta.url),
  ),
});

// A prop (and a ref) that may be undefined: the Unit's default is used.
export const Card = (props: { text?: string; size?: number }) => {
  const ref = useMirrorRef();
  return (
    <Label
      text={props.text}
      size={props.size}
      targetRef={ref}
      rootSlotRef={undefined}
      align="Center"
      onPress={(_env, label, count) => label.length + count}
    >
      <Label text="child" rootSlotRef={ref} />
      {/* @ts-expect-error an Enum prop keeps its literal union */}
      <Label align="Nope" />
      {/* @ts-expect-error a Function prop keeps its parameter types */}
      <Label onPress={(_env, label: number) => label} />
    </Label>
  );
};

const env = process.env;

export const logger = new Logger({
  contextName: "test",
  logLevel: env["LOG_LEVEL"] === "debug" ? "debug" : undefined,
  extraInfo: undefined,
});
export const child = logger.generateChildLogger({
  contextName: "child",
  extraInfo: undefined,
});

export const auth: MirageXServerConfig["auth"] = {
  url: "https://example.com/auth",
  defaultAuthenticationToken: env["DEFAULT_TOKEN"],
};

export const buildConfig: Pick<
  BuildConfig,
  "developCode" | "resetOnSave" | "versionSource" | "hostAccessReason"
> = {
  developCode: env["DEVELOP_CODE"],
  resetOnSave: env["RESET_ON_SAVE"] ? true : undefined,
  versionSource: undefined,
  hostAccessReason: undefined,
};
