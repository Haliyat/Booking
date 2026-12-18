// All time maths is done in UTC (see README "Timezone assumption").

const pad = (n) => String(n).padStart(2, '0');

// "09:00" or "09:00:00" -> minutes since midnight (540)
function timeToMinutes(t) {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

// Build a UTC Date from a "YYYY-MM-DD" string and "HH:MM[:SS]" string.
function utcDate(dateStr, timeStr) {
  const hhmm = timeStr.slice(0, 5);
  return new Date(`${dateStr}T${hhmm}:00.000Z`);
}

// "YYYY-MM-DD" of a Date, in UTC.
function toDateString(date) {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

const addMinutes = (date, minutes) => new Date(date.getTime() + minutes * 60000);

module.exports = { timeToMinutes, utcDate, toDateString, addMinutes };
