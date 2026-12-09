import {
  UnitProp,
  generateUnitConfig,
  type getMainProps,
  type getMirrorProps,
  type getWebProps,
} from "@mirage-x/core";

/**
 * A slider from 0 to 1. `value` sets its position; `onChange` is called with the new value (a number) when the user moves it.
 * Its template is made in Resonite (see the example's README).
 */
const detail = {
  code: "Check/Slider",
  propsConfig: {
    value: UnitProp.Float(0),
    onChange: UnitProp.Function<[number]>(() => {}),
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
