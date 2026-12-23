// 상담 글의 정답이 규칙과 맞는지 본다. 모델은 부르지 않는다.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TYPES } from "../site/fields.js";

const read = (name) => JSON.parse(readFileSync(new URL(`../eval/${name}.json`, import.meta.url), "utf8"));
const posts = read("posts");
const answers = read("answers");

test("글 60건과 정답의 번호가 같다", () => {
  assert.deepEqual(posts.map((p) => p.id), Array.from({ length: 60 }, (_, i) => i + 1));
  assert.deepEqual(answers.map((a) => a.id), posts.map((p) => p.id));
});

for (const { id, type, status, input, missing } of answers)
  test(`정답 ${id}: ${status}`, () => {
    if (status === "out") return assert.equal(input, undefined);
    for (const field of TYPES[type].fields.filter((f) => f.key in input))
      assert.ok(!field.when || field.when(input), `${field.key}는 이 입력에서 묻지 않는 칸이다`);
    const result = TYPES[type].calculate(input);
    if (status === "ask") assert.deepEqual([...result.missing].sort(), [...missing].sort());
    else assert.ok(Number.isSafeInteger(result.refund), JSON.stringify(result));
  });
