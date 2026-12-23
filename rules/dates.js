// 날짜는 "YYYY-MM-DD" 문자열로 받는다. 시간대에 따라 하루가 밀리지 않도록 UTC로만 계산한다.
const DAY = 86400000;

const toTime = (date) => Date.parse(date + "T00:00:00Z");

export function isDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = toTime(value);
  // 2026-02-30 같은 날짜는 다른 날로 바뀌거나 NaN이 된다
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value;
}

/** from에서 to까지 며칠 남았는지. 같은 날이면 0 */
export const daysBetween = (from, to) => (toTime(to) - toTime(from)) / DAY;

/** 시작일과 끝나는 날을 모두 센 일수 */
export const daysInclusive = (from, to) => daysBetween(from, to) + 1;

export const addDays = (date, days) => new Date(toTime(date) + days * DAY).toISOString().slice(0, 10);

export const nextDay = (date) => addDays(date, 1);

/** 0 = 일요일, 6 = 토요일 */
export const weekday = (date) => new Date(toTime(date)).getUTCDay();

/** 시작일부터 n개월 계약의 마지막 날. 1월 31일처럼 끝나는 달에 같은 날이 없으면 그달 말일이다 */
export function lastDayOfMonths(start, months) {
  const [year, month, day] = start.split("-").map(Number);
  const same = new Date(Date.UTC(year, month - 1 + months, day));
  const overflowed = same.getUTCDate() !== day;
  same.setUTCDate(overflowed ? 0 : day - 1);
  return same.toISOString().slice(0, 10);
}
