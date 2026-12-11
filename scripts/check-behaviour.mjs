// Loads each built page into a DOM, adopts it with the app and asserts what a reader would see.
// Run after a build: `npm test` does both.

import { readFileSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';
import { build } from 'vite';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = resolve(ROOT, 'dist');
const OUT = resolve(ROOT, 'node_modules/.delux-behaviour');

let failures = 0;
const check = (label, got, want) => {
  const ok = got === want;
  if (!ok) failures += 1;
  console.log(
    `${ok ? 'ok  ' : 'FAIL'}  ${label}${ok ? '' : `\n        got ${JSON.stringify(got)}\n        want ${JSON.stringify(want)}`}`,
  );
};

const page = (path) =>
  resolve(
    DIST,
    path === '/'
      ? 'index.html'
      : path.endsWith('.html')
        ? path.slice(1)
        : `${path.slice(1)}index.html`,
  );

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
    ssr: resolve(ROOT, 'scripts/behaviour/client.jsx'),
    outDir: OUT,
    emptyOutDir: true,
    copyPublicDir: false,
  },
});
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
makeDom('<!doctype html><html><body></body></html>', 'https://deluxlavello.com/');
const { hydrate, act } = await import(pathToFileURL(resolve(OUT, 'client.js')).href);

const settle = async () => {
  for (let i = 0; i < 5; i += 1) {
    await act(async () => {
      await new Promise((done) => setTimeout(done, 20));
    });
  }
};

const load = async (path, options) => {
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

const click = async (element) => {
  await act(async () => {
    element.dispatchEvent(
      new globalThis.window.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }),
    );
  });
  await settle();
};

const unmount = (root) => act(() => root.unmount());

const text = (document, selector) => document.querySelector(selector)?.textContent.trim();

console.log('Every page is adopted without a mismatch');
for (const path of ['/', '/services/', '/about/', '/education/', '/contact/', '/privacy/']) {
  const { errors, root } = await load(path);
  check(
    `${path} adopted cleanly`,
    errors.length ? String(errors[0]).slice(0, 160) : 'clean',
    'clean',
  );
  await unmount(root);
}
{
  const { window, errors, root } = await load('/404.html');
  check(
    '404 document renders its page',
    text(window.document, 'main h1'),
    'This page does not exist',
  );
  check('404 adopted cleanly', errors.length ? String(errors[0]).slice(0, 160) : 'clean', 'clean');
  await unmount(root);
}

console.log('\nEnglish by default');
{
  const { document, root } = await load('/');
  check('html lang', document.documentElement.lang, 'en');
  check('hero heading', text(document, 'main h1'), 'Build credit that opens doors.');
  check('index entry', text(document, '.index b'), 'Credit Building');
  check('nav cta', text(document, '.site-nav .btn--gold'), 'Schedule a Consultation');
  check('theme resolved', document.documentElement.getAttribute('data-theme'), 'light');
  check('lang trigger', text(document, '[data-picker="lang"] [data-picker-value]'), 'EN');
  await unmount(root);
}

console.log('\nSpanish when stored');
{
  const { document, root } = await load('/', { lang: 'es' });
  check('html lang', document.documentElement.lang, 'es');
  check('hero heading', text(document, 'main h1'), 'Construya crédito que le abra puertas.');
  check('index entry', text(document, '.index b'), 'Construcción de Crédito');
  check('nav cta', text(document, '.site-nav .btn--gold'), 'Agende una Consulta');
  check(
    'document title',
    document.title,
    'Delux Financial Solutions | Educación Crediticia en Houston, TX',
  );
  check('image alt', document.querySelector('.plate__frame img').alt.slice(0, 13), 'Darian Avello');
  check('lang trigger', text(document, '[data-picker="lang"] [data-picker-value]'), 'ES');
  check(
    'lang checked',
    document.querySelector('#picker-lang [data-value="es"]').getAttribute('aria-checked'),
    'true',
  );

  console.log('\nSwitching back to English restores the source text');
  await click(document.querySelector('#picker-lang [data-value="en"]'));
  check('hero heading', text(document, 'main h1'), 'Build credit that opens doors.');
  check(
    'document title',
    document.title,
    'Delux Financial Solutions | Credit Education in Houston, TX',
  );
  check('html lang', document.documentElement.lang, 'en');
  await unmount(root);
}

