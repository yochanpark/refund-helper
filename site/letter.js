// 업체에 보낼 기본 문장. 금액과 근거는 계산 결과에서만 가져온다.
import { won } from "../rules/common.js";

const TITLES = {
  gym: "이용 계약 해지와 환급을 요청합니다.",
  yoga: "이용 계약 해지와 환급을 요청합니다.",
  studycafe: "이용 계약 해지와 환급을 요청합니다.",
  academy: "수강을 그만두고 수강료 환급을 요청합니다.",
  lodging: "숙박 예약 취소와 환급을 요청합니다.",
  wedding: "예식 계약 취소와 계약금 환급을 요청합니다.",
};

function facts(type, input) {
  if (type === "lodging") return [`숙박 예정일: ${input.checkIn}`, `취소일: ${input.cancelDate}`, `총요금: ${won(input.total)}`];
  if (type === "wedding")
    return [`계약일: ${input.contractDate}`, `예식일: ${input.weddingDate}`, `취소를 알린 날: ${input.noticeDate}`, `총비용: ${won(input.total)}`];
  if (input.unit === "period") return [`계약 기간: ${input.startDate} ~ ${input.endDate}`, `해지를 알린 날: ${input.noticeDate}`];
  return [];
}

/** 돌려받을 금액이 없으면 null */
export function writeLetter(type, input, { refund, steps, basis }) {
  if (refund === 0) return null;
  const lines = ["안녕하세요.", TITLES[type]];
  if (input.fault === "business") lines.push("업체 사정으로 계약대로 이용하기 어려워 해지합니다.");
  lines.push("", ...facts(type, input).map((fact) => `- ${fact}`));
  lines.push(...steps.map(({ label, amount }) => `- ${label}: ${won(amount)}`));
  lines.push(
    "",
    `${basis.name}(${basis.effective} 시행)에 따라 계산한 환급액은 ${won(refund)}입니다.`,
    "환급 날짜와 방법을 알려 주시기 바랍니다.",
    "계약서에 다른 환불 조항이 있다면 그 내용을 함께 보내 주세요.",
  );
  return lines.join("\n");
}
