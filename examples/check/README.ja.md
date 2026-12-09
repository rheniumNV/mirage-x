# @mirage-x/example-check

[English](README.md)

MirageX の主な機能を一通り使う、動作確認用のアプリです。リリースの前や、MirageX を変更したあとに Resonite で開き、各行が説明どおりに動くかを目で確認します。

画面は 4 ページに分かれています。各行は左から「番号と項目」「確認するもの」「こうなっていれば OK」の順に並んでいます。

| ページ | 内容 |
| --- | --- |
| 1 表示 | 文字列・色・数値・列挙型・真偽値の props、入れ子 |
| 2 更新 | タイマーでの更新、追加と削除、リストの増減、`undefined` に戻した props、Suspense、ベクトルの props（回転・移動・大きさ） |
| 3 操作 | ボタン、有効/無効、関数の差し替え、非同期の処理、スライダー（数値の引数）、テキスト入力（文字列の引数）、エラーを投げる処理、`useBoundCallback` |
| 4 その他 | 接続したユーザーと接続 ID、言語、認証と `clearAuth`、`useLogger` / `LogContext`、Slot の参照 |

ページの表示には `Check/VStack`・`HStack`・`Label`・`Button`（上部のページの切り替え）のテンプレートが、3 ページ目にはさらに `Check/Slider`・`TextField` のテンプレートが必要です（[テンプレートを作る](#テンプレートを作る初回だけ)）。

キャンバスの上の青い帯（ステータスバー）と、2-7 の板は、テンプレートが同梱されている PrimitiveUix の Unit だけで作っています。`Check/*` のテンプレートがまだなくても、ステータスバーの時刻が 1 秒ごとに進んでいれば、サーバーとつながっていて更新も届いています。

## 動かす

リポジトリのルートで実行します。

```bash
pnpm install
pnpm build
pnpm --filter @mirage-x/example-check build:mirror
pnpm --filter @mirage-x/example-check start
```

サーバーは `http://localhost:3200/` で待ち受けます（`examples/basic` は 3100 なので、同時に動かせます）。`examples/check/output/output.brson` を Resonite のワールドにドラッグしてください。

4-3（認証）も確認するときは、`examples/check/.env` に `DEFAULT_AUTH_TOKEN=` と任意の文字列を書いてから起動します（`.env.example` を参照）。

## 確認の手順

1. ステータスバーの時刻が進むことを確認します（接続と更新）。
2. 上部のボタンで「1 表示」から「4 その他」までページを切り替え、各行の右の説明どおりかを見ていきます。ページの切り替え自体も、大きな部分のマウントとアンマウントの確認になります。
3. 3-7 を押したら、サーバーのログに次のような行が出て、他のボタンが引き続き動くことを確認します。

   ```text
   [ERROR] … [example-check] interactionEvent error Error: check: intended error
   ```

4. 4-4 を押したら、サーバーのログに次のような行が出ることを確認します（末尾は押した回数と接続 ID）。

   ```text
   [INFO] … [example-check > connection > render > check-4-4] check: button pressed 1 connectionId: …
   ```

5. 複数の接続：オブジェクトをもう 1 つ出す（または別のユーザーが開く）と、それぞれが自分のページと回数を持ち、4-1 の接続 ID が違うことを確認します。
6. バージョンの更新：サーバーを動かしたまま `build:mirror` をもう一度実行すると（出力が変わったとき）、開いているオブジェクトにバージョンが届いて接続し直すことを確認します。

説明と違う動きをした行があれば、その番号を控えてください。

兄弟の Unit の並び順（key での並べ替えや、途中への追加）は、今の MirageX では同期されないため、確認に入れていません（#89）。

## テンプレートを作る（初回だけ）

`Check/*` の 6 つの Unit には、まだテンプレート（`ResFeedback.brson`）がありません。テンプレートがない Unit は中身が空なので、何も表示されません。Resonite で作り、feedback で取り込んでください（手順はルートの README の「Resonite で Unit を作り込む（feedback）」と同じです）。

1. `output.brson` を出し、各 Unit の `Main` の下にテンプレートを作ります。値の props は、`DV/Props` の `Props.<名前>` から、動かしたいフィールドに向けます。
2. オブジェクトを公開のインベントリのフォルダに保存し、`.env` に `FEEDBACK_LINK=resrec:///...` を書いて、次を実行します。

   ```bash
   pnpm --filter @mirage-x/example-check feedback:unit -- "Check/.+"
   pnpm --filter @mirage-x/example-check build:mirror
   ```

3. できた `src/unit/Check/*/ResFeedback.brson`（と `ResFeedbackMeta.json`）をコミットします。

### 各 Unit

| Unit | 作るもの | props |
| --- | --- | --- |
| `Check/VStack` | VerticalLayout と背景の Image、LayoutElement | `color`（Image の色、既定は透明）、`spacing`、`padding`、`forceExpandWidth`（既定 true）/ `forceExpandHeight`（既定 false）、レイアウト共通 |
| `Check/HStack` | HorizontalLayout と背景の Image、LayoutElement | VStack と同じ。ただし既定は `forceExpandWidth` が false、`forceExpandHeight` が true |
| `Check/Label` | Text、LayoutElement | `content`、`size`、`color`、`horizontalAlign`、`verticalAlign`、レイアウト共通 |
| `Check/Button` | Button と背景の Image、子に Text、LayoutElement | `label`、`color`（背景）、`textColor`、`enabled`、`onPress`、レイアウト共通 |
| `Check/Slider` | 0〜1 の Slider、LayoutElement | `value`（初期位置）、`onChange`、レイアウト共通 |
| `Check/TextField` | TextField、LayoutElement | `placeholder`、`onSubmit`、レイアウト共通 |

- レイアウト共通の props：`preferredWidth`・`preferredHeight`・`flexibleWidth`・`flexibleHeight`（LayoutElement の同名のフィールド。`-1` は指定なし）と、`active`（Unit のルートの Slot の Active）。
- `padding` は上下左右の 4 つのフィールドに使います。ValueCopy などで 1 つの値を 4 つに配ってください。
- `Check/Button` の `color`：Button は普通、ColorDriver で Image の色を動かしています。`Props.color` は Image の Tint ではなく、ColorDriver の通常の色（NormalColor）に向けるか、ColorDriver を外してください。`enabled` は Button コンポーネントの Enabled に向けます（3-2 で確認します。サーバーは無効のボタンの呼び出しも受け付けるので、押せなくするのはテンプレートの役目です）。
- `Check/Slider` の `value`：Slider の値を `Props.value` で駆動すると、ユーザーが動かせなくなります。最初の位置として一度だけ書き込んでください。`onChange` は、動かしている間ずっとではなく、手を離したときか間引いて呼ぶと、サーバーへのリクエストが減ります。

### Function の props の呼び方

Function の props（`onPress`・`onChange`・`onSubmit`）では、`DV/Props` の `Props.<名前>`（文字列）に関数の ID が入ります。呼ぶときは、同梱の core の `Func.EmitInteractionEvent` を使います。

1. 動的変数 `AppRoot/Static.System.Func.EmitInteractionEvent`（Slot）から、呼び出し用の Slot を取ります。`AppRoot/` は省略しないでください。各 Unit のルートには独自の変数空間があり（`DV/Props` はそこに入っています）、名前だけだとその一番近い空間を見に行きます。
2. その Slot に、値つきの動的インパルス（文字列）`Func.EmitInteractionEvent.SetArgs` を送ります。値は引数の JSON 配列です。`onPress` は `[]`、`onChange` は値 1 つ（例：`[0.25]`）、`onSubmit` は文字列 1 つ（例：`["abc"]`。`"` と `\` はエスケープが必要）。
3. 続けて、同じ Slot に値つきの動的インパルス（文字列）`Func.EmitInteractionEvent.Trigger` を、`Props.<名前>` の値（関数の ID）で送ります。

core が、接続 ID・ユーザー ID・言語をつけてサーバーの `/events` に送ります。引数は JSON の配列でなければなりません（それ以外は 400 で断られるか、サーバーのログにエラーが出ます）。引数がなくても `SetArgs` で `[]` を渡してください。

`PrimitiveUix/*` と `Demo/*` のテンプレートは `examples/basic` と同じものです。