console.log('\nSpanish follows the reader to the next page');
{
  const { document, root } = await load('/', { lang: 'es' });
  await click(document.querySelector('.site-nav a[href="/about/"]'));
  check('about heading', text(document, 'main h1'), 'Crédito que usted entiende y controla');
  check('about title', document.title.startsWith('Nosotros'), true);
  await unmount(root);
}

console.log('\nTheme picker');
{
  const { document, root } = await load('/');
  const trigger = document.querySelector('[data-picker="theme"] .picker__trigger');
  const menu = document.querySelector('#picker-theme');
  check('menu starts hidden', menu.hidden, true);
  await click(trigger);
  check('menu opens', menu.hidden, false);
  check('trigger expanded', trigger.getAttribute('aria-expanded'), 'true');
  await click(document.querySelector('#picker-theme [data-value="dark"]'));
  check('theme applied', document.documentElement.getAttribute('data-theme'), 'dark');
  check('choice recorded', document.documentElement.getAttribute('data-theme-choice'), 'dark');
  check('stored', globalThis.localStorage.getItem('delux-theme'), 'dark');
  check('menu closes', menu.hidden, true);
  check(
    'dark checked',
    document.querySelector('#picker-theme [data-value="dark"]').getAttribute('aria-checked'),
    'true',
  );
  check(
    'system unchecked',
    document.querySelector('#picker-theme [data-value="system"]').getAttribute('aria-checked'),
    'false',
  );
  check('trigger names value', trigger.getAttribute('aria-label'), 'Theme: Dark');
  await unmount(root);
}

console.log('\nStored theme wins over the default');
{
  const { document, root } = await load('/', { theme: 'gray' });
  check('theme applied', document.documentElement.getAttribute('data-theme'), 'gray');
  check(
    'slate checked',
    document.querySelector('#picker-theme [data-value="gray"]').getAttribute('aria-checked'),
    'true',
  );
  await unmount(root);
}

console.log('\nMoving between pages');
{
  const { document, root } = await load('/');
  await click(document.querySelector('.site-nav a[href="/education/"]'));
  check('education heading', text(document, 'main h1'), 'Credit, in plain language');
  check(
    'education title',
    document.title,
    'Credit Education and Resources | Delux Financial Solutions',
  );
  check(
    'canonical follows',
    document.querySelector('link[rel="canonical"]').getAttribute('href'),
    'https://deluxlavello.com/education/',
  );
  check(
    'nav marks the page',
    document.querySelector('.site-nav a[href="/education/"]').getAttribute('aria-current'),
    'page',
  );
  await unmount(root);
}

console.log('\nThe consultation button');
{
  const home = await load('/');
  check(
    'leads to contact',
    home.document.querySelector('.site-nav .btn--gold').getAttribute('href'),
    '/contact/',
  );
  await unmount(home.root);
  const contact = await load('/contact/');
  check(
    'leads on to booking from contact',
    contact.document.querySelector('.site-nav .btn--gold').getAttribute('href'),
    'https://info.deluxlavello.com/consultation',
  );
  await unmount(contact.root);
}

console.log('\nThe menu and the services panel');
{
  const { document, root } = await load('/');
  const panel = document.querySelector('.mega-panel');
  check('panel starts inert', panel.hasAttribute('inert'), true);
  await click(document.querySelector('.nav-group__trigger'));
  check('panel opens', panel.classList.contains('is-open'), true);
  check('panel takes the pointer', panel.hasAttribute('inert'), false);
  await act(async () => {
    document.dispatchEvent(
      new globalThis.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );
  });
  check('escape closes it', panel.classList.contains('is-open'), false);
  const toggle = document.querySelector('.nav-toggle');
  await click(toggle);
  check('menu opens', document.querySelector('.site-nav').classList.contains('is-open'), true);
  check('toggle expanded', toggle.getAttribute('aria-expanded'), 'true');
  await unmount(root);
}

console.log('\nEvery page carries its own Spanish');
for (const path of ['/about/', '/services/', '/privacy/', '/terms/', '/404.html']) {
  const { document, root } = await load(path, { lang: 'es' });
  const dict = JSON.parse(document.getElementById('i18n-es').textContent);
  const left = [...document.querySelectorAll('h1, h2')]
    .map((h) => h.textContent.trim())
    .filter((h) => dict[h]);
  check(`${path} headings translated`, left.length, 0);
  await unmount(root);
}

