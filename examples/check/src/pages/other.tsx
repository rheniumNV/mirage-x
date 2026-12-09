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
  const { connectionId, ownerId, ownerUser, lang, authentication } =
    useMainRootContext();
  return (
    <VStack spacing={8} padding={0}>
      <CheckRow
        id="4-1"
        title={t("接続したユーザー", "Connected user")}
        expect={t("自分のユーザー名・ID・接続ごとの接続 ID。名前が（取得中）のままなら取得の失敗", "Your name, id and connection id; a name stuck at (loading) means the lookup failed")}
      >
        <Text size={24}>{`${ownerUser?.username ?? t("（取得中）", "(loading)")} / ${ownerId} / ${connectionId.slice(0, 8)}`}</Text>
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
        expect={t("DEFAULT_AUTH_TOKEN を設定していれば「認証済み」、「解除」で「未認証」", 'With DEFAULT_AUTH_TOKEN set, "authenticated"; "Sign out" makes it "not authenticated"')}
      >
        <Text color={authentication ? colors.green : colors.muted}>
          {authentication ? t("認証済み", "authenticated") : t("未認証", "not authenticated")}
        </Text>
        {authentication ? (
          <Button
            label={t("解除", "Sign out")}
            preferredWidth={160}
            onPress={() => void authentication.clearAuth()}
          />
        ) : null}
      </CheckRow>

      <CheckRow
        id="4-4"
        title={t("ログ（useLogger）", "Logging (useLogger)")}
        expect={t("押すとサーバーのログに「check-4-4] check: button pressed 回数」", 'Each press logs "check-4-4] check: button pressed <count>"')}
      >
        <LogContext contextName="check-4-4">
          <LogButton />
        </LogContext>
      </CheckRow>

      <CheckRow
        id="4-5"
        title={t("Slot の参照（ref）", "Slot references (refs)")}
        expect={t("Inspector：下の 2 つの SlotTarget の target が SlotHost の root / anchor", "Inspector: the two SlotTargets below hold SlotHost's root / anchor in target")}
      >
        <Text color={colors.muted}>{t("Inspector で確認", "Check in the Inspector")}</Text>
      </CheckRow>
    </VStack>
  );
};
