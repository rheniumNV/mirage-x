import { version } from "@mirage-x/core";
import { useMainRootContext, useMirrorRef } from "@mirage-x/server";
import { useState } from "react";

import { DisplayPage } from "./pages/display.js";
import { InteractPage } from "./pages/interact.js";
import { OtherPage } from "./pages/other.js";
import { MovingPanel, UpdatePage } from "./pages/update.js";
import { clock, colors, useT, useTick } from "./ui.js";
import {
  Button,
  Canvas,
  HStack,
  Label,
  PrimitiveImage,
  PrimitiveText,
  SlotHost,
  SlotTarget,
  VStack,
} from "./unit/main.js";

const pages = [
  { title: ["1 表示", "1 Display"], Page: DisplayPage },
  { title: ["2 更新", "2 Updates"], Page: UpdatePage },
  { title: ["3 操作", "3 Interaction"], Page: InteractPage },
  { title: ["4 その他", "4 Other"], Page: OtherPage },
] as const;

/**
 * Uses only the PrimitiveUix units (templates made in Resonite), so it shows
 * the connection works even if the generated Check templates do not.
 */
const StatusBar = (props: { page: number }) => {
  const t = useT();
  const { lang } = useMainRootContext();
  useTick(1000);
  const text = t(
    `MirageX 動作確認 v${version}　接続中 ${clock(new Date())}　言語 ${lang}　ページ ${props.page + 1}/${pages.length}`,
    `MirageX check v${version}   connected ${clock(new Date())}   lang ${lang}   page ${props.page + 1}/${pages.length}`,
  );
  return (
    <Canvas size={[1600, 90]} position={[0, 0.7, 0]}>
      <PrimitiveImage color={colors.accent}>
        <PrimitiveText
          content={text}
          size={40}
          color={[1, 1, 1, 1]}
          horizontalAlign="Center"
          verticalAlign="Middle"
        />
      </PrimitiveImage>
    </Canvas>
  );
};

export const App = () => {
  const t = useT();
  const [page, setPage] = useState(0);
  const rootSlotRef = useMirrorRef();
  const anchorRef = useMirrorRef();
  const { Page } = pages[page]!;

  return (
    <>
      <StatusBar page={page} />

      <Canvas size={[1600, 1200]}>
        {/*
         * Only the backmost Image needs a material: PrimitiveImage's template
         * has one, the generated Check templates' Images have none.
         */}
        <PrimitiveImage color={colors.background}>
          <VStack padding={20} spacing={12}>
            <HStack preferredHeight={64} padding={0} spacing={12}>
              {pages.map((p, i) => (
                <Button
                  key={p.title[1]}
                  label={t(p.title[0], p.title[1])}
                  color={i === page ? colors.accent : colors.box}
                  preferredWidth={260}
                  onPress={() => setPage(i)}
                />
              ))}
              <Label
                content={t(
                  "各行の右の説明どおりなら OK",
                  "OK if each row matches the note on its right",
                )}
                size={22}
                color={colors.muted}
                horizontalAlign="Right"
                flexibleWidth={1}
              />
            </HStack>
            <Page />
          </VStack>
        </PrimitiveImage>
      </Canvas>

      {page === 1 ? <MovingPanel /> : null}

      {/* The ref demo of examples/basic, for check 4-5. */}
      <SlotHost
        name="RefDemo.Host"
        rootSlotRef={rootSlotRef}
        anchorRef={anchorRef}
        position={[0, -0.8, 0]}
      />
      <SlotTarget
        name="RefDemo.Target.RootSlot"
        target={rootSlotRef}
        position={[0.25, 0, 0]}
      />
      <SlotTarget
        name="RefDemo.Target.AnchorSlot"
        target={anchorRef}
        position={[0.25, 0, 0]}
      />
    </>
  );
};
