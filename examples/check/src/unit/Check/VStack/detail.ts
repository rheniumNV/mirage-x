import {
  UnitProp,
  generateUnitConfig,
  type getMainProps,
  type getMirrorProps,
  type getWebProps,
} from "@mirage-x/core";

/**
 * A vertical layout (VerticalLayout + Image for the background + LayoutElement).
 * Its template is made in Resonite (see the example's README).
 */
const detail = {
  code: "Check/VStack",
  propsConfig: {
    color: UnitProp.Color([0, 0, 0, 0]),
    spacing: UnitProp.Float(8),
    padding: UnitProp.Float(8),
    forceExpandWidth: UnitProp.Boolean(true),
    forceExpandHeight: UnitProp.Boolean(false),
    preferredWidth: UnitProp.Float(-1),
    preferredHeight: UnitProp.Float(-1),
    flexibleWidth: UnitProp.Float(-1),
    flexibleHeight: UnitProp.Float(-1),
    active: UnitProp.Boolean(true),
  },
  children: "multi" as const,
};

export type MainProps = getMainProps<typeof detail>;
export type MirrorProps = getMirrorProps<typeof detail>;
export type WebProps = getWebProps<typeof detail>;
export const unitConfig = generateUnitConfig(detail);
