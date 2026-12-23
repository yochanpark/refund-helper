import { CRITERIA } from "./common.js";
import { calculateProRata } from "./prorata.js";

const NOTES = [
  "낸 돈은 할인받은 뒤 실제로 낸 금액이고, 보증금은 빼고 넣습니다.",
  "계약한 지 얼마 안 됐다면 위약금 없이 철회할 수 있는 경우가 있습니다. 할부 계약은 7일, 방문판매법이 적용되는 계약은 14일 이내입니다.",
  "받은 사은품은 따로 돌려주거나 그 값을 내야 할 수 있습니다.",
];

/** 헬스장 등 체육시설 */
export function calculateGym(input) {
  const result = calculateProRata(input, ["period", "count"]);
  if (!result.steps) return result;
  return { ...result, basis: { ...CRITERIA, page: 101 }, notes: NOTES };
}

/** 요가·필라테스. 체육시설업이 아니어서 근거가 다르고 계산식은 같다 */
export function calculateYoga(input) {
  const result = calculateProRata(input, ["period", "count"]);
  if (!result.steps) return result;
  const notes = [...NOTES];
  if (input.fault === "business")
    notes.push("업체가 위약금 10%를 더해 주는 것은 요가·필라테스 표준약관(제10083호)에 있는 내용이고, 표준약관은 업체가 쓰도록 권장하는 것입니다.");
  return {
    ...result,
    basis: {
      name: "계속거래 등의 해지·해제에 따른 위약금 및 대금의 환급에 관한 산정기준 제4조·제5조·별표",
      effective: "2019-11-19",
    },
    notes,
  };
}
