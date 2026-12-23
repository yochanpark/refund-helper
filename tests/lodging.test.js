import test from "node:test";
import assert from "node:assert/strict";
import { calculateLodging } from "../rules/lodging.js";

// 2026-08-05 수요일, 2026-08-07 금요일, 2026-11-04 수요일, 2026-11-06 금요일
const base = { total: 100000, paid: 100000, within24h: false };
const refund = (checkIn, cancelDate, change) => calculateLodging({ ...base, checkIn, cancelDate, ...change }).refund;

test("성수기 주중: 날짜 경계마다", () => {
  const expected = { "07-26": 100000, "07-27": 90000, "07-28": 90000, "07-29": 90000, "07-30": 70000, "07-31": 70000, "08-01": 50000, "08-02": 50000, "08-03": 20000, "08-04": 20000, "08-05": 20000 };
  for (const [day, value] of Object.entries(expected)) assert.equal(refund("2026-08-05", `2026-${day}`), value, day);
});

test("성수기 주말", () => {
  const expected = { "07-28": 100000, "07-31": 80000, "08-02": 60000, "08-04": 40000, "08-06": 10000, "08-07": 10000 };
  for (const [day, value] of Object.entries(expected)) assert.equal(refund("2026-08-07", `2026-${day}`), value, day);
});

test("비수기 주중과 주말", () => {
  assert.deepEqual(["2026-11-02", "2026-11-03", "2026-11-04"].map((d) => refund("2026-11-04", d)), [100000, 90000, 80000]);
  assert.deepEqual(["2026-11-04", "2026-11-05", "2026-11-06"].map((d) => refund("2026-11-06", d)), [100000, 80000, 70000]);
});

test("성수기 기간의 첫날과 끝날", () => {
  // 하루 전 취소. 주중 공제율은 성수기 80%, 비수기 10%
  assert.equal(refund("2026-07-14", "2026-07-13"), 90000);
  assert.equal(refund("2026-07-15", "2026-07-14"), 20000);
  assert.equal(refund("2026-08-24", "2026-08-23"), 20000);
  assert.equal(refund("2026-08-25", "2026-08-24"), 90000);
  assert.equal(refund("2027-12-20", "2027-12-19"), 20000);
  assert.equal(refund("2026-12-17", "2026-12-16"), 90000);
  assert.equal(refund("2027-02-21", "2027-02-20"), 90000);
  assert.equal(refund("2026-02-19", "2026-02-18"), 20000);
});

test("업체가 정한 성수기가 먼저다", () => {
  assert.equal(refund("2026-08-05", "2026-08-04", { season: "off" }), 90000);
  assert.equal(refund("2026-11-04", "2026-11-03", { season: "peak" }), 20000);
});

test("공휴일 전날은 주말이고, 일요일과 공휴일 당일은 주중이다", () => {
  assert.equal(refund("2026-10-08", "2026-10-07"), 80000); // 목요일, 다음 날 한글날
  assert.equal(refund("2026-11-08", "2026-11-07"), 90000); // 일요일
  assert.equal(refund("2027-05-13", "2027-05-12"), 90000); // 공휴일 당일 목요일
});

test("계약 후 24시간 이내 취소는 성수기에 전액이고, 숙박 당일에는 안 된다", () => {
  assert.equal(refund("2026-08-05", "2026-08-04", { within24h: true }), 100000);
  assert.equal(refund("2026-08-05", "2026-08-05", { within24h: true }), 20000);
  assert.equal(refund("2026-11-04", "2026-11-03", { within24h: true }), 90000); // 비수기 기준에는 없다
});

test("공제는 낸 돈이 아니라 총요금으로 계산한다", () => {
  assert.equal(refund("2026-11-06", "2026-11-05", { paid: 50000 }), 30000);
  assert.equal(refund("2026-08-05", "2026-08-04", { paid: 50000 }), 0);
});

test("표에 없는 날은 해석했다고 알린다", () => {
  const notes = (cancelDate) => calculateLodging({ ...base, checkIn: "2026-08-05", cancelDate }).notes.join();
  assert.match(notes("2026-07-30"), /6일 전이 따로 없어 5일 전/);
  assert.match(notes("2026-08-03"), /2일 전이 따로 없어 1일 전/);
  for (const day of ["2026-07-20", "2026-07-26", "2026-07-29", "2026-08-04", "2026-08-05"]) assert.doesNotMatch(notes(day), /따로 없어/);
});

test("비수기에 공제가 있으면 24시간 기준이 없다고 알린다", () => {
  const notes = (cancelDate) => calculateLodging({ ...base, checkIn: "2026-11-04", cancelDate }).notes.join();
  assert.match(notes("2026-11-03"), /성수기 기준에만/);
  assert.doesNotMatch(notes("2026-11-02"), /성수기 기준에만/);
});

test("공휴일 목록에 없는 해는 되묻는다", () => {
  const input = { ...base, checkIn: "2028-11-07", cancelDate: "2028-11-06" };
  assert.deepEqual(calculateLodging(input).missing, ["holidayEve"]);
  assert.equal(calculateLodging({ ...input, holidayEve: true }).refund, 80000);
  assert.equal(calculateLodging({ ...input, holidayEve: false }).refund, 90000);
});

test("빠진 칸과 잘못된 입력", () => {
  assert.deepEqual(calculateLodging({}).missing, ["total", "paid", "checkIn", "cancelDate"]);
  assert.deepEqual(calculateLodging({ total: 1, paid: 1, checkIn: "2026-08-05", cancelDate: "2026-08-01" }).missing, ["within24h"]);
  assert.match(calculateLodging({ ...base, checkIn: "2026-11-04", cancelDate: "2026-11-05" }).error, /지났습니다/);
  assert.match(calculateLodging({ ...base, checkIn: "2026-11-31", cancelDate: "2026-11-05" }).error, /checkIn/);
});
