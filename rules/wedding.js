import { daysBetween } from "./dates.js";
import { CRITERIA, invalid, missingOf, percentOf } from "./common.js";

// [예식일까지 남은 날, 총비용 대비 위약금 비율]
const RATES = [[150, 0], [60, 10], [30, 20], [10, 40], [1, 50], [0, 70]];

/** 소비자 사정으로 예식 계약을 취소할 때 */
export function calculateWedding(input) {
  const missing = missingOf(input, ["total", "deposit", "contractDate", "weddingDate", "noticeDate"]);
  if (missing.length) return { missing };
  const { total, deposit, contractDate, weddingDate, noticeDate, prepCost = 0 } = input;
  const wrong = invalid({ ...input, prepCost }, {
    amounts: ["total", "deposit", "prepCost"],
    dates: ["contractDate", "weddingDate", "noticeDate"],
  });
  if (wrong) return { error: wrong };
  if (noticeDate < contractDate) return { error: "취소를 알린 날이 계약일보다 빠릅니다." };
  if (noticeDate > weddingDate) return { error: "예식일이 지났습니다." };

  const notes = ["총비용은 식사비와 대관료 등을 모두 더한 계약 금액입니다."];
  if (contractDate < CRITERIA.effective)
    notes.push("2025년 12월 18일에 기준이 바뀌었습니다. 그 전에 한 계약은 어느 기준을 쓰는지 상담으로 확인해 주세요.");
  const result = { basis: { ...CRITERIA, page: 72 }, notes };
  const paidStep = { label: "낸 계약금", amount: deposit };

  if (daysBetween(contractDate, noticeDate) <= 15)
    return { ...result, refund: deposit, extraDue: 0, steps: [paidStep, { label: "위약금 (계약 후 15일 이내라 없음)", amount: 0 }] };

  const daysLeft = daysBetween(noticeDate, weddingDate);
  const rate = RATES.find(([days]) => daysLeft >= days)[1];
  if (rate === 0) {
    notes.push("계약추진비는 이미 받은 서비스이고, 미리 서면으로 안내받아 동의한 금액만 뺄 수 있습니다.");
    return {
      ...result,
      refund: Math.max(0, deposit - prepCost),
      extraDue: 0,
      steps: [paidStep, { label: "동의한 계약추진비", amount: -prepCost }],
    };
  }

  notes.push("같은 날에 다른 예식 계약이 들어왔다면 업체는 위약금을 청구할 수 없습니다.");
  const penalty = percentOf(total, rate);
  return {
    ...result,
    refund: Math.max(0, deposit - penalty),
    // 위약금이 계약금보다 크면 더 낼 수 있는 금액
    extraDue: Math.max(0, penalty - deposit),
    steps: [paidStep, { label: `위약금 (예식 ${daysLeft === 0 ? "당일" : `${daysLeft}일 전`}, 총비용의 ${rate}%)`, amount: -penalty }],
  };
}
