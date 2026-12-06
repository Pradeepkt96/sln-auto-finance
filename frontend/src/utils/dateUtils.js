/**
 * Parses a date value, including legacy dd/mm/yyyy strings, without changing its calendar day.
 * @param {string|Date} dateParam
 * @returns {Date|null}
 */
const parseDateParam = (dateParam) => {
  if (!dateParam) return null;

  if (dateParam instanceof Date) {
    return Number.isNaN(dateParam.getTime()) ? null : dateParam;
  }

  if (typeof dateParam !== 'string') return null;

  const displayMatch = dateParam.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (displayMatch) {
    const [, day, month, year] = displayMatch;
    return createValidatedUtcDate(Number(year), Number(month), Number(day));
  }

  const dateOnlyMatch = dateParam.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnlyMatch) {
    const [, year, month, day] = dateOnlyMatch;
    return createValidatedUtcDate(Number(year), Number(month), Number(day));
  }

  const date = new Date(dateParam);
  return Number.isNaN(date.getTime()) ? null : date;
};

const createValidatedUtcDate = (year, month, day) => {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
};

/**
 * Formats a date string or Date object to dd/mm/yyyy
 * @param {string|Date} dateParam 
 * @returns {string}
 */
export const formatDate = (dateParam) => {
  const date = parseDateParam(dateParam);
  if (!date) return '-';

  // Use UTC accessors so a UTC-midnight date like "2026-04-15T00:00:00Z"
  // always renders as 15/04/2026 regardless of the viewer's timezone (e.g. IST +5:30)
  const day   = String(date.getUTCDate()).padStart(2, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const year  = date.getUTCFullYear();

  return `${day}/${month}/${year}`;
};

/**
 * Formats a date string to yyyy-mm-dd (required for HTML date inputs)
 * @param {string|Date} dateParam 
 * @returns {string}
 */
export const toInputDate = (dateParam) => {
  const date = parseDateParam(dateParam);
  if (!date) return '';
  return date.toISOString().split('T')[0];
};

/**
 * Converts a Date / ISO string to dd/mm/yyyy for a text <input> with dd/mm/yyyy format.
 * @param {string|Date} dateParam
 * @returns {string}  e.g. "15/04/2026"
 */
export const toDisplayInputDate = (dateParam) => {
  const date = parseDateParam(dateParam);
  if (!date) return '';
  const day   = String(date.getUTCDate()).padStart(2, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const year  = date.getUTCFullYear();
  return `${day}/${month}/${year}`;
};

/**
 * Parses a dd/mm/yyyy text-input value to yyyy-mm-dd (ISO date string) for the backend.
 * Returns '' if the format is invalid.
 * @param {string} ddmmyyyy  e.g. "15/04/2026"
 * @returns {string}  e.g. "2026-04-15"
 */
export const parseDisplayDate = (ddmmyyyy) => {
  if (!ddmmyyyy) return '';
  const displayMatch = ddmmyyyy.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  const compactMatch = ddmmyyyy.match(/^(\d{2})(\d{2})(\d{4})$/);
  const match = displayMatch || compactMatch;
  if (!match) return '';
  const [, day, month, year] = match;
  return createValidatedUtcDate(Number(year), Number(month), Number(day))
    ? `${year}-${month}-${day}`
    : '';
};
