import { LogContext, useLogger, useMainRootContext } from "@mirage-x/server";
import { useState } from "react";

import { Button, VStack } from "../unit/main.js";
import { CheckRow, Text, colors, useT } from "../ui.js";

const LogButton = () => {
  const t = useT();
  const logger = useLogger();
  const [count, setCount] = useState(0);
  return (
    <>
      <Button
        label={t("ログを出す", "Log")}
        preferredWidth={180}
        onPress={() => {
          const next = count + 1;
          setCount(next);
          logger.info("check: button pressed", String(next));
        }}
      />
      <Text>{t(`${count} 回`, `${count} times`)}</Text>
    </>
  );
};

/** Page 4: the connection, its user and the server side. */
export const OtherPage = () => {
  const t = useT();
  const { ownerId, ownerUser, lang, authentication } = useMainRootContext();
  return (
    <VStack spacing={8} padding={0}>
      <CheckRow
        id="4-1"
        title={t("接続したユーザー", "Connected user")}
        expect={t("自分のユーザー名と ID（名前は少し遅れて出る）", "Your user name and id (the name may take a moment)")}
      >
        <Text>{`${ownerUser?.username ?? t("（取得中）", "(loading)")} / ${ownerId}`}</Text>
      </CheckRow>

      <CheckRow
        id="4-2"
        title={t("言語", "Language")}
        expect={t("Resonite の言語が日本語なら日本語、それ以外は英語で表示される", "Japanese if Resonite is set to Japanese, English otherwise")}
      >
        <Text>{t(`日本語（${lang}）`, `English (${lang})`)}</Text>
      </CheckRow>

      <CheckRow
        id="4-3"
        title={t("認証", "Authentication")}
        expect={t("このサンプルの設定では「未認証」", 'With this example\'s config: "not authenticated"')}
      >
        <Text color={authentication ? colors.green : colors.muted}>
          {authentication ? t("認証済み", "authenticated") : t("未認証", "not authenticated")}
        </Text>
      </CheckRow>

      <CheckRow
        id="4-4"
        title={t("ログ（useLogger）", "Logging (useLogger)")}
        expect={t("押すとサーバーのログに [check-4-4] … check: button pressed と回数が出る", "Each press logs [check-4-4] … check: button pressed and the count on the server")}
      >
        <LogContext contextName="check-4-4">
          <LogButton />
        </LogContext>
      </CheckRow>

      <CheckRow
        id="4-5"
        title={t("Slot の参照（ref）", "Slot references (refs)")}
        expect={t("キャンバスの下の Ref のデモ（examples/basic と同じ）で、2 つの SlotTarget の Props.target に SlotHost の root と anchor が入っている", "In the ref demo below the canvas (as in examples/basic), the two SlotTargets' Props.target hold SlotHost's root and anchor")}
      >
        <Text color={colors.muted}>{t("Inspector で確認", "Check in the Inspector")}</Text>
      </CheckRow>
    </VStack>
  );
};
