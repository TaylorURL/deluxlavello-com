// Each node remembers its English and the text shown in its place; a node
// holding neither was rewritten by React, and that text is the new English.

const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'svg', 'CODE']);
export const LABELS = ['aria-label', 'alt', 'title'];

export const tidy = (text) => text.replace(/\s+/g, ' ').trim();

const texts = new WeakMap();
const labels = new WeakMap();
let englishTitle = null;
let shownTitle = null;

const lookup = (words, english) => (words ? (words[tidy(english)] ?? null) : null);

const rewriteText = (node, words) => {
  let seen = texts.get(node);
  if (!seen || (node.nodeValue !== seen.english && node.nodeValue !== seen.shown)) {
    seen = { english: node.nodeValue, shown: node.nodeValue };
    texts.set(node, seen);
  }
  const spanish = lookup(words, seen.english);
  const next =
    spanish === null
      ? seen.english
      : `${seen.english.match(/^\s*/)[0]}${spanish}${seen.english.match(/\s*$/)[0]}`;
  if (node.nodeValue !== next) node.nodeValue = next;
  seen.shown = next;
};

const rewriteLabels = (element, words) => {
  let seen = labels.get(element);
  if (!seen) {
    seen = {};
    labels.set(element, seen);
  }
  for (const name of LABELS) {
    const value = element.getAttribute(name);
    if (value === null) continue;
    const slot = seen[name];
    if (!slot || (value !== slot.english && value !== slot.shown))
      seen[name] = { english: value, shown: value };
    const spanish = lookup(words, seen[name].english);
    const next = spanish === null ? seen[name].english : spanish;
    if (value !== next) element.setAttribute(name, next);
    seen[name].shown = next;
  }
};

// words is the Spanish dictionary, or null for English.
export const translate = (root, words) => {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
      for (let parent = node.parentNode; parent && parent !== root; parent = parent.parentNode) {
        if (SKIP.has(parent.nodeName)) return NodeFilter.FILTER_REJECT;
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  for (let node = walker.nextNode(); node; node = walker.nextNode()) rewriteText(node, words);
  root
    .querySelectorAll('[aria-label], img[alt], [title]')
    .forEach((element) => rewriteLabels(element, words));

  if (document.title !== englishTitle && document.title !== shownTitle)
    englishTitle = document.title;
  shownTitle = (words && lookup(words, englishTitle)) || englishTitle;
  if (document.title !== shownTitle) document.title = shownTitle;
  document.documentElement.lang = words ? 'es' : 'en';
};
