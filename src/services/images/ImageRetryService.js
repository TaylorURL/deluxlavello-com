// Asks once more for a failed image through the head script's
// window.__askImageAgain, which also covers images that fail before the bundle
// loads. Returns true while that one retry is still owed or in flight.
export default function ImageRetryService(node) {
  if (!node || typeof window === 'undefined') return false;
  const ask = window.__askImageAgain;
  return typeof ask === 'function' ? ask(node) === true : false;
}
