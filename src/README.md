# KAMUYOMI source structure

神読のJavaScriptは、変更対象を見つけやすくするため役割ごとに分けています。

- `core/foundation.js` — カード・効果・レリック定義、盤面の基本計算
- `core/engine.js` — 配置解決、同・和・連、AI、敵/報酬プール、層ルール
- `game/run-map-cards.js` — ラン状態、マップ生成/描画、カード描画
- `ui/overlays-draw.js` — カード詳細、ルール/所持品表示、対戦前の5枚選択
- `game/battle.js` — 対戦開始から勝敗確定まで
- `game/rewards.js` — 戦闘後のカード報酬
- `game/relics.js` — レリック選択と取得処理
- `game/rest.js` — 焚き火とカード選択画面
- `bootstrap.js` — ボタンなどDOMイベントの結線。必ず最後に読み込む

## 読み込み順

現在はES Modulesではなく従来のscriptタグでグローバルに連携しているため、`index.html` の読み込み順には依存関係があります。新しいファイルを追加・分割するときは、定義側を利用側より先に読み込み、`bootstrap.js` は最後にしてください。

## 方針

ゲーム仕様を変更する作業と、ファイル構成を整理する作業はなるべく分けます。大きな変更時も、関係する役割のファイルだけを触ることを優先します。
