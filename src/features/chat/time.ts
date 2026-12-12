const pad = (n: number) => String(n).padStart(2, '0');
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const startOfDay = (t: number) => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};
const DAY = 24 * 60 * 60 * 1000;

export const clock = (t: number) => {
  const d = new Date(t);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** Chat list time: "10:24", "Yesterday", "Mon", then "10 Dec". */
export function listTime(t: number, now = Date.now()) {
  const days = Math.round((startOfDay(now) - startOfDay(t)) / DAY);
  if (days <= 0) return clock(t);
  if (days === 1) return 'Yesterday';
  if (days < 7) return DAYS[new Date(t).getDay()];
  return dayMonth(t);
}

/** Separator in a chat: "Today 10:02", "Yesterday 21:40", "10 Dec 09:15". */
export function separatorTime(t: number, now = Date.now()) {
  const days = Math.round((startOfDay(now) - startOfDay(t)) / DAY);
  const day = days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : dayMonth(t);
  return `${day} ${clock(t)}`;
}

export const dayMonth = (t: number) => {
  const d = new Date(t);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};

/** A time label goes above a message when it starts the chat or follows a gap of an hour. */
export const needsSeparator = (t: number, previous?: number) =>
  previous === undefined || t - previous > 60 * 60 * 1000;
