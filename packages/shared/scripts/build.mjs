import { build } from 'esbuild';
import { execSync } from 'node:child_process';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');

rmSync(resolve(root, 'dist'), { recursive: true, force: true });

execSync('npx tsc -p tsconfig.json --declaration --emitDeclarationOnly --outDir dist', {
  stdio: 'ignore',
  cwd: root,
});

await Promise.all([
  build({
    entryPoints: [resolve(root, 'src/index.ts')],
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    outfile: resolve(root, 'dist/index.js'),
  }),
  build({
    entryPoints: [resolve(root, 'src/index.ts')],
    bundle: true,
    format: 'cjs',
    platform: 'node',
    outfile: resolve(root, 'dist/index.cjs'),
  }),
]);

mkdirSync(resolve(root, 'dist'), { recursive: true });
writeFileSync(resolve(root, 'dist/package.json'), JSON.stringify({ type: 'module' }, null, 2));

console.log('[shared] build OK');