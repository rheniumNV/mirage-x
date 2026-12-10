# @mirage-x/example-check

[English](README.md)

MirageX の主な機能を一通り使う、動作確認用のアプリです。リリースの前や、MirageX を変更したあとに Resonite で開き、各行が説明どおりに動くかを目で確認します。

画面は 4 ページに分かれています。各行は左から「番号と項目」「確認するもの」「こうなっていれば OK」の順に並んでいます。

| ページ | 内容 |
| --- | --- |
| 1 表示 | 文字列・色・数値・列挙型・真偽値の props、入れ子 |
| 2 更新 | タイマーでの更新、追加と削除、リストの増減、`undefined` に戻した props、Suspense、ベクトルの props（回転・移動・大きさ） |
| 3 操作 | ボタン、有効/無効、関数の差し替え、非同期の処理、数値の引数、文字列の引数、エラーを投げる処理、`useBoundCallback` |
| 4 その他 | 接続したユーザーと接続 ID、言語、認証と `clearAuth`、`useLogger` / `LogContext`、Slot の参照 |

キャンバスの上の青い帯（ステータスバー）と、2-7 の板は、PrimitiveUix の Unit だけで作っています。ステータスバーの時刻が 1 秒ごとに進んでいれば、サーバーとつながっていて更新も届いています。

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

## テンプレート

`Check/*` の 6 つの Unit のテンプレート（`ResFeedback.brson`）は、Resonite で作ったものではなく、スクリプトで作ったものです。`@mirage-x/mirror` に同梱の simple frame（ボタン、レイアウト、ボタンを押したときに動く ProtoFlux）と、PrimitiveUix の feedback からコンポーネントをコピーし、Unit の props につないでいます。作り直すときは次を実行します（何度実行しても同じファイルになります）。

```bash
pnpm --filter @mirage-x/example-check generate:templates
pnpm --filter @mirage-x/example-check build:mirror
```

Resonite で見た目を手直ししたいときは、ルートの README の「Resonite で Unit を作り込む（feedback）」の手順で取り込めます（`feedback:unit -- "Check/.+"`）。取り込んだものが、生成したものを置き換えます。

| Unit | 中身 | props |
| --- | --- | --- |
| `Check/VStack` | VerticalLayout と背景の Image、LayoutElement | `color`（Image の色、既定は透明）、`spacing`、`padding`（上下左右）、`forceExpandWidth`（既定 true）/ `forceExpandHeight`（既定 false）、レイアウト共通 |
| `Check/HStack` | HorizontalLayout と背景の Image、LayoutElement | VStack と同じ。ただし既定は `forceExpandWidth` が false、`forceExpandHeight` が true |
| `Check/Label` | Text、LayoutElement | `content`、`size`、`color`、`horizontalAlign`、`verticalAlign`、レイアウト共通 |
| `Check/Button` | Button（背景の Image と Text） | `label`、`color`（Button の BaseColor）、`textColor`、`enabled`（Button の Enabled）、`onPress`（引数なし）、レイアウト共通 |
| `Check/NumberChoice` | 0・0.25・0.5・0.75・1 のボタンの列 | `onSelect`（押したボタンの数値 1 つ）、レイアウト共通 |
| `Check/TextChoice` | 「Hello」「テスト」「a "quote"」のボタンの列 | `onSelect`（押したボタンの文字列 1 つ）、レイアウト共通 |

- レイアウト共通の props：`preferredWidth`・`preferredHeight`・`flexibleWidth`・`flexibleHeight`（LayoutElement の同名のフィールド。`-1` は指定なし）と、`active`（Unit のメインのスロットの Active。スロットの名前は `VStack`・`Button` など Unit の名前です）。
- `padding` は、同じ名前の動的変数（DynamicField）を 4 つ置いて、上下左右に配っています。
- UIX では、マテリアルが必要な Image はキャンバスの最背面のものだけで、ほかの Image はなくてかまいません（それぞれが持つと、重なった Image どうしが Z ファイトします）。Text にはマテリアルが必要です。そのため、生成したテンプレートの Image はマテリアルを持たず、Text はマテリアルを残しています。`src/app.tsx` のメインのパネルでは、マテリアルを持つ `PrimitiveImage` を最背面に置いています。
- Resonite のスライダーとテキスト入力は、手本になるコンポーネントが手元にないため使っていません。数値と文字列の引数は、決まった値を送るボタンの列で確認します。

### Function の props の呼び方

Function の props（`onPress`・`onSelect`）では、`DV/Props` の `Props.<名前>`（文字列）に関数の ID が入ります。生成したテンプレートは、ボタンが押されると次のように呼びます（ProtoFlux の ButtonEvents から）。

1. 動的変数 `AppRoot/Static.System.Func.EmitInteractionEvent`（Slot）から、呼び出し用の Slot を取ります。`AppRoot/` は省略しないでください。各 Unit のルートには独自の変数空間があり（`DV/Props` はそこに入っています）、名前だけだとその一番近い空間を見に行きます。
2. その Slot に、値つきの動的インパルス（文字列）`Func.EmitInteractionEvent.SetArgs` を送ります。値は引数の JSON 配列です（`[]`、`[0.25]`、`["テスト"]` など）。
3. 続けて、同じ Slot に値つきの動的インパルス（文字列）`Func.EmitInteractionEvent.Trigger` を、`Props.<名前>` の値（関数の ID）で送ります。

core が、接続 ID・ユーザー ID・言語をつけてサーバーの `/events` に送ります。引数は JSON の配列でなければなりません（それ以外は 400 で断られるか、サーバーのログにエラーが出ます）。

`PrimitiveUix/*` と `Demo/*` のテンプレートは `examples/basic` と同じものです。
