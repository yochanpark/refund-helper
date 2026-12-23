import { CRITERIA, invalid, missingOf } from "./common.js";

/** 소비자 사정으로 그만둘 때. 독서실과 녹화 강의는 계산이 달라 다루지 않는다.
 * monthTotal과 monthElapsed는 그달 수업의 전체와 지나간 양이다. 비율만 쓰므로 시간이든 횟수든 같은 단위면 된다 */
export function calculateAcademy(input) {
  const missing = missingOf(input, ["paid", "started"]);
  if (input.started) {
    missing.push(...missingOf(input, ["months", "monthTotal", "monthElapsed"]));
    if (input.months > 1) missing.push(...missingOf(input, ["currentMonth"]));
  }
  if (missing.length) return { missing };

  const basis = { ...CRITERIA, page: 100 };
  const notes = ["학원법 시행령 별표 4의 기준도 같습니다.", "독서실과 녹화된 인터넷 강의는 계산 방법이 다릅니다."];
  const { paid, started } = input;
  const wrong = invalid(input, {
    amounts: started ? ["paid", "months", "monthTotal", "monthElapsed"] : ["paid"],
    choices: { started: [true, false] },
  });
  if (wrong) return { error: wrong };
  if (!started) return { refund: paid, steps: [{ label: "낸 수강료 (수업 시작 전이라 전액)", amount: paid }], basis, notes };

  const { months, monthTotal, monthElapsed } = input;
  const currentMonth = months === 1 ? 1 : input.currentMonth;
  if (months < 1 || monthTotal < 1) return { error: "수강 기간과 수업 횟수는 1 이상이어야 합니다." };
  if (!Number.isInteger(currentMonth) || currentMonth < 1 || currentMonth > months)
    return { error: "그만두는 달이 수강 기간을 벗어났습니다." };
  if (monthElapsed > monthTotal) return { error: "지나간 수업이 그달 전체 수업보다 많습니다." };

  // 그달에 돌려받지 못하는 비율을 6분의 몇으로 나타낸다
  let lostSixths, reason;
  if (currentMonth > 1 && monthElapsed === 0) {
    [lostSixths, reason] = [0, "그달 수업 시작 전이라 전액"];
    notes.push("둘째 달부터 그달 첫 수업 전에 그만두면 그달 수강료를 전액 환급으로 보았습니다. 기준에 따로 적혀 있지 않아 해석한 것입니다.");
  } else if (monthElapsed * 3 < monthTotal) [lostSixths, reason] = [2, "3분의 1이 지나기 전이라 3분의 2 환급"];
  else if (monthElapsed * 2 < monthTotal) [lostSixths, reason] = [3, "2분의 1이 지나기 전이라 2분의 1 환급"];
  else [lostSixths, reason] = [6, "2분의 1이 지나서 환급 없음"];

  if (monthElapsed * 3 === monthTotal || monthElapsed * 2 === monthTotal)
    notes.push("수업이 정확히 3분의 1이나 2분의 1만큼 지났으면 이미 지난 것으로 보았습니다.");

  const pastAmount = Math.floor((paid * (currentMonth - 1)) / months);
  const thisMonthAmount = Math.floor((paid * lostSixths) / (months * 6));
  const steps = [{ label: "낸 수강료", amount: paid }];
  if (currentMonth > 1) steps.push({ label: `지난 ${currentMonth - 1}개월`, amount: -pastAmount });
  steps.push({ label: `그만두는 달 (${reason})`, amount: -thisMonthAmount });
  if (months > 1) notes.push("달마다 수강료가 같다고 보고 나누었습니다.");
  return { refund: paid - pastAmount - thisMonthAmount, steps, basis, notes };
}
