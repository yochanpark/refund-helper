import test from "node:test";
import assert from "node:assert/strict";
import { calculateAcademy } from "../rules/academy.js";

const one = { paid: 300000, started: true, months: 1, monthTotal: 1200 };
const at = (monthElapsed, change) => calculateAcademy({ ...one, monthElapsed, ...change }).refund;

test("수업 시작 전이면 전액이고 다른 칸은 필요 없다", () => {
  assert.equal(calculateAcademy({ paid: 300000, started: false }).refund, 300000);
});

test("1개월 과정: 3분의 1과 2분의 1의 직전, 정각, 직후", () => {
  assert.equal(at(0), 200000); // 수업은 시작했으므로 3분의 2
  assert.equal(at(399), 200000);
  assert.equal(at(400), 150000);
  assert.equal(at(401), 150000);
  assert.equal(at(599), 150000);
  assert.equal(at(600), 0);
  assert.equal(at(1200), 0);
});

test("여러 달 과정: 지난 달은 빼고 남은 달은 전액", () => {
  const three = { paid: 900000, months: 3 };
  assert.equal(at(100, { ...three, currentMonth: 1 }), 800000);
  assert.equal(at(100, { ...three, currentMonth: 2 }), 500000);
  assert.equal(at(500, { ...three, currentMonth: 2 }), 450000);
  assert.equal(at(600, { ...three, currentMonth: 3 }), 0);
  assert.equal(at(0, { ...three, currentMonth: 2 }), 600000); // 둘째 달 첫 수업 전
});

test("나누어떨어지지 않아도 1원 미만은 공제액에서만 버린다", () => {
  assert.equal(at(1, { paid: 100000 }), 66667);
});

test("정확히 3분의 1, 2분의 1이면 해석했다고 알린다", () => {
  const notes = (monthElapsed) => calculateAcademy({ ...one, monthElapsed }).notes.join();
  for (const m of [400, 600]) assert.match(notes(m), /이미 지난 것으로/);
  for (const m of [399, 401, 599, 601]) assert.doesNotMatch(notes(m), /이미 지난 것으로/);
});

test("빠진 칸과 잘못된 입력", () => {
  assert.deepEqual(calculateAcademy({ paid: 1, started: true, months: 3 }).missing, ["monthTotal", "monthElapsed", "currentMonth"]);
  assert.match(calculateAcademy({ ...one, monthElapsed: 1201 }).error, /많습니다/);
  assert.match(calculateAcademy({ ...one, months: 3, currentMonth: 4, monthElapsed: 1 }).error, /벗어났습니다/);
});
