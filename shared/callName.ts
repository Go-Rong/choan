// 상대가 나를 부를 호칭(별명). 선택 입력이고, 이 대화에만 쓴다 (계정에 저장하지 않는다).
// 호칭은 AI 지시문에 들어가므로 짧은 낱말만 받는다. 화면과 서버가 같은 규칙을 쓴다.

import { ga } from "./josa";

export const MAX_CALL_NAME = 12;

/** 이름을 모를 때 쓰는 자리 표시의 알맹이: "OOOO", "○○", "XXX", "[이름]", "00"(뒤에 씨·님이 있을 때만) */
const BLANK_CORE = String.raw`(?:[○◯〇●△□*_]{2,}|(?<![0-9A-Za-z])(?:O{2,}|X{2,})(?![0-9A-Za-z])|(?<![0-9A-Za-z])[O0oXx]{2,}(?=\s*(?:씨|님)(?![가-힣]*앗))|[\[{<(]\s*(?:이름|호칭|별명|사용자|성함|name)[^\]}>)]*[\]}>)])`;

/** 앞뒤 공백을 떼고 검사한다. 비어 있으면 호칭 없음(null) */
export function parseCallName(raw: string | null | undefined): { value: string | null; error: string | null } {
  const v = (raw ?? "").trim().replace(/\s+/g, " ");
  if (!v) return { value: null, error: null };
  const bad = (error: string) => ({ value: null, error });
  if (v.length > MAX_CALL_NAME) return bad(`호칭은 ${MAX_CALL_NAME}자 이내로 써 주세요`);
  if (!/^[가-힣A-Za-z0-9 ]+$/.test(v)) return bad("호칭은 한글, 영문, 숫자로만 써 주세요");
  if ((v.match(/\d/g) ?? []).length > 4) return bad("호칭에 전화번호 같은 긴 숫자는 쓰지 마세요");
  if (!/[가-힣A-Za-z]/.test(v) || new RegExp(BLANK_CORE).test(v)) return bad("부를 수 있는 호칭으로 써 주세요 (예: 김 대리, 민수)");
  return { value: v, error: null };
}

/** 이미 부르는 말이 붙어 있어 "씨"를 더하지 않는 호칭 */
const TITLED =
  /(?:씨|님|대리|과장|차장|부장|팀장|실장|사원|주임|선임|책임|수석|인턴|매니저|대표|사장|이사|선생|쌤|교수|박사|형|누나|언니|오빠|동생|아들|딸|엄마|아빠|이모|삼촌|고모|자기|여보|친구)$/;

export interface CallForms {
  /** 문장 속에서 가리킬 때: "민수 씨", "민수", "김 대리" */
  noun: string;
  /** 직접 부를 때: "민수 씨", "민수야", "김 대리" */
  vocative: string;
}

/** 상대의 말투에 맞는 부르는 말. casual: 반말을 쓰는 사이 */
export function callForms(name: string, casual: boolean): CallForms {
  if (TITLED.test(name)) return { noun: name, vocative: name };
  if (!casual) return { noun: `${name} 씨`, vocative: `${name} 씨` };
  // 한글 이름만 아/야를 붙인다
  if (!/[가-힣]$/.test(name)) return { noun: name, vocative: name };
  return { noun: name, vocative: ga(name) === `${name}이` ? `${name}아` : `${name}야` };
}

const PARTICLE = "(?:에게는|한테는|에게|한테|처럼|이랑|랑|하고|이라면|라면|가|이|은|는|을|를|의|도|만|과|와)";
const BLANK = new RegExp(String.raw`${BLANK_CORE}(?:\s*(?:씨|님|사원|주임|대리|과장|선생님))?(?:(아|야)(?![가-힣])|(${PARTICLE})(?![가-힣]))?(?![가-힣])([,，]?\s*)`, "g");

/** 자리 표시가 남았으면 호칭으로 바꾸고, 호칭이 없으면 조사까지 자연스럽게 뺀다 ("OOOO 씨 마음은" → "마음은") */
export function fillNameBlanks(text: string, forms: CallForms | null): string {
  const out = text.replace(BLANK, (_m, call: string | undefined, particle: string | undefined, tail: string) => {
    if (!forms) return "";
    return `${call ? forms.vocative : forms.noun}${particle ?? ""}${tail}`;
  });
  return out === text ? text : out.replace(/[,，]\s*(?=[.!?…]|$)/g, "").replace(/\s+([.,!?…])/g, "$1").replace(/\s{2,}/g, " ").trim();
}

/** 부르는 말이 겹친 것을 바로잡는다 ("김 대리 씨", "김 대리님 씨", "민수 씨 씨") */
export function fixDoubledTitle(text: string, name: string): string {
  const n = name.replace(/ /g, "\\s*");
  if (TITLED.test(name)) return text.replace(new RegExp(`(${n}(?:님)?)\\s*씨(?![가-힣]*앗)`, "g"), "$1").replace(new RegExp(`(${n})님님`, "g"), "$1님");
  return text.replace(new RegExp(`(${n})\\s*씨\\s*(?:씨|님)`, "g"), "$1 씨");
}

/** 오래 남는 글(도감의 속마음)에서 호칭을 뺀다 */
export function removeCallName(text: string, name: string): string {
  const n = name.replace(/ /g, "\\s*");
  const re = new RegExp(String.raw`(?<![가-힣A-Za-z0-9])${n}(?:\s*(?:씨|님))?(?:아|야|이?${PARTICLE})?(?![가-힣A-Za-z0-9])[,，]?\s*`, "g");
  return text.replace(re, "").trim();
}
