// The firm's year (Central time), not the reader's or the UTC build's: the line it fills names
// the firm, and UTC turns the year over six hours early.
export const firmYear = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric' }).format(
    new Date(),
  );
