import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const distEntry = path.join(currentDir, 'dist', 'index.js');

if (process.env.NODE_ENV === 'production' && fs.existsSync(distEntry)) {
  await import('./dist/index.js');
} else {
  try {
    const { register } = await import('tsx/esm/api');
    register();
    await import('./src/index.ts');
  } catch (err) {
    if (fs.existsSync(distEntry)) {
      await import('./dist/index.js');
    } else {
      throw err;
    }
  }
}
