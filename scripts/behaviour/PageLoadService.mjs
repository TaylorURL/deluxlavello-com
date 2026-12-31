// Compiles the app when first imported, then loads built pages into a DOM and adopts them with it.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';
import { build } from 'vite';
import { ROOT, page } from './BuiltPageUtility.mjs';

const OUT = resolve(ROOT, 'node_modules/.delux-behaviour');

// A DOM becomes the global one, because the app reads window and document the
// way a browser hands them over.
const GLOBALS = [
  'window',
  'document',
  'navigator',
  'location',
  'localStorage',
  'Node',
  'NodeFilter',
  'HTMLElement',
  'HTMLIFrameElement',
  'Element',
  'Event',
  'MouseEvent',
  'KeyboardEvent',
  'MutationObserver',
  'IntersectionObserver',
  'getComputedStyle',
  'requestAnimationFrame',
  'cancelAnimationFrame',
];

const makeDom = (html, url, { theme, lang } = {}) => {
  const dom = new JSDOM(html, { url, pretendToBeVisual: true });
  const { window } = dom;
  const store = new Map();
  if (theme) store.set('delux-theme', theme);
  if (lang) store.set('delux-lang', lang);
  Object.defineProperty(window, 'localStorage', {
    value: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
  });
  // JSDOM has no layout, so it ships neither of these.
  window.IntersectionObserver = class {
    observe() {}
    disconnect() {}
  };
  window.matchMedia = (query) => ({
    matches: query.includes('prefers-color-scheme: dark'),
    addEventListener() {},
    removeEventListener() {},
  });
  window.scrollTo = () => {};
  window.HTMLElement.prototype.scrollIntoView = () => {};
  // The head bootstrap does this before the first paint in a browser.
  const root = window.document.documentElement;
  root.setAttribute('data-theme-choice', theme || 'light');
  root.setAttribute('data-theme', !theme ? 'light' : theme === 'system' ? 'dark' : theme);
  for (const name of GLOBALS) {
    Object.defineProperty(globalThis, name, {
      value: window[name],
      configurable: true,
      writable: true,
    });
  }
  return window;
};

// Compiled against React's development build: only that one carries act() and reports
// markup that differs from what it would have drawn.
process.env.NODE_ENV = 'development';
await build({
  root: ROOT,
  mode: 'development',
  logLevel: 'warn',
  build: {
    ssr: resolve(ROOT, 'scripts/behaviour/PageHydrationService.jsx'),
    outDir: OUT,
    emptyOutDir: true,
    copyPublicDir: false,
  },
});
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
makeDom('<!doctype html><html><body></body></html>', 'https://deluxlavello.com/');
const { hydrate, act } = await import(pathToFileURL(resolve(OUT, 'PageHydrationService.js')).href);

const settle = async () => {
  for (let i = 0; i < 5; i += 1) {
    await act(async () => {
      await new Promise((done) => setTimeout(done, 20));
    });
  }
};

export { act };

export const load = async (path, options) => {
  const window = makeDom(
    readFileSync(page(path), 'utf8'),
    `https://deluxlavello.com${path}`,
    options,
  );
  const consoleErrors = [];
  const original = console.error;
  console.error = (...args) => consoleErrors.push(args.join(' '));
  const { root, errors } = await hydrate(window.document.getElementById('root'));
  await settle();
  console.error = original;
  return { window, document: window.document, root, errors: [...errors, ...consoleErrors] };
};

export const click = async (element) => {
  await act(async () => {
    element.dispatchEvent(
      new globalThis.window.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }),
    );
  });
  await settle();
};

export const unmount = (root) => act(() => root.unmount());
