import {
  UnitProp,
  generateUnitConfig,
  type getMainProps,
  type getMirrorProps,
  type getWebProps,
} from "@mirage-x/core";

/**
 * A text field. `onSubmit` is called with the text (a string) when the user confirms the input.
 * Its template is made in Resonite (see the example's README).
 */
const detail = {
  code: "Check/TextField",
  propsConfig: {
    placeholder: UnitProp.String(""),
    onSubmit: UnitProp.Function<[string]>(() => {}),
    preferredWidth: UnitProp.Float(-1),
    preferredHeight: UnitProp.Float(-1),
    flexibleWidth: UnitProp.Float(-1),
    flexibleHeight: UnitProp.Float(-1),
    active: UnitProp.Boolean(true),
  },
};

export type MainProps = getMainProps<typeof detail>;
export type MirrorProps = getMirrorProps<typeof detail>;
export type WebProps = getWebProps<typeof detail>;
export const unitConfig = generateUnitConfig(detail);
