// 숙박과 예식은 언제 취소하느냐에 따라 금액이 달라진다. 날짜별로 계산해 금액이 같은 날끼리 묶는다.
import { nextDay } from "../rules/dates.js";
import { TYPES } from "./fields.js";

const DATES = { lodging: ["cancelDate", "checkIn"], wedding: ["noticeDate", "weddingDate"] };

/** 넣은 취소일부터 행사일까지의 [{ until, refund, extraDue }]. 달라질 것이 없거나 이미 취소를 알렸으면 빈 목록 */
export function scheduleOf(type, input, today) {
  if (!DATES[type]) return [];
  const [noticeKey, eventKey] = DATES[type];
  if (input[noticeKey] < today) return [];
  const rows = [];
  for (let date = input[noticeKey]; date <= input[eventKey]; date = nextDay(date)) {
    const later = date === input[noticeKey] ? {} : { within24h: false }; // 다음 날부터는 24시간이 지난 것으로 본다
    const { refund, extraDue = 0 } = TYPES[type].calculate({ ...input, ...later, [noticeKey]: date });
    const last = rows.at(-1);
    if (last && last.refund === refund && last.extraDue === extraDue) last.until = date;
    else rows.push({ until: date, refund, extraDue });
  }
  return rows.length > 1 ? rows : [];
}