console.log('\nThe served documents');
for (const path of ['/', '/services/credit-building/', '/education/', '/disclaimer/']) {
  const html = readFileSync(page(path), 'utf8');
  check(
    `${path} canonical`,
    html.includes(`<link rel="canonical" href="https://deluxlavello.com${path}" />`),
    true,
  );
  check(`${path} structured data`, /<script type="application\/ld\+json">/.test(html), true);
  check(`${path} holds its page`, /<main[^>]*>[\s\S]*<h1/.test(html), true);
}
{
  const html = readFileSync(resolve(DIST, '404.html'), 'utf8');
  check(
    '404 is kept out of the index',
    html.includes('<meta name="robots" content="noindex, follow" />'),
    true,
  );
}

console.log('\nThe closed mega panel takes no clicks');
{
  // It is a fixed layer above the header that covers a phone's viewport, so with only
  // opacity: 0 it is invisible yet still swallows every click on the page behind it.
  const css = readdirSync(resolve(DIST, 'assets')).find((f) => /^index-.*\.css$/.test(f));
  const sheet = readFileSync(resolve(DIST, 'assets', css), 'utf8');
  const closed = sheet.match(/\.mega-panel:not\(\.is-open\)\{([^}]*)\}/);
  check('closed panel rule exists', Boolean(closed), true);
  check(
    'closed panel ignores the pointer',
    /pointer-events:\s*none/.test(closed ? closed[1] : ''),
    true,
  );
  check('closed panel is hidden', /visibility:\s*hidden/.test(closed ? closed[1] : ''), true);
}

console.log('\nA lost image is asked again before the app has hydrated');
{
  // The header mark loads before the bundle, so its retry lives in the head
  // script; these run that script with nothing hydrated.
  const open = () => {
    const dom = new JSDOM(readFileSync(page('/'), 'utf8'), {
      url: 'https://deluxlavello.com/',
      runScripts: 'dangerously',
    });
    const reports = [];
    dom.window.navigator.sendBeacon = (endpoint, body) => {
      reports.push(JSON.parse(body));
      return true;
    };
    return { dom, window: dom.window, reports };
  };
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const decoded = (node, width) => {
    Object.defineProperty(node, 'complete', { value: true, configurable: true });
    Object.defineProperty(node, 'naturalWidth', { value: width, configurable: true });
  };

  const recovered = open();
  const mark = recovered.window.document.querySelector('img.brand__mark');
  const source = recovered.window.document.querySelector('.brand source');
  check(
    'the served markup carries no handler of its own',
    mark.getAttributeNames().filter((name) => name.startsWith('on')).length,
    0,
  );
  mark.dispatchEvent(new recovered.window.Event('error'));
  await wait(1500);
  check(
    'the webp candidates are asked again',
    source.getAttribute('srcset'),
    '/brand/logo-mark-148.webp?retry=1 148w, /brand/logo-mark-296.webp?retry=1 296w',
  );
  check(
    'the png fallback is asked again',
    mark.getAttribute('src'),
    '/brand/logo-mark-148.png?retry=1',
  );
  // The second attempt arrives, so nothing was missing from the page the
  // reader was looking at and there is nothing to report.
  decoded(mark, 148);
  await wait(3000);
  check('a recovered image is not reported', recovered.reports.length, 0);
  recovered.dom.window.close();

  // A <picture> resolves once, so after a failed webp the second ask empties
  // the <source> srcsets and falls back to the png.
  const fellBack = open();
  const png = fellBack.window.document.querySelector('img.brand__mark');
  const offered = fellBack.window.document.querySelector('.brand source');
  Object.defineProperty(png, 'currentSrc', {
    value: 'https://deluxlavello.com/brand/logo-mark-148.webp',
    configurable: true,
  });
  png.dispatchEvent(new fellBack.window.Event('error'));
  await wait(1500);
  png.dispatchEvent(new fellBack.window.Event('error'));
  await wait(1500);
  check('the webp is no longer offered', offered.getAttribute('srcset'), '');
  check('the png is asked for', png.getAttribute('src'), '/brand/logo-mark-148.png');
  check('the retry parameter is off the fallback', png.getAttribute('srcset'), null);
  decoded(png, 148);
  await wait(4500);
  check('an image recovered by its fallback is not reported', fellBack.reports.length, 0);
  fellBack.dom.window.close();

  const lost = open();
  const gone = lost.window.document.querySelector('img.brand__mark');
  Object.defineProperty(gone, 'currentSrc', {
    value: 'https://deluxlavello.com/brand/logo-mark-148.webp',
    configurable: true,
  });
  gone.dispatchEvent(new lost.window.Event('error'));
  await wait(1500);
  gone.dispatchEvent(new lost.window.Event('error'));
  await wait(1500);
  // Every address the element has is spent, so nothing is asked a third time.
  gone.dispatchEvent(new lost.window.Event('error'));
  await wait(1500);
  check('nothing is asked a third time', gone.getAttribute('src'), '/brand/logo-mark-148.png');
  await wait(3200);
  check('an image that never arrived is reported once', lost.reports.length, 1);
  check(
    'the report names the file the reader lost',
    lost.reports[0] && lost.reports[0].message,
    'Failed to load img: https://deluxlavello.com/brand/logo-mark-148.webp',
  );
  // The read is taken once per element rather than once per failed attempt,
  // so waiting past the window of the last one adds no second report.
  await wait(2500);
  check('and not once per attempt', lost.reports.length, 1);
  lost.dom.window.close();

  // A stalled request fires no error event, so none is dispatched here: the
  // mark simply never arrives.
  const stalled = open();
  const hung = stalled.window.document.querySelector('img.brand__mark');
  const held = stalled.window.document.querySelector('.brand source');
  await wait(3600);
  check(
    'a stalled first attempt is asked again without any error event',
    held.getAttribute('srcset'),
    '/brand/logo-mark-148.webp?retry=1 148w, /brand/logo-mark-296.webp?retry=1 296w',
  );
  await wait(3400);
  check(
    'a stalled second attempt reaches the png underneath it',
    hung.getAttribute('src'),
    '/brand/logo-mark-148.png',
  );
  check('and the webp is no longer offered', held.getAttribute('srcset'), '');
  decoded(hung, 148);
  await wait(4500);
  check('a mark recovered off a stalled request is not reported', stalled.reports.length, 0);
  stalled.dom.window.close();

  // A second request still in flight when the window closes is not reported:
  // the read waits until no attempt is left.
  const slow = open();
  const late = slow.window.document.querySelector('img.brand__mark');
  Object.defineProperty(late, 'currentSrc', {
    value: 'https://deluxlavello.com/brand/logo-mark-148.webp',
    configurable: true,
  });
  late.dispatchEvent(new slow.window.Event('error'));
  await wait(4600);
  check('nothing is filed while an attempt is still on the wire', slow.reports.length, 0);
  decoded(late, 74);
  await wait(4600);
  check('and nothing is filed once it arrives', slow.reports.length, 0);
  slow.dom.window.close();
}

