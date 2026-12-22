/**
 * One email check for the catalogue form in the browser and on the server (issue #69, D1).
 * The pattern is the zod email pattern (`z.regexes.email`). A unit test keeps the two equal.
 * The browser does not import zod, so the bundle stays small. zod 4.6 changed the pattern
 * (no lookahead), so a zod update can need a new copy here.
 */
export const EMAIL_PATTERN =
  /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/

export const EMAIL_MAX_LENGTH = 320

/** Expects a trimmed value. */
export const isValidEmail = (email: string): boolean =>
  email.length <= EMAIL_MAX_LENGTH && EMAIL_PATTERN.test(email)
