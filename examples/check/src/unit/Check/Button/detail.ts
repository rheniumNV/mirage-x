import {
  UnitProp,
  generateUnitConfig,
  type getMainProps,
  type getMirrorProps,
  type getWebProps,
} from "@mirage-x/core";

/**
 * A button with a label. `onPress` is called with no arguments when it is pressed; while `enabled` is false it is not called.
 * Give it a size (`preferredWidth` or `flexibleWidth`): its template does not
 * pass the label's width up to the layout.
 * Its template is generated (see the example's README).
 */
const detail = {
  code: "Check/Button",
  propsConfig: {
    label: UnitProp.String(""),
    color: UnitProp.Color([0.25, 0.3, 0.4, 1]),
    textColor: UnitProp.Color([1, 1, 1, 1]),
    enabled: UnitProp.Boolean(true),
    onPress: UnitProp.Function<[]>(() => {}),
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
