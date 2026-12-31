const ATTEMPTS = 3;
// Milliseconds before the first new ask; each later wait triples.
const BACKOFF = 400;

// Counted across every import, so no address is asked twice: the browser keeps a failed import
// under the address it failed at.
let asked = 1;

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// The built URL the failed import asked for. The browser names it only in the error it throws,
// because each specifier is rewritten to a real URL at build time.
export function addressIn(error) {
  const found = String(error?.message || '').match(/\bhttps?:\/\/[^\s'"]+/);
  return found ? found[0] : null;
}

function askAgain(address) {
  const next = new URL(address);
  asked += 1;
  next.searchParams.set('retry', String(asked));
  return import(/* @vite-ignore */ next.href);
}

// Returns the module once a new ask for it arrives. Throws the last failure when none does, or
// the first one when there is no address to ask.
export async function importAgain(address, failure) {
  let last = failure;
  for (let attempt = 0; address && attempt < ATTEMPTS; attempt += 1) {
    await pause(BACKOFF * 3 ** attempt);
    try {
      return await askAgain(address);
    } catch (error) {
      last = error;
    }
  }
  throw last;
}
