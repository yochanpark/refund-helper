import test from "node:test";
import assert from "node:assert/strict";
import { TYPES, parseValue, readMoney } from "../site/fields.js";
import { writeLetter } from "../site/letter.js";
import { scheduleOf } from "../site/schedule.js";
import { calculateGym } from "../rules/gym.js";
import { calculateWedding } from "../rules/wedding.js";

test("적은 글자를 값으로 바꾼다", () => {
  assert.equal(parseValue("money", "1,200,000"), 1200000);
  assert.equal(parseValue("money", " "), undefined);
  assert.equal(parseValue("count", "0"), 0);
  assert.equal(parseValue("hours", "1.5"), 90);
  assert.equal(parseValue("hours", ""), undefined);
  for (const [text, value] of [["30만", 300000], ["30만원", 300000], ["1.5만", 15000], ["12만 5,000원", 125000]]) assert.equal(parseValue("money", text), value);
  for (const text of ["삼십만", "30만만", "-"]) assert.ok(Number.isNaN(parseValue("money", text)), text);
  assert.equal(parseValue("date", ""), undefined);
});

test("금액을 읽어 준다", () => {
  const expected = { 0: "0원", 5000: "5,000원", 300000: "30만 원", 1234500: "123만 4,500원", 100000000: "1억 원", 120005000: "1억 2,000만 5,000원" };
  for (const [amount, text] of Object.entries(expected)) assert.equal(readMoney(Number(amount)), text);
});

test("규칙이 요구하는 칸은 모두 화면에 있다", () => {
  const inputs = {
    gym: [{}, { unit: "period" }, { unit: "count" }],
    yoga: [{}, { unit: "period" }, { unit: "count" }],
    studycafe: [{}, { unit: "period" }, { unit: "time" }],
    academy: [{}, { started: true }, { started: true, months: 3 }],
    lodging: [{}, { season: "peak" }, { checkIn: "2028-11-07" }],
    wedding: [{}],
  };
  for (const [type, list] of Object.entries(inputs))
    for (const input of list) {
      const visible = TYPES[type].fields.filter((f) => !f.when || f.when(input)).map((f) => f.key);
      for (const key of TYPES[type].calculate(input).missing) assert.ok(visible.includes(key), `${type} ${key}`);
    }
});

const input = { paid: 300000, fault: "consumer", unit: "period", startDate: "2026-01-01", endDate: "2026-04-10", noticeDate: "2026-01-30" };

test("보낼 문장에 계산 결과와 근거가 들어간다", () => {
  const letter = writeLetter("gym", input, calculateGym(input));
  for (const text of ["180,000원", "-90,000원", "-30,000원", "2026-01-30", "소비자분쟁해결기준 별표 2(2025-12-18 시행)"]) assert.ok(letter.includes(text), text);
  assert.ok(!letter.includes("업체 사정"));
  assert.doesNotMatch(letter, /undefined|NaN/);
});

test("뺄 금액이 없으면 -0원이 아니라 0원으로 적는다", () => {
  const wedding = { total: 20000000, deposit: 1000000, contractDate: "2026-01-02", weddingDate: "2026-12-05", noticeDate: "2026-03-01" };
  const letter = writeLetter("wedding", wedding, calculateWedding(wedding));
  assert.match(letter, /계약추진비: 0원/);
  assert.doesNotMatch(letter, /-0원/);
});

test("돌려받을 금액이 없으면 문장을 만들지 않는다", () => {
  const wedding = { total: 20000000, deposit: 1000000, contractDate: "2026-01-02", weddingDate: "2026-12-05", noticeDate: "2026-12-04" };
  assert.equal(writeLetter("wedding", wedding, calculateWedding(wedding)), null);
});

test("숙박: 취소일부터 숙박일까지 금액이 바뀌는 날", () => {
  const lodging = { total: 100000, paid: 100000, checkIn: "2027-08-04", cancelDate: "2027-07-20", within24h: false }; // 수요일
  assert.deepEqual(scheduleOf("lodging", lodging, "2027-07-20").map((r) => [r.until, r.refund]), [
    ["2027-07-25", 100000], ["2027-07-28", 90000], ["2027-07-30", 70000], ["2027-08-01", 50000], ["2027-08-04", 20000],
  ]);
  // 오늘만 24시간 이내
  assert.deepEqual(scheduleOf("lodging", { ...lodging, cancelDate: "2027-08-02", within24h: true }, "2027-08-02").map((r) => [r.until, r.refund]), [
    ["2027-08-02", 100000], ["2027-08-04", 20000],
  ]);
});

test("예식: 더 낼 금액이 달라져도 줄을 나눈다", () => {
  const wedding = { total: 20000000, deposit: 1000000, contractDate: "2026-01-02", weddingDate: "2027-12-05", noticeDate: "2027-11-20" };
  assert.deepEqual(scheduleOf("wedding", wedding, "2027-11-20").map((r) => [r.until, r.extraDue]), [
    ["2027-11-25", 7000000], ["2027-12-04", 9000000], ["2027-12-05", 13000000],
  ]);
});

test("이미 알렸거나 금액이 그대로면 날짜별 안내가 없다", () => {
  const lodging = { total: 100000, paid: 100000, checkIn: "2027-08-04", cancelDate: "2027-07-20", within24h: false };
  assert.deepEqual(scheduleOf("lodging", lodging, "2027-07-21"), []);
  assert.deepEqual(scheduleOf("lodging", { ...lodging, cancelDate: "2027-08-03" }, "2027-08-01"), []);
  assert.deepEqual(scheduleOf("gym", input, "2026-01-01"), []);
});

test("업종마다 법령 기준인지 권고 기준인지 표시한다", () => {
  const labels = Object.fromEntries(Object.entries(TYPES).map(([type, { standing }]) => [type, standing[0]]));
  assert.deepEqual(labels, {
    gym: "법령 기준", yoga: "법령 기준", academy: "법령 기준",
    studycafe: "권고 기준", lodging: "권고 기준", wedding: "권고 기준",
  });
});
