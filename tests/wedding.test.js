import test from "node:test";
import assert from "node:assert/strict";
import { calculateWedding } from "../rules/wedding.js";
import { daysBetween } from "../rules/dates.js";

const base = { total: 20000000, deposit: 5000000, contractDate: "2026-01-02", weddingDate: "2026-12-05" };
const calc = (noticeDate, change) => calculateWedding({ ...base, noticeDate, ...change });

// [알린 날, 남은 날, 환급, 더 낼 금액]
const table = [
  ["2026-07-08", 150, 5000000, 0],
  ["2026-07-09", 149, 3000000, 0],
  ["2026-10-06", 60, 3000000, 0],
  ["2026-10-07", 59, 1000000, 0],
  ["2026-11-05", 30, 1000000, 0],
  ["2026-11-06", 29, 0, 3000000],
  ["2026-11-25", 10, 0, 3000000],
  ["2026-11-26", 9, 0, 5000000],
  ["2026-12-04", 1, 0, 5000000],
  ["2026-12-05", 0, 0, 9000000],
];
for (const [notice, days, refund, extraDue] of table)
  test(`예식 ${days}일 전`, () => {
    assert.equal(daysBetween(notice, base.weddingDate), days);
    const result = calc(notice);
    assert.deepEqual([result.refund, result.extraDue], [refund, extraDue]);
  });

test("계약 후 15일까지는 예식이 가까워도 계약금 전액", () => {
  const near = { contractDate: "2026-11-10" };
  assert.equal(calc("2026-11-25", near).refund, 5000000); // 15일
  assert.equal(calc("2026-11-26", near).refund, 0); // 16일
});

test("150일 전이면 동의한 계약추진비만 뺀다", () => {
  assert.equal(calc("2026-07-08", { prepCost: 300000 }).refund, 4700000);
  assert.equal(calc("2026-07-09", { prepCost: 300000 }).refund, 3000000); // 149일부터는 위약금 비율만
  assert.equal(calc("2026-01-10", { prepCost: 300000 }).refund, 5000000); // 15일 이내에는 빼지 않는다
});

test("기준이 바뀌기 전 계약이면 알린다", () => {
  const notes = (contractDate) => calc("2026-07-08", { contractDate }).notes.join();
  assert.match(notes("2025-12-17"), /기준이 바뀌었습니다/);
  assert.doesNotMatch(notes("2025-12-18"), /기준이 바뀌었습니다/);
});

test("빠진 칸과 잘못된 입력", () => {
  assert.deepEqual(calculateWedding({ total: 1 }).missing, ["deposit", "contractDate", "weddingDate", "noticeDate"]);
  assert.match(calc("2026-01-01").error, /계약일보다/);
  assert.match(calc("2026-12-06").error, /지났습니다/);
});
