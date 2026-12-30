# マンカラ（カラハ）ドメインモデルと構成案

**状態: 設計案。ゲームの実装はまだ変更しない。** 現在のゲームの挙動を保ったまま、合意後に段階的にリファクタリングする。

## モデルの一覧

実際のゲームに登場する概念を役割として擬人化し、責務を明確にする。モデルとクラス・ファイルは一対一ではない。

| モデル             | 擬人化した役割 | 責務・対応するモジュール                                                                |
| ------------------ | -------------- | --------------------------------------------------------------------------------------- |
| Board              | 盤面管理人     | 位置関係、双方のくぼみ・貯蔵庫、石数。 `board.js`                                       |
| Pit                | くぼみ         | 石の個数を保持し、所属するプレイヤーと位置を示す。Board の構成要素                      |
| Store              | 貯蔵庫         | 獲得石を保持する。Board の構成要素（通常の Pit と区別する）                             |
| Stone / StoneCount | 旅人           | 石の総数を表現する。個体IDは不要、非負整数の個数として扱う                              |
| Player / PlayerId  | 対戦者         | 自分側のくぼみと貯蔵庫を持つ。ゲーム内では手番・所属を示す識別子。人間かCPUかは知らない |
| Move               | 行動申請者     | プレイヤーと選択したくぼみを表し、合法手と適用結果を扱う。 `move.js`                    |
| Sowing             | 石まき係       | 石を順番に分配して相手の貯蔵庫を飛ばす。配置順と最後の位置を返す。 `sowing.js`          |
| Capture            | 回収係         | 最後の石が自分の空のくぼみに入ったとき、対向の石があれば両方を獲得する。 `capture.js`   |
| Turn               | 手番係         | 最後の石が自分の貯蔵庫なら追加手番、そうでなければ相手の番。Match の状態とルール        |
| Match              | 進行役         | 対戦の開始、現在の手番、合法手の適用、終局を管理する。 `match.js`                       |
| EndCondition       | 終局判定係     | どちらかの側の通常のくぼみが全て空か確認する。 `result.js`                              |
| Sweep              | 片付け係       | 終局時に残った石を各プレイヤーの貯蔵庫へ回収する。 `result.js`                          |
| Result             | 採点係         | 貯蔵庫の石数を比較し、勝者または引き分けを確定する。 `result.js`                        |

### 不変条件

- 2プレイヤー、各6くぼみ＋各1貯蔵庫。開始時は各くぼみに4個、合計48個。
- 石の個数は非負整数。石を手に持っている途中を含め、合計48個を保存する。
- 自分側の空でないくぼみのみ選択できる。相手の貯蔵庫には石をまかない。
- 終局判定は追加手番より優先する。終局後は手を選べない。
- 一手の計算が常に同じ条件で同じ結果を返す。アニメーションや音声がゲームの正しさを左右しない。

## ファイル構成案

```text
games/mancala/
├── index.html
├── assets/
│   └── audio/
└── src/
    ├── main.js
    ├── main.browser.test.mjs
    ├── domain/
    │   ├── board.js
    │   ├── board.test.js
    │   ├── move.js
    │   ├── move.test.js
    │   ├── sowing.js
    │   ├── sowing.test.js
    │   ├── capture.js
    │   ├── capture.test.js
    │   ├── match.js
    │   ├── match.test.js
    │   ├── result.js
    │   └── result.test.js
    ├── application/
    │   ├── session.js
    │   ├── session.test.js
    │   ├── controller.js
    │   ├── controller.test.js
    │   └── opponent/
    │       ├── evaluation.js
    │       ├── evaluation.test.js
    │       ├── minimax.js
    │       ├── minimax.test.js
    │       ├── difficulty.js
    │       ├── difficulty.test.js
    │       └── difficulty.benchmark.mjs
    └── ui/
        ├── board-view.js
        ├── settings-view.js
        ├── sound.js
        └── style.css
```

- Board/Pit/Store/StoneCount/PlayerId は盤面に強く凝集するため、まず `board.js` のデータ・関数として表現する。
- Turn は Match の状態・責務として扱う。独立した変更理由が生じた段階で、独立モジュールに分離する。
- EndCondition/Sweep/Result は終局の精算という共通の変更理由にまとまるため、まず `result.js` とする。
- Sowing と Capture は独立した具体的なルールなので純粋関数に分け、Move が一手を合成する。Match が Move 適用後の手番と終局を管理する。
- CPUはカラハのドメイン固有ルールではない。相手戦略を application/opponent に置く。評価と探索、難易度の選択を分ける。
- style.css はまずUI配下に集約する。盤面・設定・ページレイアウトの変更理由が異なり複雑化した場合に分割する。

## データの流れと責務

```text
ユーザー操作 / CPU戦略
         ↓ Move（誰がどのくぼみを選んだか）
     Session / Controller
         ↓
     Match → Move → Sowing / Capture → Board
         ↓
     次の Match + 一手のドメインイベント
         ↓
     状態の描画・効果音・タイマー（UI/Controller）
```

- **S**: Board は盤面構造、Sowing は分配、Capture は獲得、Result は終局・精算、Match は対戦状態という独立した変更理由を持つ。
- **O**: 相手戦略を `(match, options) => move` という関数で渡す。難易度の追加は戦略の追加・登録で対応し、ドメインやControllerに難易度別の条件分岐を散らさない。
- 一手の結果には石をまいた順序や獲得・精算のイベントを含められる。UIはそれを順番に表示するだけで、石の移動や勝敗を再計算しない。
- Session はモード、難易度、速さ、進行フェーズを扱う。純粋な状態遷移から次の状態と実行すべき副作用を得る。Controller がタイマーやAI実行を受け持つ。
- 評価・minimax は盤面・対戦モデルを参照するが、DOMを参照しない。乱数や時間制限は呼び出し側から注入できるようにする。
- Main はUIとアプリケーションの配線だけを担当する。クラス・継承は不要。

## リファクタリングの順序（案）

1. 既存のルールテストを保持し、Board、Sowing、Capture、Move、Result、Match を抽出して不変条件を検証する。
2. CPUの評価・探索・難易度を分離し、既存の難易度比較ベンチマークを継続できるようにする。
3. Session/Controller と UI を分け、純粋な状態遷移をテストする。途中リセット、追加手番、CPUの連続手番、終局を確認する。
4. HTML/CSS・音源の配置を整理し、実ブラウザでスマートフォンとPCの現行挙動を確認する。

既存テスト・公開されているゲームの挙動を保ちながら、小さな通常のコミットで進める。
