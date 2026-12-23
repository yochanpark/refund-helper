import { isDate } from "./dates.js";

export const CRITERIA = { name: "소비자분쟁해결기준 별표 2", effective: "2025-12-18" };

/** 10%처럼 비율로 떼는 금액. 1원 미만은 버린다 */
export const percentOf = (amount, percent) => Math.floor((amount * percent) / 100);

/** -0은 "-0원"으로 찍히므로 0으로 바꾼다 */
export const won = (amount) => (amount || 0).toLocaleString("ko-KR") + "원";

/** 비어 있는 칸의 이름을 모은다. 0과 false는 입력한 값이다 */
export const missingOf = (input, keys) =>
  keys.filter((key) => input[key] === undefined || input[key] === null || input[key] === "");

/** 잘못된 값이 있으면 이유를, 없으면 null을 준다 */
export function invalid(input, { amounts = [], dates = [], choices = {} }) {
  for (const key of amounts)
    if (!Number.isSafeInteger(input[key]) || input[key] < 0) return `${key}: 0 이상의 정수가 필요합니다.`;
  for (const key of dates)
    if (!isDate(input[key])) return `${key}: 날짜 형식(YYYY-MM-DD)이 아닙니다.`;
  for (const [key, allowed] of Object.entries(choices))
    if (!allowed.includes(input[key])) return `${key}: ${allowed.join(", ")} 중 하나여야 합니다.`;
  return null;
}