console.log('\nOnly the files this site serves are reported');
{
  // Chrome's translator injects a stylesheet from www.gstatic.com. This site does not serve it,
  // nothing the reader needs is lost when it fails, and no change here can reach it.
  const open = () => {
    const dom = new JSDOM(readFileSync(page('/'), 'utf8'), {
      url: 'https://deluxlavello.com/',
      runScripts: 'dangerously',
    });
    const reports = [];
    dom.window.navigator.sendBeacon = (endpoint, body) => {
      reports.push(JSON.parse(body));
      return true;
    };
    return { dom, window: dom.window, reports };
  };
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const fail = (window, node, address, attribute) => {
    node.setAttribute(attribute, address);
    window.document.head.appendChild(node);
    node.dispatchEvent(new window.Event('error'));
  };

  const injected = open();
  const foreign = injected.window.document.createElement('link');
  foreign.rel = 'stylesheet';
  fail(
    injected.window,
    foreign,
    'https://www.gstatic.com/_/translate_http/_/ss/k=translate_http.tr.x/m=el_main_css',
    'href',
  );
  check('a stylesheet from another host is not reported', injected.reports.length, 0);

  const ours = injected.window.document.createElement('link');
  ours.rel = 'stylesheet';
  fail(injected.window, ours, '/assets/site-missing.css', 'href');
  check('a stylesheet of this site is asked again before any report', injected.reports.length, 0);
  const ask = (n) =>
    injected.window.document.querySelector(`link[href="/assets/site-missing.css?retry=${n}"]`);
  check('the second ask carries the retry parameter', Boolean(ask(1)), true);
  ask(1).dispatchEvent(new injected.window.Event('error'));
  check('a failed second ask is not reported while another is due', injected.reports.length, 0);
  check('the next ask waits rather than going at once', Boolean(ask(2)), false);
  injected.window.dispatchEvent(new injected.window.Event('online'));
  check('and goes as soon as the browser is back online', Boolean(ask(2)), true);
  ask(2).dispatchEvent(new injected.window.Event('error'));
  injected.window.dispatchEvent(new injected.window.Event('online'));
  ask(3).dispatchEvent(new injected.window.Event('error'));
  injected.window.dispatchEvent(new injected.window.Event('online'));
  check('nothing is reported while any ask is left', injected.reports.length, 0);
  ask(4).dispatchEvent(new injected.window.Event('error'));
  check('a stylesheet that never arrives is reported', injected.reports.length, 1);
  check(
    'and the report names the file rather than the address it was retried at',
    injected.reports[0] && injected.reports[0].message,
    'Failed to load link: https://deluxlavello.com/assets/site-missing.css',
  );
  ask(4).dispatchEvent(new injected.window.Event('error'));
  ask(1).dispatchEvent(new injected.window.Event('error'));
  injected.window.dispatchEvent(new injected.window.Event('online'));
  check(
    'nothing is asked past the last ask',
    injected.window.document.querySelectorAll('link[href^="/assets/site-missing.css"]').length,
    5,
  );
  check('and the sheet is reported once however often it fails', injected.reports.length, 1);

  // An image from another host is left alone as well: asking again would put
  // a second request to somebody else's server on the reader's connection.
  const elsewhereImage = injected.window.document.createElement('img');
  fail(injected.window, elsewhereImage, 'https://www.gstatic.com/x.png', 'src');
  await wait(5000);
  check('an image from another host is not reported', injected.reports.length, 1);
  check(
    'and it is not asked again',
    elsewhereImage.getAttribute('src'),
    'https://www.gstatic.com/x.png',
  );
  injected.dom.window.close();
}

