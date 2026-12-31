import { check } from './CheckResultService.mjs';
import { act, click, load, unmount } from './PageLoadService.mjs';

const text = (document, selector) => document.querySelector(selector)?.textContent.trim();

async function checkAdoption() {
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
    check(
      '404 adopted cleanly',
      errors.length ? String(errors[0]).slice(0, 160) : 'clean',
      'clean',
    );
    await unmount(root);
  }
}

async function checkEnglishByDefault() {
  console.log('\nEnglish by default');
  const { document, root } = await load('/');
  check('html lang', document.documentElement.lang, 'en');
  check('hero heading', text(document, 'main h1'), 'Build credit that opens doors.');
  check('index entry', text(document, '.index b'), 'Credit Building');
  check('nav cta', text(document, '.site-nav .btn--gold'), 'Schedule a Consultation');
  check('theme resolved', document.documentElement.getAttribute('data-theme'), 'light');
  check('lang trigger', text(document, '[data-picker="lang"] [data-picker-value]'), 'EN');
  await unmount(root);
}

async function checkStoredSpanish() {
  console.log('\nSpanish when stored');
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

async function checkSpanishAcrossPages() {
  console.log('\nSpanish follows the reader to the next page');
  const { document, root } = await load('/', { lang: 'es' });
  await click(document.querySelector('.site-nav a[href="/about/"]'));
  check('about heading', text(document, 'main h1'), 'Crédito que usted entiende y controla');
  check('about title', document.title.startsWith('Nosotros'), true);
  await unmount(root);
}

async function checkThemePicker() {
  console.log('\nTheme picker');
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

async function checkStoredTheme() {
  console.log('\nStored theme wins over the default');
  const { document, root } = await load('/', { theme: 'gray' });
  check('theme applied', document.documentElement.getAttribute('data-theme'), 'gray');
  check(
    'slate checked',
    document.querySelector('#picker-theme [data-value="gray"]').getAttribute('aria-checked'),
    'true',
  );
  await unmount(root);
}

async function checkPageChange() {
  console.log('\nMoving between pages');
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

async function checkConsultationButton() {
  console.log('\nThe consultation button');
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

async function checkMenus() {
  console.log('\nThe menu and the services panel');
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

async function checkSpanishHeadings() {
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
}

// One at a time: each page becomes the global DOM while it is checked.
export async function checkHydratedPages() {
  await checkAdoption();
  await checkEnglishByDefault();
  await checkStoredSpanish();
  await checkSpanishAcrossPages();
  await checkThemePicker();
  await checkStoredTheme();
  await checkPageChange();
  await checkConsultationButton();
  await checkMenus();
  await checkSpanishHeadings();
}
