// 대화가 끝날 때 상대가 언짢았는지. 화면에 보인 표정과 결과 문구가 어긋나지 않게, 표정과 같은 함수(moodOf)로 정한다.

import type { Session } from "../session/store";
import { moodOf } from "../session/views";

export type Strain = "annoyed" | "walked_out";

export const STRAIN_TEXT: Record<Strain, string> = {
  annoyed: "상대가 언짢은 채로 끝났어요.",
  walked_out: "상대가 먼저 대화를 끊었어요.",
};

export const PASSIVE_TEXT = "관계가 나빠지지는 않았지만, 원하는 것을 제대로 말하지 못했어요.";

/**
 * 말끝을 흐리거나 물러서기만 하다 끝난 대화인가. 부딪히지 않아 관계 온도가 그대로인 것을 "관계를 지켰다"고 칭찬하지 않으려고 쓴다.
 * 절반 넘게 흐리거나 물러섰고, 근거·대안을 대거나 상대 마음을 풀거나 얻어 낸 턴이 하나도 없을 때만.
 */
export function isPassive(log: Session["log"]): boolean {
  const weak = log.filter((l) => l.judgment.tooIndirect || l.judgment.retreated || l.judgment.swayedByPressure).length;
  return (
    weak * 2 > log.length &&
    log.every(
      (l) =>
        !l.judgment.evidence &&
        !l.judgment.alternativeProposed &&
        l.events.newTriggers.length === 0 &&
        l.events.relationshipDelta <= 0 &&
        l.events.offerDelta <= 0,
    )
  );
}

/** 사용자가 마지막으로 본 상대 표정이 나빴으면 그 종류, 아니면 null */
export function strainOf(s: Pick<Session, "state" | "log">): Strain | null {
  const last = s.log.at(-1);
  if (!last) return null;
  // 사용자가 직접 끝냈으면 마지막 턴의 표정이 곧 끝날 때 표정이다
  const mood = moodOf(last.after, last.directive.stance);
  if (mood === "walked_out") return "walked_out";
  return mood === "annoyed" ? "annoyed" : null;
}
