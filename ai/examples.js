// 개발용 상담 글에서 화면에 보여 줄 예시를 미리 만든다: node ai/examples.js
import { readFileSync, writeFileSync } from "node:fs";
import { TYPES } from "../site/fields.js";
import { extract } from "./extract.js";
import { writeCustomLetter } from "./letter.js";

const PICKED = { 1: "이직으로 헬스장 해지", 17: "필라테스 수업이 없어짐", 19: "예식장 계약 후 마음이 바뀜", 8: "정보가 빠진 글" };
const model = "claude-sonnet-5-6";

const posts = JSON.parse(readFileSync(new URL("../eval/posts.json", import.meta.url), "utf8")).filter((p) => p.id <= 20);

// 문장은 개발용 글 전체로 확인하고, 화면에는 고른 것만 넣는다
const made = await Promise.all(posts.map(async (post) => {
  const { type, status, input } = await extract(post, { model, run: 1 });
  const custom = status === "calc" ? await writeCustomLetter(post.text, type, input, TYPES[type].calculate(input), { model }) : null;
  if (custom) console.log(post.id, custom.problems.length ? `기본 문장으로 바꿈: ${custom.problems.join(", ")}` : "통과");
  return { id: post.id, title: PICKED[post.id], written: post.written, text: post.text, type, input, letter: custom?.letter ?? null };
}));

const examples = Object.keys(PICKED).map(Number).sort((a, b) => (a === 8) - (b === 8) || a - b).map((id) => made.find((m) => m.id === id));
writeFileSync(
  new URL("../site/examples.js", import.meta.url),
  `// ai/examples.js가 만든 파일. 가상 상담 글과 Claude가 뽑은 값, Claude가 쓴 문장이다.\nexport const EXAMPLES = ${JSON.stringify(examples, null, 2)};\n`,
);
