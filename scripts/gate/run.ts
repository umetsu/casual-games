import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { checkManifest, missingColocatedTests } from './checks.js';
import { changedFiles, resolveBase, workspaceFiles } from './git.js';
import { createPlan } from './plan.js';

type CheckStatus = '成功' | '失敗' | '未実行';
interface Result {
  name: string;
  status: CheckStatus;
  exitCode: number | null;
  detail?: string;
}

const root = process.cwd();
const args = parseArgs({
  options: {
    base: { type: 'string' },
    all: { type: 'boolean' },
    plan: { type: 'boolean' },
    path: { type: 'string', multiple: true },
  },
}).values;
if (args.all && args.base !== undefined) throw new Error('--all と --base は同時指定できない');
if (args.path && (!args.plan || args.all || args.base !== undefined)) {
  throw new Error('--path は --plan とだけ組み合わせて指定できる');
}
const base = args.all || args.path ? null : resolveBase(root, args.base);
const baseLabel = args.path ? '予定ファイル（実際の差分ではない）' : (base ?? '全体');
const files = workspaceFiles(root);
const plan = createPlan(args.path ?? (base === null ? files : changedFiles(root, base)));
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const reviewPlan = {
  変更ファイル: plan.changes,
  レビュー観点: plan.reviews.map(({ category, label, design, test, files }) => ({
    分類ID: category,
    分類: label,
    設計: design,
    テスト: test,
    対象ファイル: files,
  })),
};
console.log(JSON.stringify({ ベース: baseLabel, HEAD: head, ...reviewPlan }, null, 2));
if (args.plan) process.exit(0);

const npm = process.env.npm_execpath;
if (!npm) throw new Error('npm run gate から実行してください');
const npmVersion = execFileSync(process.execPath, [npm, '--version'], {
  cwd: root,
  encoding: 'utf8',
}).trim();
const manifest: unknown = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const results: Result[] = [];
const checks: { name: string; run: () => { code: number; detail?: string } }[] = [
  {
    name: 'ドメイン・アプリケーションのテスト配置',
    run: () => {
      const missing = missingColocatedTests(files);
      return { code: missing.length ? 1 : 0, detail: missing.join('\n') };
    },
  },
  {
    name: '実行環境・依存の完全固定',
    run: () => {
      const failures = checkManifest(
        manifest,
        process.versions.node,
        npmVersion,
        readFileSync(join(root, '.node-version'), 'utf8'),
      );
      return { code: failures.length ? 1 : 0, detail: failures.join('\n') };
    },
  },
  ...[
    { name: '既知の脆弱性監査', args: ['audit'] },
    { name: '設計Lint・整形・型・単体テスト', args: ['run', 'check'] },
    { name: 'マンカラ形式検証', args: ['run', 'verify:mancala'] },
    { name: 'クッキー工房セーブ形式検証', args: ['run', 'verify:cookie-workshop'] },
    { name: 'モバイル・PCブラウザテスト', args: ['run', 'test:browser'] },
  ].map((check) => ({
    name: check.name,
    run: () => {
      const result = spawnSync(process.execPath, [npm, ...check.args], {
        cwd: root,
        stdio: 'inherit',
      });
      return {
        code: result.status ?? 1,
        detail: result.error?.message ?? result.signal ?? undefined,
      };
    },
  })),
];

let failed = false;
for (const check of checks) {
  if (failed) {
    results.push({ name: check.name, status: '未実行', exitCode: null });
    continue;
  }
  console.log('\n検証開始: ' + check.name);
  try {
    const { code, detail } = check.run();
    failed = code !== 0;
    results.push({ name: check.name, status: failed ? '失敗' : '成功', exitCode: code, detail });
    if (failed && detail) console.error(detail);
  } catch (error) {
    failed = true;
    results.push({ name: check.name, status: '失敗', exitCode: 1, detail: String(error) });
    console.error(error);
  }
}
const report = {
  HEAD: head,
  ベース: baseLabel,
  ...reviewPlan,
  検証結果: results.map(({ name, status, exitCode, detail }) => ({
    検査: name,
    状態: status,
    終了コード: exitCode,
    詳細: detail,
  })),
  合否: failed ? '失敗' : '成功',
  振り返りの起点: results
    .filter(({ status }) => status === '失敗')
    .map(({ name, detail }) => ({
      検査: name,
      観測された問題: detail || '実行ログを確認',
      次の確認: '失敗を再現し、変更差分・選ばれた観点と照合して根本原因と再発防止策を決める',
    })),
};
const output = JSON.stringify(report, null, 2);
mkdirSync(join(root, 'test-results'), { recursive: true });
writeFileSync(join(root, 'test-results/gate-report.json'), output + '\n');
appendFileSync(join(root, 'test-results/gate-history.jsonl'), JSON.stringify(report) + '\n');
// CI の実行結果はエージェントの自己申告ではなく、この記録を参照する。
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    '\n## 検証ゲート結果\n\n````json\n' + output + '\n````\n',
  );
}
console.log(output);
process.exitCode = failed ? 1 : 0;
