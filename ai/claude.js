// 본인 PC에서 개발·평가할 때만 쓴다. 공개 사이트는 이 파일을 부르지 않는다.
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

const CACHE = new URL("../.cache/", import.meta.url);

/** 정해진 형식의 JSON 하나를 받는다. 같은 요청은 저장해 둔 답을 쓴다 */
export async function askClaude({ model, system, schema, prompt, run = 1 }) {
  const key = createHash("sha256").update(JSON.stringify([model, system, schema, prompt, run])).digest("hex").slice(0, 24);
  const file = new URL(`${key}.json`, CACHE);
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));

  // 도구를 주지 않고, 이 PC의 개인 설정(CLAUDE.md, 스킬, 연결)도 읽지 않게 한다
  const args = [
    "-p", "--safe-mode", "--tools", "", "--no-session-persistence",
    "--model", model, "--system-prompt", system,
    "--output-format", "json", "--json-schema", JSON.stringify(schema),
  ];
  const output = await new Promise((resolve, reject) => {
    const child = spawn("claude", args, { cwd: tmpdir() });
    let out = "", err = "";
    child.stdout.setEncoding("utf8").on("data", (chunk) => (out += chunk));
    child.stderr.setEncoding("utf8").on("data", (chunk) => (err += chunk));
    child.on("error", reject);
    child.on("close", (code) => (code === 0 ? resolve(out) : reject(new Error(`claude 종료 코드 ${code}: ${err || out}`))));
    child.stdin.end(prompt);
  });
  const reply = JSON.parse(output);
  if (reply.is_error || !reply.structured_output) throw new Error(`claude 답을 읽지 못했습니다: ${output.slice(0, 500)}`);
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(file, JSON.stringify(reply.structured_output));
  return reply.structured_output;
}
