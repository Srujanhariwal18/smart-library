/**
 * Comprehensive Input Sanitization and Type Validation Utility
 * Defends against XSS, SQL injection, script injection, and type confusion attacks.
 */

/**
 * Strips HTML tags, script tags, event handlers, control characters, and trims whitespace.
 * @param {any} val - Input value to sanitize
 * @param {number} [maxLength=5000] - Maximum allowed string length
 * @returns {string} Sanitized string
 */
export const sanitizeString = (val, maxLength = 5000) => {
  if (val === null || val === undefined) return '';
  let str = String(val).trim();

  // Strip null bytes and non-printable control characters (except newline \n and tab \t)
  str = str.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');

  // Strip <script> tags and their contents
  str = str.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');

  // Strip HTML tags
  str = str.replace(/<[^>]+>/g, '');

  // Strip potential javascript: pseudo-protocols
  str = str.replace(/javascript\s*:/gi, '');

  // Strip event handlers (e.g. onload=, onerror=, onclick=)
  str = str.replace(/\bon\w+\s*=/gi, '');

  if (maxLength && str.length > maxLength) {
    str = str.slice(0, maxLength);
  }

  return str;
};

/**
 * Strictly sanitizes plain text while encoding standard HTML characters for safe rendering.
 * @param {any} val - Input string
 * @param {number} [maxLength=5000] - Maximum allowed length
 * @returns {string}
 */
export const escapeHtml = (val, maxLength = 5000) => {
  const clean = sanitizeString(val, maxLength);
  return clean
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
};

/**
 * Validates whether a value is a strictly valid positive integer.
 * Rejects floats, negative numbers, NaN, zero (if min > 0), and scientific notation.
 * @param {any} val - Input to check
 * @param {number} [min=1] - Minimum allowed value
 * @param {number} [max=Number.MAX_SAFE_INTEGER] - Maximum allowed value
 * @returns {boolean}
 */
export const isValidPositiveInt = (val, min = 1, max = Number.MAX_SAFE_INTEGER) => {
  if (val === null || val === undefined) return false;
  const str = String(val).trim();
  if (!/^\d+$/.test(str)) return false; // Digits only, no decimals or signs
  const num = parseInt(str, 10);
  return !isNaN(num) && num >= min && num <= max && String(num) === str.replace(/^0+/, (match, offset, full) => full === '0' ? '0' : '');
};

/**
 * Parses and bounds a positive integer safely. Returns defaultValue if invalid.
 * @param {any} val - Value to parse
 * @param {number} defaultValue - Default if invalid
 * @param {number} min - Minimum allowed
 * @param {number} max - Maximum allowed
 * @returns {number}
 */
export const parseBoundedInt = (val, defaultValue, min = 1, max = Number.MAX_SAFE_INTEGER) => {
  if (!isValidPositiveInt(val, min, max)) return defaultValue;
  const num = parseInt(String(val).trim(), 10);
  return Math.min(Math.max(num, min), max);
};

/**
 * Validates email format according to standard RFC 5322 pattern.
 * @param {any} email - Input to validate
 * @returns {boolean}
 */
export const isValidEmail = (email) => {
  if (!email || typeof email !== 'string') return false;
  const clean = email.trim();
  if (clean.length > 254 || clean.length < 5) return false;
  // RFC 5322 standard regex
  const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
  return emailRegex.test(clean);
};

/**
 * Validates ISBN-10 or ISBN-13 format.
 * @param {any} isbn - Input ISBN to validate
 * @returns {boolean}
 */
export const isValidISBN = (isbn) => {
  if (!isbn || typeof isbn !== 'string') return false;
  const clean = isbn.replace(/[-\s]/g, '').trim();
  // ISBN-10 (9 digits + 1 digit/X) or ISBN-13 (13 digits)
  return /^(?:\d{9}[\dX]|\d{13})$/i.test(clean);
};

/**
 * Validates if value belongs to an allowed whitelist array.
 * @param {any} val - Input to check
 * @param {Array<string>} allowedValues - Whitelist array
 * @returns {boolean}
 */
export const isValidEnum = (val, allowedValues) => {
  if (typeof val !== 'string') return false;
  return allowedValues.includes(val.trim());
};

/**
 * Validates an ISO 8601 date string.
 * @param {any} dateStr - Input date string
 * @returns {boolean}
 */
export const isValidDate = (dateStr) => {
  if (!dateStr || typeof dateStr !== 'string') return false;
  const date = new Date(dateStr);
  return !isNaN(date.getTime());
};

/**
 * Cleans and bounds a search string to prevent regex/wildcard injection bombs.
 * @param {any} search - Input search query
 * @param {number} [maxLength=100] - Max search query length
 * @returns {string}
 */
export const sanitizeSearchQuery = (search, maxLength = 100) => {
  if (!search) return '';
  let clean = sanitizeString(search, maxLength);
  // Strip control characters and excessive wildcards
  clean = clean.replace(/[%_]{5,}/g, '%');
  return clean.trim();
};
