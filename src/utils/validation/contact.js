// Shared checks for contact fields. The database must repeat any rule that matters for security.

/** Returns a Ghana number as +233XXXXXXXXX, or null when it is not a valid Ghana number. */
export const normalizeGhanaPhone = value => {
  const compact = String(value ?? '').replace(/[\s().-]/g, '');
  const match = compact.match(/^(?:\+233|00233|233|0)([235]\d{8})$/);
  return match ? `+233${match[1]}` : null;
};

export const isValidEmail = value => /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(String(value ?? '').trim());

/** Local calendar date as YYYY-MM-DD, the format used by date inputs. */
export const todayInputValue = (now = new Date()) =>
  [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');

export const PHONE_ERROR = 'Enter a valid Ghana phone number, for example 024 123 4567.';
export const EMAIL_ERROR = 'Enter a valid email address, for example name@example.com.';
export const MIN_PASSWORD_LENGTH = 12;

// Keep these the same as the password settings in Supabase, which make the final check.
export const PASSWORD_RULES = [
  { label: `At least ${MIN_PASSWORD_LENGTH} characters`, test: value => value.length >= MIN_PASSWORD_LENGTH },
  { label: 'A capital letter', test: value => /[A-Z]/.test(value) },
  { label: 'A small letter', test: value => /[a-z]/.test(value) },
  { label: 'A number', test: value => /[0-9]/.test(value) },
  { label: 'A symbol, such as ! or -', test: value => /[!@#$%^&*()_+\-=[\]{};'\\:"|<>?,./`~]/.test(value) },
];

/** Says what is wrong with a new password, or returns an empty string when it is acceptable. */
export const passwordProblem = (password, email = '') => {
  const missing = PASSWORD_RULES.filter(rule => !rule.test(password)).map(rule => rule.label.toLowerCase());
  if (missing.length) return `Your password still needs: ${missing.join('; ')}.`;
  const plain = password.toLowerCase();
  if (plain.includes('mango-bicycle')) return 'Please make up your own password. The example is public.';
  const name = String(email).split('@')[0].toLowerCase();
  if (name.length > 3 && plain.includes(name)) return 'Do not use your email name in your password.';
  return '';
};
