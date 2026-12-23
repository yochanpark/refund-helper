// node eval/run.js            개발용 1~20번
// node eval/run.js --final    최종용 21~60번. 지시문과 코드를 고정한 뒤에만 돌린다
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { extract } from "../ai/extract.js";
import { TYPES } from "../site/fields.js";

const arg = (name, fallback) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : fallback);
const final = process.argv.includes("--final");
const model = arg("--model", "claude-sonnet-5-6");
const run = Number(arg("--run", 1));

const read = (name) => JSON.parse(readFileSync(new URL(`${name}.json`, import.meta.url), "utf8"));
const answers = new Map(read("answers").map((a) => [a.id, a]));
const posts = read("posts").filter((p) => (final ? p.id > 20 : p.id <= 20));

/** 정답과 다른 항목 */
function compare(got, want) {
  const wrong = [];
  const check = (key, a, b) => a !== b && wrong.push(`${key}: ${a ?? "없음"} (정답 ${b ?? "없음"})`);
  check("판단", got.status, want.status);
  check("업종", got.type, want.type);
  if (want.status === "out" || got.status === "out") check("이유", got.out, want.out);
  const keys = new Set([...Object.keys(got.input ?? {}), ...Object.keys(want.input ?? {})]);
  for (const key of keys) check(key, got.input?.[key], want.input?.[key]);
  return { wrong, keys: keys.size + 2 };
}

const results = [];
const queue = [...posts];
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let post; (post = queue.shift()); ) {
    const want = answers.get(post.id);
    let got;
    try {
      got = await extract(post, { model, run });
    } catch (error) {
      got = { status: "failed", error: error.message };
    }
    results.push({ id: post.id, want, got, ...compare(got, want) });
  }
}));
results.sort((a, b) => a.id - b.id);

for (const { id, wrong, got } of results)
  if (wrong.length) console.log(`✗ ${id}\n    ${wrong.join("\n    ")}${got.error ? `\n    ${got.error}` : ""}`);

const refundOf = (want) => TYPES[want.type].calculate(want.input);
const calc = results.filter((r) => r.want.status === "calc");
const ask = results.filter((r) => r.want.status === "ask");
const out = results.filter((r) => r.want.status === "out");
const count = (list, ok) => `${list.filter(ok).length}/${list.length}`;
const keys = results.reduce((sum, r) => sum + r.keys, 0);
const wrongKeys = results.reduce((sum, r) => sum + r.wrong.length, 0);
const summary = {
  model, run, set: final ? "final" : "dev",
  "항목 정확도": `${keys - wrongKeys}/${keys}`,
  "글 전체가 맞은 비율": count(results, (r) => !r.wrong.length),
  "최종 금액": count(calc, (r) => {
    const want = refundOf(r.want);
    return r.got.status === "calc" && r.got.refund === want.refund && r.got.extraDue === (want.extraDue ?? 0);
  }),
  "빠진 것을 정확히 되물음": count(ask, (r) => r.got.status === "ask" && [...r.got.missing].sort().join() === [...r.want.missing].sort().join()),
  "다루지 않는 일을 가려냄": count(out, (r) => r.got.status === "out"),
};
console.log(summary);
mkdirSync(new URL("results/", import.meta.url), { recursive: true });
writeFileSync(new URL(`results/${summary.set}-${model}-${run}.json`, import.meta.url), JSON.stringify({ summary, results }, null, 1));
