import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { DIST, page } from './BuiltPageUtility.mjs';
import { check } from './CheckResultService.mjs';

function checkDocuments() {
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
}

function checkClosedPanelStyles() {
  console.log('\nThe closed mega panel takes no clicks');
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

export function checkServedDocuments() {
  checkDocuments();
  checkClosedPanelStyles();
}
