// Retries a lazy page import a release dropped with a `retry` parameter, then reloads the document
// once per visit if that file is really gone. Still failing, it throws to RouteBoundary.
let reloading = false;

const ALLOWANCE = 'route-reload';
const ATTEMPTS = 4;
const BACKOFF = 400;
// Long enough for an answer on a connection that is merely slow.
const STATUS_MS = 4000;

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// The built URL the failed import asked for. The browser names it only in the error it throws,
// because each specifier is rewritten to a real URL at build time.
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
    return true;
  }
}

// A reload that cannot be counted is the one that loops, so the allowance is read back:
// a client whose storage is blocked or cleared on every load is never sent round again.
function spend() {
  try {
    store()?.setItem(ALLOWANCE, '1');
    return store()?.getItem(ALLOWANCE) === '1';
  } catch {
    return false;
  }
}

// A dropped request and a file a release moved throw the same error, so the address is
// asked for directly. Only an answer saying it is gone is worth a reload; no answer at all
// means the connection, and reloading then costs the reader the page they still have.
function askStatus(address) {
  return new Promise((settle) => {
    try {
      const call = new XMLHttpRequest();
      call.open('HEAD', address, true);
      call.timeout = STATUS_MS;
      call.onload = () => settle(call.status);
      call.onerror = () => settle(0);
      call.ontimeout = () => settle(0);
      call.send();
    } catch {
      settle(0);
    }
  });
}

// Unnamed by the browser leaves nothing to ask about, so a reload stays the only recovery.
async function gone(address) {
  if (!address) return true;
  const status = await askStatus(address);
  return status === 404 || status === 410;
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

    // Each wait triples, so a few seconds of lost requests against a file that is still
    // the current one is ridden out here rather than spent on a reload asking the same address.
    const address = addressIn(failure);
    for (let attempt = 2; address && attempt <= ATTEMPTS; attempt += 1) {
      await pause(BACKOFF * 3 ** (attempt - 2));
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
    const missing = reloading || offline ? false : await gone(address);
    if (reloading || (!offline && missing && !spent() && spend())) {
      if (!reloading) {
        reloading = true;
        window.location.reload();
      }
      // The document is on its way out. Never settling keeps what is on screen until the new
      // document replaces it, rather than flashing an error screen first.
      await new Promise(() => {});
    }
    throw failure;
  };
}
