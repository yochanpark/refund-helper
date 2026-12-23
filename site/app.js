import { won } from "../rules/common.js";
import { isDate, lastDayOfMonths } from "../rules/dates.js";
import { EXAMPLES } from "./examples.js";
import { TYPES, parseValue, questionOf, readMoney } from "./fields.js";
import { writeLetter } from "./letter.js";
import { scheduleOf } from "./schedule.js";

const $ = (id) => document.getElementById(id);

function element(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

let type = null;
let choices = {}; // 고르는 칸의 값. 나머지는 입력 칸에서 바로 읽는다
let example = null; // 예시를 고른 상태. 값을 고치면 비운다
let pickedMonths = null; // 끝나는 날을 "3개월" 같은 버튼으로 채웠으면 그 개월 수

/** 고르는 버튼 묶음 */
function radios(name, options, selected, onPick) {
  return options.map(([value, label]) => {
    const input = element("input", { type: "radio", name, checked: value === selected });
    input.addEventListener("change", () => onPick(value));
    return element("label", { className: "option" }, input, element("span", { textContent: label }));
  });
}

function today() {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
}

function fillEndDate() {
  const start = $("f-startDate").value;
  if (pickedMonths && isDate(start)) $("f-endDate").value = lastDayOfMonths(start, pickedMonths);
}

/** 날짜 칸 아래의 "오늘", "3개월" 버튼 */
function shortcuts(field) {
  const button = (textContent, onClick) => {
    const node = element("button", { type: "button", className: "shortcut", textContent });
    node.addEventListener("click", onClick);
    return node;
  };
  if (field.today) return [button("오늘", () => { $(`f-${field.key}`).value = today(); changed(); })];
  return (field.months ?? []).map((months) => button(`${months}개월`, () => {
    if (!isDate($("f-startDate").value)) {
      showFieldError("startDate", "시작일을 먼저 넣어 주세요.");
      return focusField("startDate");
    }
    pickedMonths = months;
    fillEndDate();
    changed();
  }));
}

function buildField(field) {
  const id = `f-${field.key}`;
  const describedBy = `${id}-hint ${id}-error`;
  const hint = element("p", { id: `${id}-hint`, className: "hint", textContent: field.hint ?? "", hidden: !field.hint });
  const error = element("p", { id: `${id}-error`, className: "error", hidden: true });

  if (field.kind === "choice") {
    if ("initial" in field) choices[field.key] ??= field.initial;
    const box = element("fieldset", { id: `${id}-box`, className: "field" },
      element("legend", { textContent: field.label }), hint,
      element("div", { className: "options" }, ...radios(field.key, field.options, choices[field.key], (value) => {
        choices[field.key] = value;
        changed();
      })), error);
    box.setAttribute("aria-describedby", describedBy);
    return box;
  }

  const input = element("input", { id, type: field.kind === "date" ? "date" : "text", autocomplete: "off" });
  if (field.kind !== "date") input.inputMode = field.kind === "hours" ? "decimal" : "numeric";
  input.setAttribute("aria-describedby", describedBy);
  input.addEventListener("input", () => {
    if (field.key === "endDate") pickedMonths = null;
    if (field.key === "startDate") fillEndDate();
    changed();
  });
  const below = [];
  if (field.kind === "money") {
    const reading = element("p", { className: "reading" });
    const read = () => {
      const value = parseValue("money", input.value);
      reading.textContent = value > 0 && Number.isSafeInteger(value) ? readMoney(value) : "";
      return value;
    };
    input.addEventListener("input", read);
    input.addEventListener("blur", () => {
      const value = read();
      if (Number.isSafeInteger(value)) input.value = value.toLocaleString("ko-KR");
    });
    below.push(reading);
  }
  const quick = shortcuts(field);
  if (quick.length) below.push(element("div", { className: "shortcuts" }, ...quick));
  const suffix = field.kind === "money" ? "원" : field.unit;
  return element("div", { id: `${id}-box`, className: "field" },
    element("label", { htmlFor: id, textContent: field.label }), hint,
    element("div", { className: "control" }, input, ...(suffix ? [element("span", { textContent: suffix })] : [])), ...below, error);
}

/** 보이는 칸의 값만 모은다. 앞 칸의 답에 따라 뒤 칸이 보일지 정해진다 */
function readInput() {
  const input = {};
  for (const field of TYPES[type].fields) {
    const visible = !field.when || field.when(input);
    $(`f-${field.key}-box`).hidden = !visible;
    if (visible) input[field.key] = field.kind === "choice" ? choices[field.key] : parseValue(field.kind, $(`f-${field.key}`).value);
  }
  return input;
}

function clearErrors() {
  for (const node of document.querySelectorAll("#form .error")) node.hidden = true;
  for (const node of document.querySelectorAll("[aria-invalid]")) node.removeAttribute("aria-invalid");
}

/** 값이 바뀌면 앞서 보여 준 결과는 맞지 않으므로 감춘다 */
function changed() {
  readInput();
  clearErrors();
  $("result").hidden = true;
  showExample(null);
}

function showExample(next) {
  example = next;
  $("example-text").hidden = !next;
  $("example-text").replaceChildren(...(next ? [next.text, element("small", { textContent: `글 쓴 날 ${next.written} · 지어낸 글입니다` })] : []));
  for (const button of $("examples").children) button.setAttribute("aria-pressed", button.textContent === next?.title);
}

/** values가 있으면 그 값으로 칸을 채운다 */
function pickType(next, values = {}) {
  type = next;
  choices = {};
  for (const { key, kind } of TYPES[type].fields) if (kind === "choice" && key in values) choices[key] = values[key];
  pickedMonths = null;
  $("fields").replaceChildren(...TYPES[type].fields.map(buildField));
  $("scope").textContent = TYPES[type].scope ?? "";
  $("scope").hidden = !TYPES[type].scope;
  $("submit").hidden = false;
  for (const { key, kind } of TYPES[type].fields) {
    if (kind === "choice" || !(key in values)) continue;
    const input = $(`f-${key}`);
    input.value = kind === "hours" ? values[key] / 60 : values[key];
    input.dispatchEvent(new Event("blur")); // 금액에 쉼표와 읽기를 붙인다
  }
  changed();
}

function showFieldError(key, message) {
  const error = $(`f-${key}-error`);
  error.textContent = message;
  error.hidden = false;
  $(`f-${key}`)?.setAttribute("aria-invalid", "true");
}

function focusField(key) {
  ($(`f-${key}`) ?? $(`f-${key}-box`).querySelector("input")).focus();
}

function showError(message) {
  // 규칙은 "칸 이름: 이유"로 알려 준다. 해당 칸이 있으면 그 아래에 보여 준다
  const key = TYPES[type].fields.find((field) => message.startsWith(`${field.key}: `))?.key;
  if (key) {
    const { kind } = TYPES[type].fields.find((field) => field.key === key);
    showFieldError(key, { money: "숫자로 적어 주세요. 예: 300,000 또는 30만", date: "날짜를 다시 확인해 주세요." }[kind] ?? "숫자로 적어 주세요.");
    focusField(key);
  } else {
    $("form-error").textContent = message;
    $("form-error").hidden = false;
  }
}

/** 금액이 왜 그렇게 나왔는지 한 줄로 */
function summarize({ refund, steps }) {
  const paid = steps[0].amount;
  if (refund === paid) return `낸 돈 ${won(paid)}을 모두 돌려받는 것으로 계산됩니다.`;
  if (refund > paid) return `낸 돈 ${won(paid)}보다 ${won(refund - paid)} 많습니다. 업체가 주는 위약금이 들어 있습니다.`;
  if (refund === 0) return `낸 돈 ${won(paid)}보다 빼야 할 금액이 많거나 같습니다.`;
  return `낸 돈 ${won(paid)}에서 ${won(paid - refund)}을 뺀 금액입니다.`;
}

const readDate = (date) => `${Number(date.slice(5, 7))}월 ${Number(date.slice(8))}일`;

function showSchedule(input) {
  const rows = scheduleOf(type, input, today());
  $("schedule").hidden = rows.length === 0;
  $("schedule-rows").replaceChildren(...rows.map(({ until, refund, extraDue }) => {
    const cell = element("td", { textContent: won(refund) });
    if (extraDue) cell.append(element("small", { textContent: `더 낼 수 있는 돈 ${won(extraDue)}` }));
    return element("tr", {}, element("th", { scope: "row", textContent: `${readDate(until)}까지` }), cell);
  }));
}

function showResult(input, result) {
  $("result-title").textContent = `${TYPES[type].label} 환급액`;
  $("amount").textContent = won(result.refund);
  $("summary").textContent = summarize(result);
  $("extra").hidden = !result.extraDue;
  $("extra").textContent = result.extraDue ? `위약금이 계약금보다 커서 ${won(result.extraDue)}을 더 내야 할 수 있습니다.` : "";
  $("steps").replaceChildren(...result.steps.map(({ label, amount }) =>
    element("tr", {}, element("th", { scope: "row", textContent: label }), element("td", { textContent: won(amount) }))));
  const { name, effective, page } = result.basis;
  $("basis").replaceChildren(`근거: ${name}${page ? ` ${page}쪽` : ""} `, element("span", { textContent: `(${effective} 시행)` }));
  const [standing, meaning] = TYPES[type].standing;
  $("standing").replaceChildren(element("strong", { textContent: standing }), ` ${meaning}`);
  $("notes").replaceChildren(...result.notes.map((textContent) => element("li", { textContent })));

  showSchedule(input);

  const letter = example ? example.letter : writeLetter(type, input, result);
  $("letter-box").hidden = !letter;
  $("no-letter").hidden = Boolean(letter);
  $("letter").value = letter ?? "";
  $("copied").textContent = "";
  $("result").hidden = false;
  // 문장이 잘리지 않게 칸 높이를 내용에 맞춘다
  $("letter").style.height = "auto";
  $("letter").style.height = `${$("letter").scrollHeight + 2}px`;
  $("result-title").focus({ preventScroll: true });
  $("result").scrollIntoView({ block: "start" });
}

function calculate() {
  clearErrors();
  const input = readInput();
  const result = TYPES[type].calculate(input);
  if (result.missing) {
    // 화면에 보이는 순서대로 첫 번째 빈칸으로 옮긴다
    const empty = TYPES[type].fields.filter((field) => result.missing.includes(field.key));
    for (const field of empty) showFieldError(field.key, questionOf(field));
    focusField(empty[0].key);
  } else if (result.error) showError(result.error);
  else showResult(input, result);
}

$("form").addEventListener("submit", (event) => {
  event.preventDefault();
  calculate();
});

$("copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("letter").value);
    $("copied").textContent = "복사했습니다.";
  } catch {
    $("letter").select();
    $("copied").textContent = "자동으로 복사하지 못했습니다. 선택된 문장을 직접 복사해 주세요.";
  }
});

if (navigator.share) {
  $("share").hidden = false;
  $("share").addEventListener("click", () => navigator.share({ text: $("letter").value }).catch(() => {})); // 보내지 않고 닫아도 오류로 온다
}

$("types").append(...radios("type", Object.entries(TYPES).map(([key, { label }]) => [key, label]), null, pickType));

$("examples").append(...EXAMPLES.map((item) => {
  const button = element("button", { type: "button", className: "shortcut", textContent: item.title });
  button.addEventListener("click", () => {
    const index = Object.keys(TYPES).indexOf(item.type);
    $("types").querySelectorAll("input")[index].checked = true;
    pickType(item.type, item.input);
    showExample(item);
    calculate();
  });
  return button;
}));
