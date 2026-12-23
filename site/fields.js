// 업종마다 화면에 보여 줄 입력 칸. when이 있으면 그 조건일 때만 보인다.
import { calculateAcademy } from "../rules/academy.js";
import { calculateGym, calculateYoga } from "../rules/gym.js";
import { calculateLodging } from "../rules/lodging.js";
import { calculateStudycafe } from "../rules/studycafe.js";
import { calculateWedding } from "../rules/wedding.js";

const YES_NO = [[true, "예"], [false, "아니요"]];
const PAID = { key: "paid", kind: "money", label: "실제로 낸 금액", hint: "할인받은 뒤 낸 금액입니다. 보증금은 빼 주세요." };

const fault = (hint) => ({
  key: "fault", kind: "choice", label: "누구 사정으로 그만두나요?", hint,
  options: [["consumer", "내 사정"], ["business", "업체 사정"]],
});

const PERIOD = [
  { key: "startDate", kind: "date", label: "이용 시작일" },
  { key: "endDate", kind: "date", label: "이용 끝나는 날", months: [1, 3, 6, 12] },
  { key: "noticeDate", kind: "date", label: "그만두겠다고 알린 날", hint: "아직 알리지 않았다면 알릴 날을 넣어 주세요.", today: true },
].map((field) => ({ ...field, when: (input) => input.unit === "period" }));

const COUNT = [
  { key: "totalCount", kind: "count", label: "계약한 횟수", unit: "회" },
  { key: "usedCount", kind: "count", label: "이용한 횟수", unit: "회", hint: "당일에 빠져서 차감된 수업도 넣어 주세요." },
].map((field) => ({ ...field, when: (input) => input.unit === "count" }));

const TIME = [
  { key: "totalMinutes", kind: "hours", label: "계약한 시간", unit: "시간" },
  { key: "usedMinutes", kind: "hours", label: "이용한 시간", unit: "시간" },
].map((field) => ({ ...field, when: (input) => input.unit === "time" }));

const unit = (options) => ({ key: "unit", kind: "choice", label: "어떤 이용권인가요?", options });
const PERIOD_OR_COUNT = [unit([["period", "기간제"], ["count", "횟수제"]]), ...PERIOD, ...COUNT];

const started = (input) => input.started === true;

// 숙박일에 따라 필요해지는 칸은 규칙에 물어서 보여 준다
const lodgingNeeds = (key) => (input) =>
  calculateLodging({ ...input, within24h: undefined, holidayEve: undefined }).missing?.includes(key) ?? false;

// 근거의 성격: [표시, 설명]
const ADVISORY = ["권고 기준", "합의할 때 쓰는 기준이라, 업체가 받아들이지 않으면 이것만으로 강제할 수는 없습니다."];

