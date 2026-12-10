import {
  UnitProp,
  generateUnitConfig,
  type getMainProps,
  type getMirrorProps,
  type getWebProps,
} from "@mirage-x/core";

/**
 * A row of buttons "Hello", "テスト" and `a "quote"`. Pressing one calls `onSelect` with its text.
 * Its template is generated (see the example's README).
 */
const detail = {
  code: "Check/TextChoice",
  propsConfig: {
    color: UnitProp.Color([0.25, 0.3, 0.4, 1]),
    onSelect: UnitProp.Function<[string]>(() => {}),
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
