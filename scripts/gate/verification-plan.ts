/** 実行場所ではなく守る性質で分類する。両方に該当する変更もある。 */
const perspectives = {
  integrity: {
    label: 'ドメイン・データの整合性（バックエンド寄り）',
    purpose: '業務やゲームのルール、正しいデータを壊さない',
    cases: [
      {
        id: 'integrity.invariants',
        property: '安全性',
        condition: 'どの合法操作の後もドメインの不変条件が成立する',
        scenarios: ['初期状態・境界値・上限下限', '通常操作・連続操作・終了処理'],
        method: '純粋関数の単体テスト、有限状態のモデル検査',
      },
      {
        id: 'integrity.authorization',
        property: '安全性',
        condition: '許可されない操作ではドメイン状態が変わらない',
        scenarios: ['不正入力・不正な手番・未充足の前提条件', '操作の拒否後に再試行'],
        method: '単体テスト、モデル検査',
      },
      {
        id: 'integrity.concurrency',
        property: '安全性',
        condition: '同時更新や再試行によって確定済みの変更が失われたり重複したりしない',
        scenarios: ['複数タブ・並行処理の順序入れ替え', '重複要求・古い応答・保存とリセットの競合'],
        method: '操作順を含めたモデル検査、実コード照合、統合テスト',
      },
      {
        id: 'integrity.failure',
        property: '安全性・活性',
        condition: '障害後も整合性を保ち、必要な条件が回復すれば処理を再開できる',
        scenarios: ['処理途中の失敗・保存不能・部分成功', '再試行・復元・時計の逆行'],
        method: '故障注入、モデル検査、実ストレージ・通信での統合テスト',
      },
    ],
  },
  interaction: {
    label: 'ユーザー操作・状態遷移の整合性（フロントエンド寄り）',
    purpose: 'UIの状態遷移がユーザーの意図した利用を妨げない',
    cases: [
      {
        id: 'interaction.availability',
        property: '安全性・到達可能性',
        condition: '状態に応じて合法な操作に到達でき、不正な操作は実行されない',
        scenarios: [
          '画面初期化・合法手・無効な入力',
          'モーダル開閉・キーボード操作・フォーカス復帰',
        ],
        method: 'UI状態モデル、実ブラウザでの入力・アクセシビリティテスト',
      },
      {
        id: 'interaction.progress',
        property: '活性',
        condition:
          '必要な処理が完了する前提で、操作が許可された状態または結果・復旧可能な状態に戻る',
        scenarios: [
          'アニメーション完了・成功応答・キャンセル',
          'エラー・タイムアウト・通信断からの再操作',
        ],
        method: '状態遷移のモデル検査（完了・失敗通知などの前提を明記）、偽時計・ブラウザテスト',
      },
      {
        id: 'interaction.ordering',
        property: '安全性',
        condition: 'イベントの到着順や重複でユーザーの意図が勝手に変わらない',
        scenarios: [
          '連打・連続ドラッグ・同時入力',
          '新旧応答の逆転・リセット途中の古い完了通知・画面離脱',
        ],
        method: 'イベント順序のモデル検査、実コード照合、ブラウザテスト',
      },
      {
        id: 'interaction.consistency',
        property: '安全性・活性',
        condition: '表示と操作可否が正しい内部状態を反映し、一時的な遅れは解消される',
        scenarios: ['操作前・処理中・処理完了後の表示', '別タブ更新・復元・表示更新の途中で別操作'],
        method: '状態と表示の対応テスト、モデル検査、実ブラウザ',
      },
      {
        id: 'interaction.presentation',
        property: '実環境の品質',
        condition: '実環境で操作対象・結果が認識でき、利用できる',
        scenarios: [
          'スマホ・PC・タッチ・キーボード',
          '見切れ・アニメーションの明瞭さ・音・動きの抑制',
        ],
        method:
          '実ブラウザ・アクセシビリティ確認・試遊。見た目の品質はモデル検査だけでは判定しない',
      },
    ],
  },
};

export type Perspective = keyof typeof perspectives;

/** パスだけでは判断できないアプリケーション層・結合点・未分類モデルは両方を候補にする。 */
export function perspectivesFor(path: string): readonly Perspective[] {
  if (/^games\/[^/]+\/verification\/domain\//.test(path)) return ['integrity'];
  if (/^games\/[^/]+\/verification\/interaction\//.test(path)) return ['interaction'];
  if (/^games\/[^/]+\/verification\//.test(path)) return ['integrity', 'interaction'];
  if (/^games\/[^/]+\/src\/domain\//.test(path)) return ['integrity'];
  if (/^games\/[^/]+\/src\/application\//.test(path)) return ['integrity', 'interaction'];
  if (/^games\/[^/]+\/src\/ui\//.test(path)) return ['interaction'];
  if (path === 'index.html' || path.startsWith('games/shared/')) return ['interaction'];
  if (/^games\/[^/]+\/src\//.test(path)) return ['integrity', 'interaction'];
  if (path.startsWith('games/') && !path.endsWith('.md')) return ['interaction'];
  return [];
}

export function createVerificationPlan(paths: readonly string[]) {
  const changes = [...new Set(paths)].sort();
  const ids: readonly Perspective[] = ['integrity', 'interaction'];
  return ids.map((id) => {
    const files = changes.filter((path) => perspectivesFor(path).includes(id));
    return {
      id,
      ...perspectives[id],
      files,
      selected: files.length > 0,
    };
  });
}

export type Scope = Perspective | 'common' | 'both';

export const scopeLabels: Record<Scope, string> = {
  common: '共通基盤',
  integrity: 'ドメイン・データ整合性',
  interaction: 'ユーザー操作・状態遷移',
  both: '両観点',
};

type CheckStatus = '成功' | '失敗' | '未実行';
type ModelCheck = { name: string; scope: Scope; formal: boolean; status: CheckStatus };

/** 実際に登録されている形式検査の結果。単体・ブラウザの成功を形式検証の成功にしない。 */
export function modelCoverage(checks: readonly ModelCheck[]) {
  const ids: readonly Perspective[] = ['integrity', 'interaction'];
  return ids.map((id) => ({
    id,
    label: scopeLabels[id],
    checks: checks
      .filter((c) => c.formal && (c.scope === id || c.scope === 'both'))
      .map(({ name, status }) => ({ name, status })),
  }));
}