export const TYPES = {
  gym: {
    label: "헬스장·체육시설",
    calculate: calculateGym,
    standing: ["법령 기준", "체육시설법 시행령 별표 3의2에도 같은 반환 기준이 있습니다."],
    fields: [fault("폐업, 이전, 시설 고장은 업체 사정입니다. 계약이나 광고와 실제가 다르면 전액 환급 대상이라 이 계산과 다릅니다."), PAID, ...PERIOD_OR_COUNT],
  },
  yoga: {
    label: "요가·필라테스",
    calculate: calculateYoga,
    standing: ["법령 기준", "방문판매법에 따른 고시입니다. 업체 사정일 때 더하는 위약금 10%만 권장 약관에 있는 내용입니다."],
    fields: [fault("폐업이나 수업 폐강은 업체 사정입니다."), PAID, ...PERIOD_OR_COUNT],
  },
  studycafe: {
    label: "스터디카페",
    calculate: calculateStudycafe,
    standing: ADVISORY,
    fields: [fault("폐업, 이전, 시설 고장은 업체 사정입니다."), PAID, unit([["period", "기간제"], ["time", "시간제"]]), ...PERIOD, ...TIME],
  },
  academy: {
    label: "학원",
    scope: "내 사정으로 그만둘 때만 계산합니다. 독서실과 녹화된 인터넷 강의는 계산이 달라 다루지 않습니다.",
    calculate: calculateAcademy,
    standing: ["법령 기준", "학원법 시행령 별표 4에도 같은 반환 기준이 있습니다."],
    fields: [
      { key: "paid", kind: "money", label: "낸 수강료", hint: "여러 달을 냈다면 모두 더한 금액입니다." },
      { key: "started", kind: "choice", label: "수업이 시작됐나요?", options: YES_NO },
      { key: "months", kind: "count", label: "수강료를 낸 기간", unit: "개월", when: started },
      { key: "currentMonth", kind: "count", label: "몇 번째 달에 그만두나요?", unit: "번째 달", when: (input) => started(input) && input.months > 1 },
      { key: "monthTotal", kind: "count", label: "그만두는 달의 전체 수업 횟수", unit: "회", hint: "수업마다 길이가 다르면 두 칸 모두 횟수 대신 시간으로 넣어 주세요.", when: started },
      { key: "monthElapsed", kind: "count", label: "그중 지나간 수업 횟수", unit: "회", hint: "빠진 수업도 넣어 주세요.", when: started },
    ],
  },
  lodging: {
    label: "숙박",
    scope: "내 사정으로 취소할 때만 계산합니다. 태풍 같은 천재지변으로 못 가는 경우는 기준이 다릅니다.",
    calculate: calculateLodging,
    standing: ADVISORY,
    fields: [
      { key: "total", kind: "money", label: "총 숙박 요금" },
      { key: "paid", kind: "money", label: "지금까지 낸 금액", hint: "예약금만 냈다면 예약금을 넣어 주세요." },
      { key: "checkIn", kind: "date", label: "숙박 예정일" },
      { key: "cancelDate", kind: "date", label: "취소를 알린 날", hint: "아직 알리지 않았다면 알릴 날을 넣어 주세요.", today: true },
      {
        key: "season", kind: "choice", label: "업체 약관에서 숙박일이 성수기인가요?", initial: "",
        options: [["", "모름"], ["peak", "성수기"], ["off", "비수기"]],
      },
      { key: "within24h", kind: "choice", label: "예약한 지 24시간 안에 취소했나요?", options: YES_NO, when: lodgingNeeds("within24h") },
      { key: "holidayEve", kind: "choice", label: "숙박 다음 날이 공휴일인가요?", options: YES_NO, when: lodgingNeeds("holidayEve") },
    ],
  },
  wedding: {
    label: "예식장",
    scope: "내 사정으로 취소할 때만 계산합니다. 감염병으로 취소하는 경우는 기준이 다릅니다.",
    calculate: calculateWedding,
    standing: ADVISORY,
    fields: [
      { key: "total", kind: "money", label: "계약서의 총비용", hint: "식사비와 대관료 등을 모두 더한 금액입니다." },
      { key: "deposit", kind: "money", label: "낸 계약금" },
      { key: "contractDate", kind: "date", label: "계약일" },
      { key: "weddingDate", kind: "date", label: "예식일" },
      { key: "noticeDate", kind: "date", label: "취소를 알린 날", hint: "아직 알리지 않았다면 알릴 날을 넣어 주세요.", today: true },
      { key: "prepCost", kind: "money", label: "동의한 계약추진비 (없으면 비워 두세요)", hint: "이미 받은 서비스 가운데 미리 서면으로 안내받아 동의한 금액입니다." },
    ],
  },
};

/** 화면에 적은 글자를 규칙이 받는 값으로 바꾼다. 비어 있으면 undefined */
export function parseValue(kind, text) {
  if (kind === "date") return text || undefined;
  if (kind === "hours") {
    const value = text.trim();
    // 숫자가 아니면 NaN이 되어 규칙이 잘못된 값으로 알려 준다
    return value === "" ? undefined : Math.round(Number(value) * 60);
  }
  const value = text.replace(/[,\s]/g, "").replace(/원$/, "");
  if (value === "") return undefined;
  const man = kind === "money" && value.match(/^(\d+(?:\.\d+)?)만(\d{0,4})$/);
  return man ? Math.round(Number(man[1]) * 10000) + Number(man[2]) : Number(value);
}

/** 1234500 → "123만 4,500원". 0이 몇 개인지 세지 않아도 되게 읽어 준다 */
export function readMoney(amount) {
  const parts = [[Math.floor(amount / 1e8), "억"], [Math.floor(amount / 1e4) % 1e4, "만"], [amount % 1e4, ""]]
    .filter(([value]) => value > 0)
    .map(([value, name]) => value.toLocaleString("ko-KR") + name);
  return (parts.join(" ") || "0") + (amount % 1e4 || amount === 0 ? "원" : " 원");
}

const QUESTIONS = {
  paid: "얼마를 내셨나요?",
  startDate: "이용을 언제 시작했나요?",
  endDate: "이용 기간이 언제 끝나나요?",
  totalCount: "모두 몇 회를 계약했나요?",
  usedCount: "지금까지 몇 회를 이용했나요?",
  totalMinutes: "모두 몇 시간을 계약했나요?",
  usedMinutes: "지금까지 몇 시간을 이용했나요?",
  months: "몇 개월 치를 내셨나요?",
  currentMonth: "몇 번째 달인지 적어 주세요.",
  monthTotal: "그만두는 달에 수업이 모두 몇 번인가요?",
  monthElapsed: "그달 수업이 몇 번 지났나요?",
  checkIn: "언제 묵기로 했나요?",
  cancelDate: "취소를 언제 알렸나요, 또는 알릴 건가요?",
  deposit: "계약금을 얼마 내셨나요?",
  contractDate: "언제 계약했나요?",
  weddingDate: "예식일이 언제인가요?",
  noticeDate: "언제 알렸나요, 또는 알릴 건가요?",
  total: "총 얼마로 계약했나요?",
};

/** 빠진 칸을 되묻는 말. 고르는 칸은 이름이 이미 질문이다 */
export const questionOf = (field) => QUESTIONS[field.key] ?? "하나를 골라 주세요.";
