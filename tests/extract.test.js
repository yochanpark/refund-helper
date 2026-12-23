// Claude가 뽑은 값을 규칙 입력으로 바꾸는 부분. 모델은 부르지 않는다.
import test from "node:test";
import assert from "node:assert/strict";
import { SCHEMA, toInput } from "../ai/extract.js";

const empty = Object.fromEntries(Object.keys(SCHEMA.properties).map((key) => [key, null]));
const convert = (raw) => toInput({ ...empty, alreadyNotified: false, ...raw }, "2026-12-01");
const gym = { type: "gym", fault: "consumer", unit: "period", paid: 210000, startDate: "2026-11-01" };

test("끝나는 날은 코드가 계산한다", () => {
  assert.equal(convert({ ...gym, contractMonths: 3 }).input.endDate, "2027-01-31");
  assert.equal(convert({ ...gym, contractDays: 28 }).input.endDate, "2026-11-28");
  assert.equal(convert({ ...gym, endDate: "2027-02-10", contractMonths: 3 }).input.endDate, "2027-02-10");
});

test("아직 안 알렸으면 글 쓴 날, 알렸는데 날짜가 없으면 되묻는다", () => {
  assert.equal(convert({ ...gym, contractMonths: 3 }).input.noticeDate, "2026-12-01");
  assert.deepEqual(convert({ ...gym, contractMonths: 3, alreadyNotified: true }).missing, ["noticeDate"]);
});

test("시간은 분으로 바꾸고, 그 업종에 없는 칸은 버린다", () => {
  const { input } = convert({ type: "studycafe", fault: "consumer", unit: "time", paid: 150000, totalHours: 100, usedHours: 37.5, startDate: "2026-11-01", deposit: 1 });
  assert.deepEqual(input, { fault: "consumer", paid: 150000, unit: "time", totalMinutes: 6000, usedMinutes: 2250 });
});

test("다루지 않는 일은 계산하지 않는다", () => {
  assert.equal(convert({ type: "other" }).out, "other");
  assert.equal(convert({ ...gym, special: "injury" }).out, "injury");
  assert.equal(convert({ type: "academy", fault: "business", paid: 300000 }).out, "business");
  assert.notEqual(convert({ ...gym, fault: "business", contractMonths: 3 }).status, "out"); // 헬스장은 업체 사정도 계산한다
});

test("값이 0이거나 아니요여도 빈칸으로 보지 않는다", () => {
  assert.equal(convert({ type: "yoga", fault: "consumer", unit: "count", paid: 100000, totalCount: 10, usedCount: 0 }).refund, 90000);
  assert.equal(convert({ type: "academy", paid: 100000, started: false }).refund, 100000);
});
