import { mirror as Canvas } from "./PrimitiveUix/Canvas/mirror.js";
import { mirror as PrimitiveImage } from "./PrimitiveUix/PrimitiveImage/mirror.js";
import { mirror as PrimitiveText } from "./PrimitiveUix/PrimitiveText/mirror.js";
import { mirror as SlotHost } from "./Demo/SlotHost/mirror.js";
import { mirror as SlotTarget } from "./Demo/SlotTarget/mirror.js";
import { mirror as VStack } from "./Check/VStack/mirror.js";
import { mirror as HStack } from "./Check/HStack/mirror.js";
import { mirror as Label } from "./Check/Label/mirror.js";
import { mirror as Button } from "./Check/Button/mirror.js";
import { mirror as NumberChoice } from "./Check/NumberChoice/mirror.js";
import { mirror as TextChoice } from "./Check/TextChoice/mirror.js";

export const units = {
  PrimitiveUix: { Canvas, PrimitiveImage, PrimitiveText },
  Demo: { SlotHost, SlotTarget },
  Check: { VStack, HStack, Label, Button, NumberChoice, TextChoice },
};
