import { HStack, Label, VStack } from "../unit/main.js";
import { CheckRow, Swatch, Text, colors, useT } from "../ui.js";

/** Page 1: props given once. Nothing changes on this page. */
export const DisplayPage = () => {
  const t = useT();
  return (
    <VStack spacing={8} padding={0}>
      <CheckRow
        id="1-1"
        title={t("文字列", "String")}
        expect={t("「こんにちは MirageX」と表示される", 'Shows "Hello MirageX"')}
      >
        <Text>{t("こんにちは MirageX", "Hello MirageX")}</Text>
      </CheckRow>

      <CheckRow
        id="1-2"
        title={t("色", "Color")}
        expect={t("左から 赤・緑・青 の四角", "Red, green, blue squares, left to right")}
      >
        <Swatch color={colors.red} />
        <Swatch color={colors.green} />
        <Swatch color={colors.blue} />
      </CheckRow>

      <CheckRow
        id="1-3"
        title={t("数値（文字の大きさ）", "Number (text size)")}
        expect={t("右に行くほど文字が大きい", "Each text is larger than the one to its left")}
      >
        <Label content="Aa 20" size={20} preferredWidth={140} />
        <Label content="Aa 32" size={32} preferredWidth={160} />
        <Label content="Aa 44" size={44} preferredWidth={200} />
      </CheckRow>

      <CheckRow
        id="1-4"
        title={t("列挙型（文字の寄せ）", "Enum (text alignment)")}
        expect={t("枠の中で 左寄せ・中央・右寄せ", "Left, centered and right in their boxes")}
      >
        {(["Left", "Center", "Right"] as const).map((align) => (
          <HStack key={align} color={colors.box} flexibleWidth={1} padding={4}>
            <Label content={align} size={24} horizontalAlign={align} flexibleWidth={1} />
          </HStack>
        ))}
      </CheckRow>

      <CheckRow
        id="1-5"
        title={t("真偽値（表示/非表示）", "Boolean (active)")}
        expect={t("「見える」だけが表示され、「見えない」は表示されない", 'Only "visible" shows; "hidden" does not')}
      >
        <Label content={t("見える", "visible")} size={28} preferredWidth={200} />
        <Label content={t("見えない", "hidden")} size={28} preferredWidth={200} active={false} />
      </CheckRow>

      <CheckRow
        id="1-6"
        title={t("入れ子", "Nesting")}
        expect={t("外から 青・緑・赤 の三重の枠", "Three nested boxes: blue, green, red from outside")}
      >
        <HStack color={colors.blue} padding={8} flexibleWidth={1}>
          <HStack color={colors.green} padding={8} flexibleWidth={1}>
            <HStack color={colors.red} padding={8} flexibleWidth={1} />
          </HStack>
        </HStack>
      </CheckRow>
    </VStack>
  );
};
