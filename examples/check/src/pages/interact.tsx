import { useBoundCallback } from "@mirage-x/server";
import type { FunctionEnv } from "@mirage-x/core";
import { useCallback, useState } from "react";

import { Button, HStack, Label, Slider, TextField, VStack } from "../unit/main.js";
import { CheckRow, Swatch, Text, colors, sleep, useT } from "../ui.js";

const PressCount = () => {
  const t = useT();
  const [count, setCount] = useState(0);
  const [last, setLast] = useState<FunctionEnv>();
  return (
    <CheckRow
      id="3-1"
      title={t("ボタン", "Button")}
      expect={t("押すたびに回数が 1 増え、押した人の ID と言語が出る", "Each press adds 1 and shows the presser's id and language")}
    >
      <Button
        label={t("押す", "Press")}
        preferredWidth={180}
        onPress={(env) => {
          setCount((c) => c + 1);
          setLast(env);
        }}
      />
      <Text>
        {last
          ? t(`${count} 回 / ${last.userId}（${last.lang}）`, `${count} times / ${last.userId} (${last.lang})`)
          : t("まだ押されていない", "Not pressed yet")}
      </Text>
    </CheckRow>
  );
};

const EnabledToggle = () => {
  const t = useT();
  const [enabled, setEnabled] = useState(true);
  const [count, setCount] = useState(0);
  return (
    <CheckRow
      id="3-2"
      title={t("有効/無効", "Enabled")}
      expect={t("右のボタンは「有効」の間は押すと増え、「無効」の間は押せない（テンプレートの確認）", "The right button counts while enabled; it cannot be pressed while disabled (checks the template)")}
    >
      <Button
        label={t("切り替え", "Toggle")}
        preferredWidth={180}
        onPress={() => setEnabled((e) => !e)}
      />
      <Button
        label={enabled ? t("有効：押せる", "Enabled: press") : t("無効", "Disabled")}
        enabled={enabled}
        color={enabled ? colors.accent : colors.box}
        preferredWidth={240}
        onPress={() => setCount((c) => c + 1)}
      />
      <Text>{t(`${count} 回`, `${count} times`)}</Text>
    </CheckRow>
  );
};

const HandlerSwap = () => {
  const t = useT();
  const [plus, setPlus] = useState(true);
  const [value, setValue] = useState(0);
  const increment = useCallback(() => setValue((v) => v + 1), []);
  const decrement = useCallback(() => setValue((v) => v - 1), []);
  return (
    <CheckRow
      id="3-3"
      title={t("関数の差し替え", "Swapping the handler")}
      expect={t("「+1」のときは増え、「−1」に切り替えると減る", 'Goes up in "+1" mode and down after switching to "−1"')}
    >
      <Button
        label={plus ? t("モード：+1", "Mode: +1") : t("モード：−1", "Mode: −1")}
        preferredWidth={220}
        onPress={() => setPlus((p) => !p)}
      />
      <Button
        label={t("実行", "Run")}
        preferredWidth={160}
        onPress={plus ? increment : decrement}
      />
      <Text>{`${value}`}</Text>
    </CheckRow>
  );
};

const AsyncHandler = () => {
  const t = useT();
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [done, setDone] = useState(0);
  return (
    <CheckRow
      id="3-4"
      title={t("非同期の処理", "Async handler")}
      expect={t("押すと「処理中…」になり、1 秒後に「完了」と回数が出る", 'Shows "Working…", then after 1 s "Done" and the count')}
    >
      <Button
        label={t("開始", "Start")}
        preferredWidth={180}
        onPress={async () => {
          setState("busy");
          await sleep(1000);
          setDone((d) => d + 1);
          setState("done");
        }}
      />
      <Text color={state === "busy" ? colors.yellow : colors.text}>
        {state === "idle"
          ? t("未実行", "Not started")
          : state === "busy"
            ? t("処理中…", "Working…")
            : t(`完了（${done} 回目）`, `Done (#${done})`)}
      </Text>
    </CheckRow>
  );
};

const SliderCheck = () => {
  const t = useT();
  const [value, setValue] = useState(0.5);
  const width = 360;
  return (
    <CheckRow
      id="3-5"
      title={t("スライダー（数値の引数）", "Slider (number argument)")}
      expect={t("動かすと数値と青いバーの長さが追従する", "Moving it updates the number and the blue bar")}
    >
      <Slider value={0.5} preferredWidth={320} onChange={(_env, v) => setValue(v)} />
      <Label content={value.toFixed(2)} size={32} preferredWidth={100} />
      <HStack color={colors.box} preferredWidth={width} padding={0}>
        <Swatch color={colors.blue} width={Math.round(width * Math.min(Math.max(value, 0), 1))} />
      </HStack>
    </CheckRow>
  );
};

const TextFieldCheck = () => {
  const t = useT();
  const [text, setText] = useState<string>();
  return (
    <CheckRow
      id="3-6"
      title={t("テキスト入力（文字列の引数）", "Text field (string argument)")}
      expect={t("入力して確定すると、その文字が右に出る", "After you confirm, the text appears on the right")}
    >
      <TextField
        placeholder={t("ここに入力", "Type here")}
        preferredWidth={420}
        onSubmit={(_env, value) => setText(value)}
      />
      <Text>{text === undefined ? t("（未入力）", "(nothing yet)") : t(`「${text}」`, `"${text}"`)}</Text>
    </CheckRow>
  );
};

const Thrower = () => {
  const t = useT();
  return (
    <CheckRow
      id="3-7"
      title={t("エラーを投げる処理", "A handler that throws")}
      expect={t("押しても止まらず、他のボタンも動く。ログに check: intended error", "Nothing stops; other buttons still work. Logs check: intended error")}
    >
      <Button
        label={t("エラー", "Throw")}
        color={colors.red}
        preferredWidth={180}
        onPress={() => {
          throw new Error("check: intended error");
        }}
      />
    </CheckRow>
  );
};

const Choice = (props: { name: string; onSelect: (name: string) => void }) => {
  const onPress = useBoundCallback(props.onSelect, props.name);
  return <Button label={props.name} preferredWidth={100} onPress={onPress} />;
};

const BoundCallbacks = () => {
  const t = useT();
  const [selected, setSelected] = useState<string>();
  return (
    <CheckRow
      id="3-8"
      title={t("リストのボタン", "Buttons in a list")}
      expect={t("押したボタンの文字が「最後に押した」に出る", 'The button you pressed shows as "last pressed"')}
    >
      {["A", "B", "C"].map((name) => (
        <Choice key={name} name={name} onSelect={setSelected} />
      ))}
      <Text>{t(`最後に押した：${selected ?? "—"}`, `Last pressed: ${selected ?? "—"}`)}</Text>
    </CheckRow>
  );
};

/** Page 3: things you do in Resonite (needs the Check units' templates). */
export const InteractPage = () => (
  <VStack spacing={8} padding={0}>
    <PressCount />
    <EnabledToggle />
    <HandlerSwap />
    <AsyncHandler />
    <SliderCheck />
    <TextFieldCheck />
    <Thrower />
    <BoundCallbacks />
  </VStack>
);
