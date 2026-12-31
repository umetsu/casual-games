import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = join(root, 'dist');

async function filesUnder(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(
    entries.map((entry) => {
      const path = join(directory, entry.name);
      return entry.isDirectory() ? filesUnder(path) : [path];
    }),
  );
  return files.flat().sort();
}

function isTest(path: string) {
  return /\.(test|test-helper|benchmark)\.[cm]?js$/.test(path);
}

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
execFileSync(
  process.execPath,
  [join(root, 'node_modules/typescript/bin/tsc'), '-p', 'tsconfig.json'],
  {
    cwd: root,
    stdio: 'inherit',
  },
);

// tsc emits JavaScript; keep the static structure and original audio alongside it.
await cp(join(root, 'index.html'), join(dist, 'index.html'));
await cp(join(root, 'games'), join(dist, 'games'), {
  recursive: true,
  filter: (source) => !/\.[cm]?ts$/.test(source),
});

// A content-derived revision keeps every entry point, style and imported module
// synchronized after Pages redeploys. TypeScript source imports stay resolvable.
const runtime = [join(dist, 'index.html'), ...(await filesUnder(join(dist, 'games')))].filter(
  (path) => !isTest(path),
);
const hash = createHash('sha256');
for (const path of runtime) {
  hash.update(relative(dist, path));
  hash.update(await readFile(path));
}
const version = hash.digest('hex').slice(0, 16);
for (const path of runtime) {
  if (path.endsWith('.js')) {
    const source = await readFile(path, 'utf8');
    const versioned = source.replace(
      /((?:from\s+|import\s+)['"])(\.\.?\/[^'"\s]+\.js)(['"])/g,
      (_, prefix: string, url: string, suffix: string) => prefix + url + '?v=' + version + suffix,
    );
    await writeFile(path, versioned);
  } else if (path.endsWith('.html')) {
    const source = await readFile(path, 'utf8');
    const versioned = source.replace(
      /((?:src|href)=")(\.\.?\/[^"\s]+\.(?:js|css))(?:\?v=[^"]+)?(")/g,
      (_, prefix: string, url: string, suffix: string) => prefix + url + '?v=' + version + suffix,
    );
    await writeFile(path, versioned);
  }
}
console.log('Built strict TypeScript and static assets: ' + version);
