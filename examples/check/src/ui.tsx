import { useMainRootContext } from "@mirage-x/server";
import { useEffect, useState, type ReactNode } from "react";

import { HStack, Label } from "./unit/main.js";

export type Color = [number, number, number, number];

export const colors = {
  background: [0.08, 0.09, 0.12, 1],
  row: [0.15, 0.17, 0.22, 1],
  box: [0.24, 0.27, 0.34, 1],
  accent: [0.2, 0.5, 0.95, 1],
  text: [1, 1, 1, 1],
  muted: [0.68, 0.72, 0.8, 1],
  red: [0.9, 0.25, 0.25, 1],
  green: [0.25, 0.8, 0.35, 1],
  blue: [0.25, 0.45, 0.95, 1],
  yellow: [0.95, 0.8, 0.2, 1],
} satisfies Record<string, Color>;

/**
 * Text in the language of the Resonite user who opened the object. `lang` is
 * a culture name such as `ja-JP`, so compare its language part.
 */
export const useT = () => {
  const { lang } = useMainRootContext();
  const japanese = lang.split("-")[0]?.toLowerCase() === "ja";
  return (ja: string, en: string) => (japanese ? ja : en);
};

/** A number that goes up by one every `ms` milliseconds, from 0. */
export const useTick = (ms: number) => {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), ms);
    return () => clearInterval(id);
  }, [ms]);
  return tick;
};

export const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export const clock = (date: Date) =>
  [date.getHours(), date.getMinutes(), date.getSeconds()]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");

/** A plain colored rectangle. */
export const Swatch = (props: { color: Color; width?: number }) => (
  <HStack color={props.color} preferredWidth={props.width ?? 72} />
);

/** Text that takes the remaining width of a row. */
export const Text = (props: {
  children: string;
  size?: number;
  color?: Color;
}) => (
  <Label
    content={props.children}
    size={props.size ?? 28}
    color={props.color ?? colors.text}
    flexibleWidth={1}
  />
);

/**
 * One check: its id and title on the left, the thing to look at in the middle
 * and what you should see on the right.
 */
export const CheckRow = (props: {
  id: string;
  title: string;
  expect: string;
  children: ReactNode;
}) => (
  <HStack
    color={colors.row}
    preferredHeight={88}
    padding={12}
    spacing={16}
  >
    <Label
      content={`${props.id}  ${props.title}`}
      size={26}
      preferredWidth={330}
    />
    <HStack spacing={12} padding={0} flexibleWidth={1}>
      {props.children}
    </HStack>
    <Label
      content={props.expect}
      size={20}
      color={colors.muted}
      preferredWidth={520}
    />
  </HStack>
);
