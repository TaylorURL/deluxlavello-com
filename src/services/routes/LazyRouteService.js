// Wraps a lazy page import so a file dropped by a release is asked for again
// with a `retry` parameter (the browser caches a failed import under its exact
// address), then the document reloads once per visit; the allowance comes back
// when any page arrives. Still failing, it throws to RouteBoundary.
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
