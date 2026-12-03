import { useEffect } from 'react';
import { META, NOT_FOUND, ORIGIN } from '@constants/seo/MetaConstants.js';
import { canonicalPath } from '@app/utils/routes/PathUtility.js';

const setMeta = (selector, attribute, value) => {
  const element = document.head.querySelector(selector);
  if (element && value) element.setAttribute(attribute, value);
};

// The served document already names its page and the browser has already put
// the reader where the address points, so the first page leaves both alone.
let arrived = false;

// Announces the page after a client-side navigation. Runs inside the page's own boundary, so it
// runs once the page has loaded and the section a hash names exists.
export default function useRouteChange({ pathname, hash }) {
  useEffect(() => {
    if (!arrived) {
      arrived = true;
      return;
    }
    const path = canonicalPath(pathname);
    const meta = META[path] ?? NOT_FOUND;
    document.title = meta.title;
    setMeta('meta[name="description"]', 'content', meta.description);
    setMeta('meta[property="og:title"]', 'content', meta.title);
    setMeta('meta[property="og:description"]', 'content', meta.description);
    setMeta('meta[property="og:url"]', 'content', `${ORIGIN}${path}`);
    setMeta('link[rel="canonical"]', 'href', `${ORIGIN}${path}`);

    // Focus moves to the page itself, so a keyboard or screen reader starts there rather than
    // on the link that has just gone.
    const target = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
    if (target) {
      target.scrollIntoView();
    } else {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
    document.getElementById('main')?.focus({ preventScroll: true });
  }, [pathname, hash]);
}
