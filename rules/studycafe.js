import { CRITERIA } from "./common.js";
import { calculateProRata } from "./prorata.js";

export function calculateStudycafe(input) {
  const result = calculateProRata(input, ["period", "time"]);
  if (!result.steps) return result;
  return {
    ...result,
    basis: { ...CRITERIA, page: 105 },
    notes: ["낸 돈에 보증금은 빼고 넣습니다."],
  };
}
