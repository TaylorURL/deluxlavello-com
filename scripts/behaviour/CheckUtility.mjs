let failures = 0;

// Prints one line per check and counts the ones that fail.
export const check = (label, got, want) => {
  const ok = got === want;
  if (!ok) failures += 1;
  console.log(
    `${ok ? 'ok  ' : 'FAIL'}  ${label}${ok ? '' : `\n        got ${JSON.stringify(got)}\n        want ${JSON.stringify(want)}`}`,
  );
};

export const failureCount = () => failures;