console.log('\nA lost page stylesheet is asked again rather than leaving the reader unstyled');
{
  // The sheet carries the whole page's appearance and is linked before the bundle
  // runs, so its recovery lives in the head script; this runs that script.
  const dom = new JSDOM(readFileSync(page('/'), 'utf8'), {
    url: 'https://deluxlavello.com/',
    runScripts: 'dangerously',
  });
  const reports = [];
  dom.window.navigator.sendBeacon = (endpoint, body) => {
    reports.push(JSON.parse(body));
    return true;
  };
  const sheets = () => [...dom.window.document.querySelectorAll('link[rel="stylesheet"]')];
  const sheet = sheets()[0];
  const href = sheet.getAttribute('href');
  check('the page links its stylesheet', /^\/assets\/index-.*\.css$/.test(href), true);
  check('the served markup carries no handler of its own', sheet.hasAttribute('onerror'), false);
  sheet.dispatchEvent(new dom.window.Event('error'));
  const again = sheets()[1];
  check('a second ask is linked', Boolean(again), true);
  check(
    'it asks for the same file past the failed one',
    again && again.getAttribute('href'),
    `${href}?retry=1`,
  );
  check(
    'it keeps the sharing the first one had',
    again && again.getAttribute('crossorigin'),
    sheet.getAttribute('crossorigin'),
  );
  check('and nothing is reported while it is on the wire', reports.length, 0);
  again.dispatchEvent(new dom.window.Event('error'));
  check('a second ask lost with the connection is not reported yet', reports.length, 0);
  await new Promise((done) => setTimeout(done, 2200));
  const third = sheets().find((node) => node.getAttribute('href') === `${href}?retry=2`);
  check('a few seconds later the sheet is asked again', Boolean(third), true);
  third.dispatchEvent(new dom.window.Event('error'));
  dom.window.dispatchEvent(new dom.window.Event('online'));
  sheets()
    .find((node) => node.getAttribute('href') === `${href}?retry=3`)
    .dispatchEvent(new dom.window.Event('error'));
  dom.window.dispatchEvent(new dom.window.Event('online'));
  check('nothing is reported while any ask is left', reports.length, 0);
  sheets()
    .find((node) => node.getAttribute('href') === `${href}?retry=4`)
    .dispatchEvent(new dom.window.Event('error'));
  check('a stylesheet that never arrives is reported once', reports.length, 1);
  check(
    'and the report names the file the reader lost',
    reports[0] && reports[0].message,
    `Failed to load link: https://deluxlavello.com${href}`,
  );
  dom.window.close();
}

console.log(failures ? `\n${failures} failing` : '\nall checks pass');
process.exit(failures ? 1 : 0);
