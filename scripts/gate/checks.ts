/** 現在の domain / application 実装モジュールには同階層のテストを要求する。 */
export function missingColocatedTests(files: readonly string[]): string[] {
  const available = new Set(files);
  return files
    .filter((path) => /^games\/[^/]+\/src\/(domain|application)\/.*\.ts$/.test(path))
    .filter((path) => !/\.(test|test-helper|benchmark|d)\.ts$/.test(path))
    .filter((path) => !available.has(path.replace(/\.ts$/, '.test.ts')))
    .sort();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function exactVersion(value: unknown): value is string {
  return typeof value === 'string' && /^\d+\.\d+\.\d+$/.test(value);
}

/** 安定版の完全固定と、実行中の Node.js / npm が設定と一致することを検査する。 */
export function checkManifest(
  manifest: unknown,
  nodeVersion: string,
  npmVersion: string,
  nodeFile: string,
): string[] {
  if (!isRecord(manifest)) return ['package.json がオブジェクトではない'];
  const failures: string[] = [];
  for (const group of ['dependencies', 'devDependencies', 'optionalDependencies']) {
    const dependencies = manifest[group];
    if (dependencies === undefined) continue;
    if (!isRecord(dependencies)) {
      failures.push(group + ' がオブジェクトではない');
      continue;
    }
    for (const [name, version] of Object.entries(dependencies)) {
      if (!exactVersion(version)) failures.push(group + '/' + name + ' が完全固定されていない');
    }
  }
  const engines = manifest.engines;
  if (!isRecord(engines)) return [...failures, 'engines が定義されていない'];
  for (const [name, current] of [
    ['node', nodeVersion],
    ['npm', npmVersion],
  ]) {
    if (!exactVersion(engines[name]) || engines[name] !== current) {
      failures.push(name + ' の固定版と実行環境が一致しない');
    }
  }
  if (engines.node !== nodeFile.trim()) failures.push('.node-version と engines.node が一致しない');
  if (manifest.packageManager !== 'npm@' + npmVersion) {
    failures.push('packageManager と実行中の npm が一致しない');
  }
  return failures;
}
