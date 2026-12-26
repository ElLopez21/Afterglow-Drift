/** Player preferences and best score, kept in the browser. Works without storage too. */
const KEY = 'afterglow';

let data = {};
try {
  data = JSON.parse(localStorage.getItem(KEY) || '{}');
} catch {
  // Storage is blocked or corrupt: start fresh.
}

export const load = (key, fallback) => data[key] ?? fallback;

export function save(key, value) {
  data[key] = value;
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Not being able to save is fine.
  }
}
