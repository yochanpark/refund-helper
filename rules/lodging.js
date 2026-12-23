import { daysBetween, isDate, nextDay, weekday } from "./dates.js";
import { HOLIDAYS } from "./holidays.js";
import { CRITERIA, invalid, missingOf, percentOf } from "./common.js";

// [사용예정일 며칠 전까지, 주중 공제율, 주말 공제율]
const RATES = {
  peak: [[10, 0, 0], [7, 10, 20], [5, 30, 40], [3, 50, 60], [1, 80, 90], [0, 80, 90]],
  off: [[2, 0, 0], [1, 10, 20], [0, 20, 30]],
};

function seasonOf(date) {
  const day = date.slice(5);
  return (day >= "07-15" && day <= "08-24") || day >= "12-20" || day <= "02-20" ? "peak" : "off";
}

/** 금·토 숙박과 공휴일 전날 숙박이면 true. 공휴일 목록에 없는 해면 undefined */
function isWeekend(date) {
  if ([5, 6].includes(weekday(date))) return true;
  const next = nextDay(date);
  return HOLIDAYS[next.slice(0, 4)]?.includes(next);
}

/** 소비자 사정으로 예약을 취소할 때 */
export function calculateLodging(input) {
  const missing = missingOf(input, ["total", "paid", "checkIn", "cancelDate"]);
  const hasCheckIn = isDate(input.checkIn);
  const season = input.season || (hasCheckIn ? seasonOf(input.checkIn) : undefined);
  const weekend = hasCheckIn ? isWeekend(input.checkIn) ?? input.holidayEve : undefined;
  if (hasCheckIn && weekend === undefined) missing.push("holidayEve");
  if (season === "peak") missing.push(...missingOf(input, ["within24h"]));
  if (missing.length) return { missing };

  const wrong = invalid({ ...input, season }, {
    amounts: ["total", "paid"],
    dates: ["checkIn", "cancelDate"],
    choices: { season: ["peak", "off"] },
  });
  if (wrong) return { error: wrong };
  const { total, paid, checkIn, cancelDate } = input;
  if (paid > total) return { error: "낸 돈이 총요금보다 많습니다." };
  const daysLeft = daysBetween(cancelDate, checkIn);
  if (daysLeft < 0) return { error: "숙박 예정일이 지났습니다. 연락 없이 가지 않았다면 취소일을 숙박 예정일로 넣어 주세요." };

  const notes = ["첫날 숙박을 기준으로 계산합니다. 여러 날 묵는 예약은 날마다 주중·주말이 다를 수 있습니다."];
  if (!input.season) notes.push("업체 약관에 성수기 기간이 적혀 있으면 그 기간이 먼저입니다. 여기서는 7/15~8/24, 12/20~2/20을 성수기로 보았습니다.");

  // 계약 후 24시간 이내 취소는 성수기 기준에만 있고, 숙박 예정일 0시 전까지만 된다
  const freeCancel = season === "peak" && input.within24h && daysLeft > 0;
  const row = RATES[season].find(([days]) => daysLeft >= days);
  const rate = freeCancel ? 0 : row[weekend ? 2 : 1];
  if (!freeCancel && daysLeft < RATES[season][0][0] && daysLeft !== row[0])
    notes.push(`기준에 ${daysLeft}일 전이 따로 없어 ${row[0]}일 전까지 취소한 것으로 보았습니다.`);

  if (season === "off" && daysLeft < 2) notes.push("계약 후 24시간 이내면 전액 환급한다는 내용은 성수기 기준에만 있어 비수기에는 적용하지 않았습니다.");

  const deduction = percentOf(total, rate);
  if (deduction > paid) notes.push("공제할 금액이 낸 돈보다 많아 돌려받을 금액이 없습니다.");
  const names = `${season === "peak" ? "성수기" : "비수기"} ${weekend ? "주말" : "주중"}`;
  const when = freeCancel ? "계약 후 24시간 이내" : daysLeft === 0 ? "당일" : `${daysLeft}일 전`;
  return {
    refund: Math.max(0, paid - deduction),
    steps: [
      { label: "낸 돈", amount: paid },
      { label: `공제 (${names}, ${when} 취소, 총요금의 ${rate}%)`, amount: -deduction },
    ],
    basis: { ...CRITERIA, page: season === "peak" ? 76 : 77 },
    notes,
  };
}
