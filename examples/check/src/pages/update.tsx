import { useMainRootContext } from "@mirage-x/server";
import { Suspense, use, useEffect } from "react";

import {
  Canvas,
  HStack,
  Label,
  PrimitiveImage,
  PrimitiveText,
  VStack,
} from "../unit/main.js";
import {
  CheckRow,
  Swatch,
  Text,
  clock,
  colors,
  sleep,
  useT,
  useTick,
  type Color,
} from "../ui.js";

const cycle: { name: [string, string]; color: Color }[] = [
  { name: ["赤", "red"], color: colors.red },
  { name: ["緑", "green"], color: colors.green },
  { name: ["青", "blue"], color: colors.blue },
];


// One promise per load, kept while it is shown (React's `use` needs the same
// promise on every render of a suspended component).
const loads = new Map<string, Promise<string>>();
const load = (key: string) => {
  let promise = loads.get(key);
  if (!promise) {
    promise = sleep(2000).then(() => clock(new Date()));
    loads.set(key, promise);
  }
  return promise;
};

const Loaded = (props: { promise: Promise<string> }) => {
  const t = useT();
  const loadedAt = use(props.promise);
  return (
    <Text color={colors.green}>{t(`読み込み完了（${loadedAt}）`, `Loaded (${loadedAt})`)}</Text>
  );
};

/** Restarts every 6 seconds: 2 seconds of fallback, then the content. */
const SuspenseCheck = () => {
  const t = useT();
  const { connectionId } = useMainRootContext();
  const round = useTick(6000);
  const key = `${connectionId}/${round}`;
  useEffect(() => () => void loads.delete(key), [key]);
  return (
    <Suspense
      key={key}
      fallback={<Text color={colors.yellow}>{t("読み込み中…", "Loading…")}</Text>}
    >
      <Loaded promise={load(key)} />
    </Suspense>
  );
};

/**
 * For check 2-7: a small panel right of the main one that turns (FloatQ),
 * moves up and down (Float3) and changes its width (Float2). It uses only the
 * PrimitiveUix units, whose templates ship with the example.
 */
export const MovingPanel = () => {
  const step = useTick(100);
  const angle = (step / 50) * Math.PI; // one turn in 10 s
  const phase = (step / 20) * Math.PI; // 4 s per up-and-down
  return (
    <Canvas
      size={[300 + 100 * Math.sin(phase), 200]}
      position={[1.05, 0.15 * Math.sin(phase), 0]}
      rotation={[0, Math.sin(angle / 2), 0, Math.cos(angle / 2)]}
    >
      <PrimitiveImage color={colors.accent}>
        <PrimitiveText
          content="2-7"
          size={64}
          color={[1, 1, 1, 1]}
          horizontalAlign="Center"
          verticalAlign="Middle"
        />
      </PrimitiveImage>
    </Canvas>
  );
};

/** Page 2: values that change by themselves, on timers. */
export const UpdatePage = () => {
  const t = useT();
  const second = useTick(1000);
  const twoSeconds = useTick(2000);
  const now = clock(new Date());
  const current = cycle[second % cycle.length]!;
  const count = twoSeconds % 6;
  const explicit = twoSeconds % 2 === 0;

  return (
    <VStack spacing={8} padding={0}>
      <CheckRow
        id="2-1"
        title={t("1 秒ごとの更新", "Update every second")}
        expect={t("時刻が 1 秒ずつ進む", "The time goes up by one second at a time")}
      >
        <Text size={40}>{now}</Text>
      </CheckRow>

      <CheckRow
        id="2-2"
        title={t("色の変化", "Changing color")}
        expect={t("四角の色と名前が 赤→緑→青 と 1 秒ごとに変わり、一致している", "Square and name go red, green, blue every second and match")}
      >
        <Swatch color={current.color} />
        <Text>{t(current.name[0], current.name[1])}</Text>
      </CheckRow>

      <CheckRow
        id="2-3"
        title={t("追加と削除", "Mount and unmount")}
        expect={t("黄色の「ここにある」が 2 秒ごとに出たり消えたりする", 'The yellow "here" appears and disappears every 2 seconds')}
      >
        <Label content="→" size={32} preferredWidth={60} />
        {explicit ? (
          <HStack color={colors.yellow} preferredWidth={220} padding={4}>
            <Label content={t("ここにある", "here")} size={28} color={[0, 0, 0, 1]} flexibleWidth={1} />
          </HStack>
        ) : null}
      </CheckRow>

      <CheckRow
        id="2-4"
        title={t("リストの増減", "Growing list")}
        expect={t("四角が 2 秒ごとに 1 つずつ増え、5 個の次は 0 個に戻る", "One more square every 2 s; after 5 it goes back to 0")}
      >
        <Label content={`${count}`} size={32} preferredWidth={60} />
        {Array.from({ length: count }, (_, i) => (
          <Swatch key={i} color={colors.accent} width={56} />
        ))}
      </CheckRow>

      <CheckRow
        id="2-5"
        title={t("値を undefined に戻す", "Back to undefined")}
        expect={t("2 秒ごとに「赤（指定）」と「白（既定値）」が入れ替わり、文字の色も赤と白になる", 'Every 2 s: "red (set)" in red, then "white (default)" in white')}
      >
        <Label
          content={explicit ? t("赤（指定）", "red (set)") : t("白（既定値）", "white (default)")}
          size={32}
          color={explicit ? colors.red : undefined}
          flexibleWidth={1}
        />
      </CheckRow>

      <CheckRow
        id="2-6"
        title="Suspense"
        expect={t("「読み込み中…」が 2 秒出て、「読み込み完了」に変わる（6 秒ごとに繰り返す）", '"Loading…" for 2 s, then "Loaded" (repeats every 6 s)')}
      >
        <SuspenseCheck />
      </CheckRow>

      <CheckRow
        id="2-7"
        title={t("回転と移動（ベクトル）", "Turning and moving (vectors)")}
        expect={t("右の青い「2-7」の板が回り、上下に動き、幅が変わる", 'The blue "2-7" panel on the right turns, moves up and down and changes width')}
      >
        <Text color={colors.muted}>{t("→ パネルの右", "→ right of the panel")}</Text>
      </CheckRow>
    </VStack>
  );
};
