// Asks again for a failed image through the head script's window.__askImageAgain.
// Returns true while that one retry is still owed or in flight.
export default function ImageRetryService(node) {
  if (!node || typeof window === 'undefined') return false;
  const ask = window.__askImageAgain;
  return typeof ask === 'function' ? ask(node) === true : false;
}
