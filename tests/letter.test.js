// Claude가 쓴 문장의 검사와, 만들어 둔 예시가 지금 규칙과 맞는지 본다. 모델은 부르지 않는다.
import test from "node:test";
import assert from "node:assert/strict";
import { problemsOf } from "../ai/letter.js";
import { calculateGym } from "../rules/gym.js";
import { EXAMPLES } from "../site/examples.js";
import { TYPES, questionOf } from "../site/fields.js";
import { writeLetter } from "../site/letter.js";

const input = { paid: 300000, fault: "consumer", unit: "period", startDate: "2026-01-01", endDate: "2026-04-10", noticeDate: "2026-01-30" };
const result = calculateGym(input);
const base = writeLetter("gym", input, result);
const good = "2026-01-30에 해지를 알렸습니다. 소비자분쟁해결기준 별표 2에 따라 180,000원 환급을 요청합니다.";

test("계산과 맞는 문장은 통과한다", () => {
  assert.deepEqual(problemsOf(good, base, result), []);
  assert.deepEqual(problemsOf(base, base, result), []);
});

test("금액, 날짜, 숫자, 근거가 다르면 걸러낸다", () => {
  const bad = [
    good.replace("180,000", "200,000"),
    good.replace("180,000", "90,000"), // 계산 과정에는 있지만 환급액이 아니다
    good.replace("180,000원", "18만 원"),
    good.replace("2026-01-30", "2026-01-31"),
    good + " 7일 안에 보내 주세요.",
    good.replace("소비자분쟁해결기준 별표 2", "소비자보호법"),
  ];
  for (const letter of bad) assert.notDeepEqual(problemsOf(letter, base, result), [], letter);
});

test("화면 예시는 지금 규칙으로 계산해도 문장과 맞는다", () => {
  assert.equal(EXAMPLES.length, 4);
  for (const { type, input, letter, title } of EXAMPLES) {
    const result = TYPES[type].calculate(input);
    if (letter) assert.deepEqual(problemsOf(letter, writeLetter(type, input, result), result), [], title);
    else assert.ok(result.missing.length, title);
  }
});

test("입력하는 칸마다 되묻는 말이 있다", () => {
  for (const { fields } of Object.values(TYPES))
    for (const field of fields)
      if (field.kind !== "choice" && field.key !== "prepCost") assert.notEqual(questionOf(field), "하나를 골라 주세요.", field.key);
});
