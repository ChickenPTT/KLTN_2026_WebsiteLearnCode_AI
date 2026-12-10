import esbuild from 'esbuild';
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const testFiles = [
  path.join(rootDir, 'tests', 'difficulty.test.ts'),
  path.join(rootDir, 'tests', 'progress.test.ts'),
];
const tempDir = path.join(rootDir, '.temp-tests');

if (!fs.existsSync(tempDir)) {
  fs.mkdirSync(tempDir, { recursive: true });
}

try {
  await esbuild.build({
    entryPoints: testFiles,
    outdir: tempDir,
    bundle: true,
    format: 'esm',
    platform: 'node',
    alias: {
      '@': path.join(rootDir, 'src'),
    },
    define: {
      'import.meta.env.VITE_API_BASE_URL': '""',
    },
  });

  const outFiles = testFiles.map((file) => path.join(tempDir, path.basename(file).replace(/\.ts$/, '.js')));
  const child = spawn(process.execPath, ['--test', ...outFiles], {
    stdio: 'inherit',
    cwd: rootDir,
  });

  child.on('exit', (code) => {
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
    process.exit(code ?? 0);
  });
} catch (err) {
  console.error('Lỗi khi biên dịch test:', err);
  try {
    fs.rmSync(tempDir, { recursive: true, force: true });
  } catch {
    // ignore
  }
  process.exit(1);
}
