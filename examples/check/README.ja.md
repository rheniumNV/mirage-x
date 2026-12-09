# @mirage-x/example-check

[English](README.md)

MirageX の主な機能を一通り使う、動作確認用のアプリです。リリースの前や、MirageX を変更したあとに Resonite で開き、各行が説明どおりに動くかを目で確認します。

画面は 4 ページに分かれています。各行は左から「番号と項目」「確認するもの」「こうなっていれば OK」の順に並んでいます。

| ページ | 内容 | 必要なテンプレート |
| --- | --- | --- |
| 1 表示 | 文字列・色・数値・列挙型・真偽値の props、入れ子 | Check/VStack・HStack・Label |
| 2 更新 | タイマーでの更新、追加と削除、key での並べ替え、リストの増減、`undefined` に戻した props、Suspense | 同上 |
| 3 操作 | ボタン、有効/無効、関数の差し替え、非同期の処理、スライダー（数値の引数）、テキスト入力（文字列の引数）、エラーを投げる処理、`useBoundCallback` | 加えて Check/Button・Slider・TextField |
| 4 その他 | 接続したユーザー、言語、認証の状態、`useLogger` / `LogContext`、Slot の参照 | Check/Button |

キャンバスの上の青い帯（ステータスバー）は、テンプレートが同梱されている PrimitiveUix の Unit だけで作っています。`Check/*` のテンプレートがまだなくても、ここで接続と更新を確認できます。時刻が 1 秒ごとに進んでいれば、サーバーとつながっています。

## 動かす

リポジトリのルートで実行します。

```bash
pnpm install
pnpm build
pnpm --filter @mirage-x/example-check build:mirror
pnpm --filter @mirage-x/example-check start
```

サーバーは `http://localhost:3200/` で待ち受けます（`examples/basic` は 3100 なので、同時に動かせます）。`examples/check/output/output.brson` を Resonite のワールドにドラッグしてください。

## 確認の手順

1. ステータスバーの時刻が進むことを確認します（接続と更新）。
2. 「1 表示」から「4 その他」まで、上部のボタンでページを切り替え、各行の右の説明どおりかを見ていきます。ページの切り替え自体も、大きな部分のマウントとアンマウントの確認になります。
3. 「3 操作」の 3-7 を押したら、サーバーのログに `[ERROR] … interactionEvent error Error: check: intended error` が出て、他のボタンが引き続き動くことを確認します。
4. 「4 その他」の 4-4 を押したら、サーバーのログに `[check-4-4] check: button pressed <回数>` が出ることを確認します。

説明と違う動きをした行があれば、その番号を控えてください。

## テンプレートを作る（初回だけ）

`Check/*` の 6 つの Unit には、まだテンプレート（`ResFeedback.brson`）がありません。テンプレートがない Unit は中身が空なので、何も表示されません。Resonite で作り、feedback で取り込んでください（手順はルートの README の「Resonite で Unit を作り込む（feedback）」と同じです）。

1. `output.brson` を出し、各 Unit の `Main` の下にテンプレートを作ります。値の props は、`DV/Props` の `Props.<名前>` から、動かしたいフィールドに向けます。
2. オブジェクトを公開のインベントリのフォルダに保存し、`.env` に `FEEDBACK_LINK=resrec:///...` を書いて、次を実行します。

   ```bash
   pnpm --filter @mirage-x/example-check feedback:unit -- "Check/.+"
   pnpm --filter @mirage-x/example-check build:mirror
   ```

3. できた `src/unit/Check/*/ResFeedback.brson`（と `ResFeedbackMeta.json`）をコミットします。

各 Unit が持つ props と、つなぐ先の目安です。

| Unit | 作るもの | props |
| --- | --- | --- |
| `Check/VStack` | VerticalLayout と背景の Image、LayoutElement | `color`（Image の色、既定は透明）、`spacing`、`padding`（上下左右）、`forceExpandWidth` / `forceExpandHeight`、レイアウト共通 |
| `Check/HStack` | HorizontalLayout と背景の Image、LayoutElement | VStack と同じ |
| `Check/Label` | Text、LayoutElement | `content`、`size`、`color`、`horizontalAlign`、`verticalAlign`、レイアウト共通 |
| `Check/Button` | Button と背景の Image、子に Text、LayoutElement | `label`、`color`（背景）、`textColor`、`enabled`（Button が押せるか）、`onPress`、レイアウト共通 |
| `Check/Slider` | 0〜1 の Slider、LayoutElement | `value`（初期位置）、`onChange`、レイアウト共通 |
| `Check/TextField` | TextField、LayoutElement | `placeholder`、`onSubmit`、レイアウト共通 |

- レイアウト共通の props：`preferredWidth`・`preferredHeight`・`flexibleWidth`・`flexibleHeight`（LayoutElement の同名のフィールド。`-1` は指定なし）と、`active`（Unit のルートの Slot の Active）。
- Function の props（`onPress`・`onChange`・`onSubmit`）には、`DV/Props` の `Props.<名前>` に関数の ID（文字列）が入ります。押した・動かした・確定したときに、MirageX の関数の呼び出しの仕組みでこの ID を呼んでください。引数は、`onPress` はなし、`onChange` は値（数値）1 つ、`onSubmit` は入力した文字列 1 つです。
- `enabled` が false の間は、Button が押せないようにしてください（3-2 で確認します）。

`PrimitiveUix/*` と `Demo/*` のテンプレートは `examples/basic` と同じものです。
