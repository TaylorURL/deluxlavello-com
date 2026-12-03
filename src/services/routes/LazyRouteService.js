// A page arrives as its own file, and that file's name carries a hash of what
// is inside it. Every release writes a new set of names and drops the last one,
// so a tab opened before a release and used after it asks for a file that is no
// longer there. The import rejects, and the reader taking the link pays for a
// release they had no part in.
//
// Untouched, that cost is the whole site: the rejection reaches React with no
// boundary over it, the root unmounts, and a reader who was looking at a
// finished page - header, page, footer - watches all of it go white. Three
// things stand between them and that, and the first two are here.
//
// Asking again is the first, and it has to carry a parameter the first request
// did not. A dynamic import is resolved through the browser's module registry,
// and a registry entry that failed is kept: calling import() on the identical
// address again is answered out of that failure without touching the network,
// so a plain second call is not a second attempt at all. A different address is
// a different entry. `retry` is the name the images on this site already use
// for the same reason - static hosting ignores it, and the reporter strips a
// query string before it fingerprints, so a genuine repeat files under the
// fingerprint the first failure did.
//
// Loading the document again is the second, for the file that is genuinely
// gone rather than merely lost on the way. What is stale then is the document
// in the tab, which names a set of files that no longer exists; a fresh one
// names the set that does. The allowance is what keeps that from becoming a
// refresh loop on a page whose file is missing for good - one reload per
// visit, given back as soon as any page arrives, because an import that
// succeeds means this tab is holding a document that matches the site again.
//
// The third is RouteBoundary, for the reader the reload did not help either.
// Once a reload has been asked for, this document is leaving. Any other page
// that fails in it is about to be replaced along with it, so none of them
// throws: an error screen drawn over a document on its way out is a flash the
// reader never needed, and an error filed about a page the reader is about to
// be handed describes nothing that happened to them. The reader who is
// genuinely stuck - offline, or holding a document that already spent its
// reload and still cannot load this page - throws exactly as before, reaches
// the boundary, and is reported.
let reloading = false;

const ALLOWANCE = 'route-reload';
const ATTEMPTS = 3;
const BACKOFF = 350;

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// The address the failed import went looking for. Each of these specifiers is
// rewritten to a real built URL at build time, and the browser names that URL
// in the error it throws, which is the only place it is written down.
function addressIn(error) {
  const found = String(error?.message || '').match(/\bhttps?:\/\/[^\s'"]+/);
  return found ? found[0] : null;
}

function askAgain(address, attempt) {
  const next = new URL(address);
  next.searchParams.set('retry', String(attempt));
  return import(/* @vite-ignore */ next.href);
}

// Private browsing and a blocked-storage setting throw on the property itself
// rather than on the call, so every read of it is guarded.
function store() {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function spent() {
  try {
    return store()?.getItem(ALLOWANCE) === '1';
  } catch {
    // A reload that cannot be counted is the one that loops, so without
    // somewhere to remember it the reader gets the error screen instead.
    return true;
  }
}

function spend() {
  try {
    store()?.setItem(ALLOWANCE, '1');
  } catch {
    return false;
  }
  return true;
}

function restore() {
  try {
    store()?.removeItem(ALLOWANCE);
  } catch {
    // Nowhere to give the allowance back to, which is the same position as
    // never having had one.
  }
}

export default function LazyRouteService(load) {
  return async function arrive() {
    let failure;
    try {
      const page = await load();
      restore();
      return page;
    } catch (error) {
      failure = error;
    }

    const address = addressIn(failure);
    for (let attempt = 2; address && attempt <= ATTEMPTS; attempt += 1) {
      await pause(BACKOFF * (attempt - 1));
      try {
        const page = await askAgain(address, attempt);
        restore();
        return page;
      } catch (error) {
        failure = error;
      }
    }

    // A reader with no connection has nothing to reload into, and would lose
    // the page they can still read for the browser's own offline screen.
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    if (reloading || (!offline && !spent() && spend())) {
      if (!reloading) {
        reloading = true;
        window.location.reload();
      }
      // The document is on its way out. Leaving this unsettled holds the
      // loading boundary where it is, so what is on screen stays until the new
      // document replaces it rather than flashing an error screen first.
      await new Promise(() => {});
    }
    throw failure;
  };
}
