/**
 * Times: the system stores every instant in UTC ("YYYY-MM-DD HH:MM:SS"). Screens show it in the time
 * zone of the device, which is the same time the device clock shows. Forms send UTC again.
 */
const RE = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/;

/** Stored UTC value -> Date. */
export function fromStored(v?: string | null): Date | null {
  if (!v) return null;
  const m = RE.exec(v);
  if (!m) return null;
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0)));
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Stored UTC value -> "dd/mm/yyyy hh:mm" in the device's time zone. */
export function displayStored(v?: string | null, withTime = true): string {
  const d = fromStored(v);
  if (!d) return '—';
  const date = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
  return withTime ? `${date} ${pad(d.getHours())}:${pad(d.getMinutes())}` : date;
}

/** Stored UTC value -> "yyyy-mm-ddThh:mm" in the device's time zone (for datetime-local inputs). */
export function storedToLocalInput(v?: string | null): string {
  const d = fromStored(v);
  if (!d) return '';
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Local input value ("yyyy-mm-ddThh:mm", device time) -> UTC ISO string for the server. */
export function localInputToIso(v?: string | null): string | undefined {
  if (!v) return undefined;
  const d = new Date(v);
  return isNaN(d.getTime()) ? undefined : d.toISOString();
}

/** Current device time as a value for a datetime-local input. */
export function nowLocalInput(): string {
  return storedToLocalInput(new Date().toISOString().slice(0, 19).replace('T', ' '));
}
