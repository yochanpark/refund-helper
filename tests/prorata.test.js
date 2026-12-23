import test from "node:test";
import assert from "node:assert/strict";
import { calculateGym, calculateYoga } from "../rules/gym.js";
import { calculateStudycafe } from "../rules/studycafe.js";

const period = { paid: 300000, fault: "consumer", unit: "period", startDate: "2026-01-01", endDate: "2026-04-10", noticeDate: "2026-01-30" }; // 100일
const refund = (change, rule = calculateGym) => rule({ ...period, ...change }).refund;

test("기간제: 시작일과 알린 날을 모두 센다", () => {
  assert.equal(refund({}), 180000); // 30일 이용: 300,000 - 90,000 - 30,000
  assert.equal(refund({ noticeDate: "2026-01-01" }), 267000); // 첫날에 알리면 1일 이용
});

test("시작 전에 알리면 위약금만 뺀다", () => {
  assert.equal(refund({ noticeDate: "2025-12-31" }), 270000);
});

test("업체 사정이면 위약금을 더한다", () => {
  assert.equal(refund({ fault: "business" }), 240000);
  assert.equal(refund({ fault: "business", noticeDate: "2025-12-31" }), 330000);
});

test("남은 금액이 위약금보다 적으면 0원이다", () => {
  assert.equal(refund({ noticeDate: "2026-04-01" }), 0); // 91일 이용
  assert.equal(refund({ noticeDate: "2026-03-31" }), 0); // 90일 이용: 정확히 0
  assert.equal(refund({ noticeDate: "2026-03-30" }), 3000);
  assert.equal(refund({ noticeDate: "2026-04-10" }), 0); // 마지막 날까지는 계약 기간이다
});

test("횟수제", () => {
  const count = { unit: "count", totalCount: 20 };
  assert.equal(refund({ ...count, usedCount: 0 }), 270000); // 0은 빈칸이 아니다
  assert.equal(refund({ ...count, usedCount: 5 }), 195000);
  assert.equal(refund({ ...count, usedCount: 5 }, calculateYoga), 195000);
  assert.match(calculateGym({ ...period, ...count, usedCount: 21 }).error, /많습니다/);
});

test("스터디카페 시간제는 분으로 계산하고, 횟수제는 받지 않는다", () => {
  assert.equal(refund({ unit: "time", totalMinutes: 6000, usedMinutes: 1500 }, calculateStudycafe), 195000);
  assert.match(calculateStudycafe({ ...period, unit: "count" }).error, /unit/);
  assert.match(calculateGym({ ...period, unit: "time" }).error, /unit/);
});

test("1원 미만은 공제액에서 버린다", () => {
  // 100,000 × 1 ÷ 3 = 33,333.3 → 33,333
  assert.equal(refund({ paid: 100000, unit: "count", totalCount: 3, usedCount: 1 }), 56667);
});

test("단계별 금액을 더하면 환급액이다", () => {
  const { steps, refund } = calculateGym(period);
  assert.equal(steps.reduce((sum, s) => sum + s.amount, 0), refund);
});

test("빠진 칸을 알려 준다", () => {
  assert.deepEqual(calculateGym({}).missing, ["paid", "fault", "unit"]);
  assert.deepEqual(calculateGym({ paid: 1000, unit: "period", startDate: "2026-01-01" }).missing, ["fault", "endDate", "noticeDate"]);
});

test("잘못된 입력은 계산하지 않는다", () => {
  assert.match(calculateGym({ ...period, noticeDate: "2026-04-11" }).error, /끝났습니다/);
  assert.match(calculateGym({ ...period, endDate: "2025-12-01" }).error, /빠릅니다/);
  assert.match(calculateGym({ ...period, paid: -1 }).error, /paid/);
  assert.match(calculateGym({ ...period, noticeDate: "2026-02-30" }).error, /noticeDate/);
});

test("근거가 업종마다 다르다", () => {
  assert.equal(calculateGym(period).basis.page, 101);
  assert.equal(calculateStudycafe(period).basis.page, 105);
  assert.match(calculateYoga(period).basis.name, /계속거래/);
});
