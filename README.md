# Casual Games

ブラウザで遊べるカジュアルゲームのモノレポです。サーバーやネイティブのゲームエンジンは不要です。ソースコードは TypeScript（strict）で管理し、ビルド済みの静的ファイルを GitHub Pages に公開します。

## ゲーム

- [マンカラ](games/mancala/) — カラハ方式、CPU 対戦・対面2人対戦。CPUは3段階（やさしい: 1手先＋40%ランダム、ふつう: 3手先、むずかしい: 最大6手先・160ms目安）。石をまく速度を3段階で調整でき、効果音とオリジナルBGMは個別にオン・オフ可能です（BGMはページ表示時に自動再生を試み、ブラウザの制限がある場合は最初の操作で再生します）。

- [ブロックパズル](games/block-puzzle/) — 8×8の盤面に手元の3つのブロックを好きな順で配置し、縦・横のラインを消すパズル。タップ・ドラッグ操作に対応し、ハイスコアは端末内に保存します。

- [2048](games/2048/) — 4×4の盤面で同じ数字のタイルを合体させるパズル。スワイプ・矢印キー・画面上のボタンに対応し、ハイスコアは端末内に保存します。

- [コインプッシャー](games/coin-pusher/) — 往復する押し板と円形コインの衝突で、手前から落ちた架空のコインを集めます。スマホ・キーボード対応、購入や換金はありません。

## 開発

Node.js 26.15.1（LTS）と npm 12.2.3 を使用します（`.node-version` と `package.json` に固定）。

```sh
npm ci
npm run check
npm run browser:install
npm run test:browser
npm run dev
```

`npm run build` で `dist/` を生成します。`npm run dev` はその成果物を配信し、`http://localhost:8000/` からアクセスできます。ソースを変更したら再ビルドしてください。生成された JS はコミットしません。
ブラウザ自動テストはゲーム開始、合法手、追加手番、CPU 対戦、対戦終了、リセット、モバイルレイアウトを確認します。

CPUの難易度差は `npm run benchmark:cpu` で比較できます。24種類のランダムな序盤から先後を入れ替えて48局ずつ対戦し、勝敗・平均得点差・最大思考時間を出力します。

音源の再生成は `python3 scripts/render-mancala-audio.py`（NumPy と FFmpeg が必要）です。オリジナルの合成音源を MP3 で配信します。

## Git / GitHub Pages

- `develop`: 開発用。自由に通常の push / merge が可能。
- `main`: 本番用。ローカルのテストとブラウザ動作確認を完了したものだけ通常の merge / push で反映。
- rebase、squash、force push 等による履歴改変は行わない。
- 公開: `https://umetsu.github.io/casual-games/`（本番）と `https://umetsu.github.io/casual-games/preview/`（開発）。
- Pages はリポジトリにつき1サイトなので GitHub Actions で別ブランチを別パスに配置します。本番パスには main の内容しか配置しません。開発版も公開 URL のため、秘密情報は含めないでください。
- 初回のみ Settings → Pages → Source: GitHub Actions を選択し、main と develop を作成後、Game checks の成功を待ちます。

## ゲーム追加

`games/<game-id>/` に独立した静的ゲームを置き、トップページにリンクを追加します。相対URLを使い、テストは対象ファイルと同じディレクトリに置いてください（例: `board.ts` と `board.test.ts`、`main.ts` と `main.browser.test.mts`）。

## コード品質

- `npm run lint`: Oxlint（TypeScriptの静的解析と型チェック回避の禁止）
- `npm run format`: Oxfmt（TypeScript、HTML、CSS、JSON、Markdown、YAMLの整形）
- `npm run format:check`: 整形済みか確認
- `npm run typecheck`: TypeScriptコンパイラのstrict型チェック（出力なし）
- `npm run build`: JavaScriptと静的アセットを `dist/` に生成
- `npm run check`: lint、format check、型チェック、ユニットテストをまとめて実行
- `npm run gate -- --plan`: 差分から設計・テストのレビュー観点を抽出
- `npm run gate`: CIと同じ検証を実行し、結果と失敗履歴を記録（[検証ゲートの説明](scripts/gate/README.md)）
- `npm run test:browser`: コロケーションされたブラウザE2Eテストを実行

すべてのゲームと開発基盤のテストはNodeのglobで自動発見し、GitHub ActionsのCIでは同じ検証ゲートを実行します。

型エラーは型の定義・絞り込み・境界検証で解消します。any や型チェック抑制コメント・未検証の型アサーションは使用しません。

## マンカラのモデル検査

`npm ci` の後に `npm run verify:mancala` を実行すると、縮小モデル・実盤面の終盤モデル、意図的に壊した版の反例、実コードとの照合を再実行できます。対象条件・限界・個別コマンドは [検証レポート](games/mancala/verification/README.md) を参照してください。
