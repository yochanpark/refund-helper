import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { calculateAcademy } from "../rules/academy.js";
import { calculateGym, calculateYoga } from "../rules/gym.js";
import { calculateLodging } from "../rules/lodging.js";
import { proRata } from "../rules/prorata.js";

const { cases, different } = JSON.parse(readFileSync(new URL("../eval/cases.json", import.meta.url), "utf8"));
const rules = { gym: calculateGym, yoga: calculateYoga, academy: calculateAcademy, lodging: calculateLodging, proRata };

for (const c of cases)
  test(`조정 사례 ${c.id}: 결정 금액과 1,000원 미만 차이`, () => {
    const { refund } = rules[c.rule](c.input);
    assert.ok(Math.abs(refund - c.decided) < 1000, `계산 ${refund}, 결정 ${c.decided}`);
  });

test("조정 사례 13984: 1원까지 같다", () => {
  assert.equal(calculateGym(cases.find((c) => c.id === "13984").input).refund, 114839);
});

test("조정 사례 13342: 기준대로 계산한 금액이 결정문에 적힌 것과 같다", () => {
  const c = different.find((d) => d.id === "13342");
  assert.equal(calculateLodging(c.input).refund, c.calculated);
});

test("조정 사례 13884: 기준과 다르게 조정됐고, 차이는 위약금뿐이다", () => {
  const c = different.find((d) => d.id === "13884");
  const { refund, steps } = calculateYoga(c.input);
  assert.equal(refund, c.calculated);
  assert.equal(refund - steps.at(-1).amount, c.decided);
});

test("조정 사례 12284: 결정과 다르다", () => {
  const c = different.find((d) => d.id === "12284");
  assert.equal(calculateLodging(c.input).refund, c.calculated);
});
