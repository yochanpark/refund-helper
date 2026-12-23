import test from "node:test";
import assert from "node:assert/strict";
import { daysBetween, daysInclusive, isDate, lastDayOfMonths, nextDay, weekday } from "../rules/dates.js";
import { HOLIDAYS } from "../rules/holidays.js";

test("날짜 계산", () => {
  assert.equal(daysBetween("2026-02-28", "2026-03-01"), 1);
  assert.equal(daysBetween("2028-02-28", "2028-03-01"), 2); // 윤년
  assert.equal(daysInclusive("2026-01-01", "2026-01-01"), 1);
  assert.equal(nextDay("2026-12-31"), "2027-01-01");
  assert.equal(weekday("2026-12-23"), 3); // 수요일
});

test("n개월 계약의 마지막 날", () => {
  assert.equal(lastDayOfMonths("2026-01-01", 3), "2026-03-31");
  assert.equal(lastDayOfMonths("2023-03-27", 3), "2023-06-26"); // 조정 사례 13848의 계약
  assert.equal(lastDayOfMonths("2024-03-04", 12), "2025-03-03"); // 조정 사례 13984의 계약
  assert.equal(lastDayOfMonths("2026-01-31", 1), "2026-02-28");
  assert.equal(lastDayOfMonths("2026-03-01", 12), "2027-02-28");
});

test("없는 날짜와 다른 형식은 거른다", () => {
  assert.ok(isDate("2028-02-29"));
  for (const bad of ["2026-02-29", "2026-13-01", "2026-1-1", "20260101", "", undefined, null])
    assert.equal(isDate(bad), false, String(bad));
});

test("공휴일 목록: 해가 맞고, 중복이 없고, 실제 있는 날짜다", () => {
  for (const [year, days] of Object.entries(HOLIDAYS)) {
    assert.equal(new Set(days).size, days.length);
    for (const day of days) assert.ok(isDate(day) && day.startsWith(year), day);
  }
});

test("2027년 관공서 공휴일은 일요일을 더해 72일 (2027년 월력요항 보도와 같음)", () => {
  const days = new Set(HOLIDAYS[2027]);
  for (let d = "2027-01-01"; d <= "2027-12-31"; d = nextDay(d)) if (weekday(d) === 0) days.add(d);
  assert.equal(days.size, 72);
});
