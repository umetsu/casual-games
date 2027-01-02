import { createVerificationPlan } from './verification-plan.js';

/** 変更内容の種類から、設計・テスト・レビューに必要な観点を機械的に選ぶ。 */
export const viewpoints = {
  domain: {
    label: 'ドメイン',
    design: 'ドメイン用語、責務、純粋関数、下位層への依存',
    test: '境界値、不変条件、合法手・不正入力、隣接テスト',
  },
  application: {
    label: 'アプリケーション',
    design: '進行と副作用の分離、依存の注入、変更理由の単一性',
    test: '状態遷移、取消・競合、乱数や時計の決定的な検証、隣接テスト',
  },
  ui: {
    label: 'UI・操作',
    design: 'ゲーム本体との責務分離、共通レイアウト、操作の明瞭さ',
    test: 'モバイル・PC、実際の入力、アニメーション、BGM・SE',
  },
  verification: {
    label: '形式検証',
    design: 'モデルと実コードの独立性、検証の配置と範囲',
    test: '不変条件、陽性対照、反例の再現、未カバーの明示',
  },
  dependency: {
    label: '依存・実行環境',
    design: '依存の必要性、完全固定、影響範囲',
    test: 'lockfile、監査、固定実行環境、全回帰検証',
  },
  tooling: {
    label: '開発基盤',
    design: '同じ入口、失敗時の停止、配信物への混入防止',
    test: '正常系・異常系、ゲート自身の陽性対照、CI',
  },
  docs: {
    label: 'ドキュメント',
    design: '既存規則との整合、重複、変更理由と適用範囲',
    test: '説明と実際の入口・検証結果の一致',
  },
  other: {
    label: '未分類',
    design: '変更目的・影響範囲を明示して設計を確認',
    test: '既存テストで不足する検証を判断',
  },
};
export type Category = keyof typeof viewpoints;

export function classify(path: string): Category {
  if (/^games\/[^/]+\/verification\//.test(path)) return 'verification';
  if (/^games\/[^/]+\/src\/domain\//.test(path)) return 'domain';
  if (/^games\/[^/]+\/src\/application\//.test(path)) return 'application';
  if (['package.json', 'package-lock.json', '.node-version', '.npmrc'].includes(path)) {
    return 'dependency';
  }
  if (path.endsWith('.md')) return 'docs';
  if (/^(scripts\/|\.github\/|tsconfig|\.ox|\.codex\/)/.test(path)) return 'tooling';
  if (path === 'index.html' || path.startsWith('games/')) return 'ui';
  return 'other';
}

export function createPlan(paths: readonly string[]) {
  const changes = [...new Set(paths)].sort();
  const categories = Object.keys(viewpoints).filter((category) =>
    changes.some((path) => classify(path) === category),
  );
  return {
    changes,
    verification: createVerificationPlan(changes),
    reviews: Object.entries(viewpoints)
      .filter(([category]) => categories.includes(category))
      .map(([category, viewpoint]) => ({
        category,
        ...viewpoint,
        files: changes.filter((path) => classify(path) === category),
      })),
  };
}
