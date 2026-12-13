const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n) => String(n).padStart(2, "0");
const isTime = (ms) => typeof ms === "number" && Number.isFinite(ms);

function parts(ms) {
  const s = Math.floor(Math.max(0, ms) / 1000);
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

// "0s", "41s", "4m 12s", "1h 08m", "1d 02h"; blank for a blank time.
export function elapsed(ms) {
  if (!isTime(ms)) return "";
  const { d, h, m, s } = parts(ms);
  if (d) return `${d}d ${pad(h)}h`;
  if (h) return `${h}h ${pad(m)}m`;
  if (m) return `${m}m ${pad(s)}s`;
  return `${s}s`;
}

const unit = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// "0 seconds", "1 hour 8 minutes", "4 minutes 2 seconds"; a zero part is left out.
export function spoken(ms) {
  if (!isTime(ms)) return "";
  const { d, h, m, s } = parts(ms);
  const pair = d ? [[d, "day"], [h, "hour"]] : h ? [[h, "hour"], [m, "minute"]] : m ? [[m, "minute"], [s, "second"]] : [[s, "second"]];
  return pair.filter(([n]) => n > 0).map(([n, w]) => unit(n, w)).join(" ") || "0 seconds";
}

// "11:20" today, "8 Dec 14:05" this year, else "8 Dec 2025 14:05"; local time.
export function startTime(at, now) {
  if (!isTime(at) || !isTime(now)) return "";
  const t = new Date(at);
  const n = new Date(now);
  const clock = `${pad(t.getHours())}:${pad(t.getMinutes())}`;
  if (t.getFullYear() === n.getFullYear()) {
    if (t.getMonth() === n.getMonth() && t.getDate() === n.getDate()) return clock;
    return `${t.getDate()} ${MONTHS[t.getMonth()]} ${clock}`;
  }
  return `${t.getDate()} ${MONTHS[t.getMonth()]} ${t.getFullYear()} ${clock}`;
}

// "<1m ago", "5m ago", "3h ago", "2d ago".
export function age(at, now) {
  if (!isTime(at) || !isTime(now)) return "";
  const m = Math.floor((now - at) / 60000);
  if (m < 1) return "<1m ago";
  if (m < 60) return `${m}m ago`;
  if (m < 1440) return `${Math.floor(m / 60)}h ago`;
  return `${Math.floor(m / 1440)}d ago`;
}

export const stageCount = (n) => (Number.isInteger(n) && n >= 0 ? unit(n, "stage") : "");

const present = (v) => v !== undefined && v !== null && v !== "";

// Screen reader text, in the order text, state, round, time, waiting time; a blank part is left out.
// `wait` is the waiting time in ms, or null when the box shows no waiting figure.
export function label({ text, state, round, time, wait = null }) {
  const waiting = isTime(wait) ? `waiting ${spoken(wait)}` : "";
  return [text, state, present(round) ? `round ${round}` : "", spoken(time), waiting].filter(present).join(", ");
}

// "Earlier run, started 11:20, 4 stages, 18 minutes 40 seconds".
export function runLabel({ start, stages, total }) {
  const count = stageCount(stages);
  return ["Earlier run", present(start) ? `started ${start}` : "", count, spoken(total)].filter(present).join(", ");
}
