import { format } from "date-fns";

/** timestamptz 문자열 → <input type="datetime-local"> 값 */
export function toLocalInput(iso: string) {
  return format(new Date(iso), "yyyy-MM-dd'T'HH:mm");
}

/** <input type="datetime-local"> 값 → ISO 문자열 */
export function fromLocalInput(value: string) {
  return new Date(value).toISOString();
}

export function localDate(iso: string) {
  return format(new Date(iso), "yyyy-MM-dd");
}

export function localTime(iso: string) {
  return format(new Date(iso), "HH:mm");
}

export function hhmm(time: string | null | undefined) {
  return time ? time.slice(0, 5) : null;
}

export function countdown(target: Date, now = new Date()) {
  const ms = target.getTime() - now.getTime();
  if (ms <= 0) return null;
  const totalMin = Math.floor(ms / 60000);
  const days = Math.floor(totalMin / (60 * 24));
  const hours = Math.floor((totalMin % (60 * 24)) / 60);
  const minutes = totalMin % 60;
  return { days, hours, minutes };
}
