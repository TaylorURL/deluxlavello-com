// Runs the head script of the built home page with nothing hydrated.

import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { page } from './BuiltPageUtility.mjs';
import { check } from './CheckResultService.mjs';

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

// The header mark loads before the bundle, so its retry lives in the head script.
async function checkLostImage() {
  console.log('\nA lost image is asked again before the app has hydrated');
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

async function checkForeignFiles() {
  console.log('\nOnly the files this site serves are reported');
  // Chrome's translator injects a stylesheet from www.gstatic.com. This site does not serve it,
  // nothing the reader needs is lost when it fails, and no change here can reach it.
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

async function checkLostStylesheet() {
  console.log('\nA lost page stylesheet is asked again rather than leaving the reader unstyled');
  // The sheet carries the whole page's appearance and is linked before the bundle
  // runs, so its recovery lives in the head script; this runs that script.
  const { dom, reports } = open();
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

export async function checkHeadScript() {
  await checkLostImage();
  await checkForeignFiles();
  await checkLostStylesheet();
}
