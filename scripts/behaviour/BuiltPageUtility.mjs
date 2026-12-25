import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const DIST = resolve(ROOT, 'dist');

// The built file that answers for a path.
export const page = (path) =>
  resolve(
    DIST,
    path === '/'
      ? 'index.html'
      : path.endsWith('.html')
        ? path.slice(1)
        : `${path.slice(1)}index.html`,
  );
