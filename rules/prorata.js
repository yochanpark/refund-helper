// 체육시설과 스터디카페가 함께 쓰는 계산: 이용료 - 쓴 만큼 - (또는 +) 위약금 10%
import { daysInclusive } from "./dates.js";
import { invalid, missingOf, percentOf, won } from "./common.js";

const UNITS = {
  period: { label: "일", keys: ["startDate", "endDate", "noticeDate"] },
  count: { label: "회", keys: ["totalCount", "usedCount"] },
  time: { label: "분", keys: ["totalMinutes", "usedMinutes"] },
};

export function proRata({ paid, used, total, fault, unit }) {
  // 1원 미만은 공제액에서 버린다 (소비자24 분쟁조정 사례 13984의 계산 방식)
  const usedAmount = Math.floor((paid * used) / total);
  const penalty = percentOf(paid, 10);
  const byBusiness = fault === "business";
  const { label } = UNITS[unit];
  return {
    refund: Math.max(0, paid - usedAmount + (byBusiness ? penalty : -penalty)),
    steps: [
      { label: "낸 돈", amount: paid },
      { label: `이용한 만큼 (${won(paid)} × ${used}${label} ÷ ${total}${label})`, amount: -usedAmount },
      { label: "위약금 (낸 돈의 10%)", amount: byBusiness ? penalty : -penalty },
    ],
  };
}

export function calculateProRata(input, units) {
  const base = missingOf(input, ["paid", "fault", "unit"]);
  if (base.includes("unit")) return { missing: base };
  const wrongUnit = invalid(input, { choices: { unit: units } });
  if (wrongUnit) return { error: wrongUnit };

  const { unit, paid, fault } = input;
  const keys = UNITS[unit].keys;
  const missing = [...base, ...missingOf(input, keys)];
  if (missing.length) return { missing };

  const error = invalid(input, {
    amounts: unit === "period" ? ["paid"] : ["paid", ...keys],
    dates: unit === "period" ? keys : [],
    choices: { fault: ["consumer", "business"] },
  });
  if (error) return { error };

  let used, total;
  if (unit === "period") {
    const { startDate, endDate, noticeDate } = input;
    if (endDate < startDate) return { error: "끝나는 날이 시작일보다 빠릅니다." };
    if (noticeDate > endDate) return { error: "계약 기간이 이미 끝났습니다." };
    total = daysInclusive(startDate, endDate);
    // 시작일과 그만두겠다고 알린 날을 모두 센다. 시작 전에 알렸으면 0일이다
    used = noticeDate < startDate ? 0 : daysInclusive(startDate, noticeDate);
  } else {
    [total, used] = keys.map((key) => input[key]);
    if (total === 0) return { error: "계약한 전체 이용량이 0입니다." };
    if (used > total) return { error: "이용한 양이 계약보다 많습니다." };
  }
  return proRata({ paid, used, total, fault, unit });
}
