import { BookOpen, CircleUserRound, Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import type { FeedbackReport, Moment, SessionView } from "../shared/types";
import { Intro } from "./screens/Intro";
import { Setup } from "./screens/Setup";
import { Chat } from "./screens/Chat";
import { Swap } from "./screens/Swap";
import { Result } from "./screens/Result";
import { Collection } from "./screens/Collection";
import { Admin } from "./screens/Admin";
import { LoadFailed } from "./screens/LoadFailed";
import { Account } from "./screens/Account";
import { useTheme } from "./theme";
import { startGuest, useAccount } from "./account";
import { api, ApiError, forgetTalk, keepTalk, keptTalk } from "./api";
import { logPage } from "./log";

type Screen =
  | { name: "intro" }
  /** 새로고침 뒤 하던 대화를 다시 받는 중. gone: 서버에서 지워져 다시 시도해도 소용없음 */
  | { name: "resume"; sessionId: string; error?: string; gone?: boolean }
  | { name: "setup"; scenarioId?: string }
  | { name: "chat"; session: SessionView; hint?: Moment }
  | { name: "result"; session: SessionView }
  | { name: "swap"; session: SessionView; report: FeedbackReport }
  | { name: "collection" }
  | { name: "account" }
  | { name: "admin" };

export function App() {
  const [screen, setScreen] = useState<Screen>(() => {
    const sessionId = keptTalk();
    return sessionId ? { name: "resume", sessionId } : { name: "intro" };
  });
  const toIntro = () => setScreen({ name: "intro" });
  const toSetup = () => setScreen({ name: "setup" });
  const toCollection = () => setScreen({ name: "collection" });
  const toAccount = () => setScreen({ name: "account" });
  const [theme, toggleTheme] = useTheme();
  const account = useAccount();
  useEffect(() => {
    if (screen.name !== "resume") logPage(screen.name);
  }, [screen.name]);

  // 대화 화면에 있는 동안만 이어 할 대화를 기억한다
  const talkId = screen.name === "chat" ? screen.session.sessionId : null;
  useEffect(() => {
    if (talkId) keepTalk(talkId);
    else if (screen.name !== "resume") forgetTalk();
  }, [talkId, screen.name]);

  async function resume(sessionId: string) {
    let next: Screen;
    try {
      next = { name: "chat", session: await api.session(sessionId) };
    } catch (e) {
      const gone = e instanceof ApiError && e.status === 404;
      const error = gone ? "하던 대화가 서버에서 지워져 이어 갈 수 없어요." : (e as Error).message;
      next = { name: "resume", sessionId, error, gone };
    }
    // 기다리는 동안 다른 화면으로 갔으면 끌어오지 않는다
    setScreen((now) => (now.name === "resume" ? next : now));
  }
  useEffect(() => {
    if (screen.name === "resume") void resume(screen.sessionId);
    // 화면이 켜질 때 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function nextStage(session: SessionView, goalIndex: number) {
    const view = await api.start({
      scenarioId: session.scenario.id,
      personality: session.personality.id,
      goalIndex,
      callName: session.callName,
    });
    setScreen({ name: "chat", session: view });
  }

  async function retry(session: SessionView, moment: Moment) {
    const view = await api.rewind(session.sessionId, moment.turn, session.attempt);
    setScreen({ name: "chat", session: view, hint: moment });
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>
          <button type="button" className="brand" onClick={toIntro}>
            초안
          </button>
        </h1>
        <div className="header-actions">
          <button
            type="button"
            className="icon-button plain"
            aria-label={theme === "dark" ? "밝은 화면으로 바꾸기" : "어두운 화면으로 바꾸기"}
            title={theme === "dark" ? "밝은 화면으로 바꾸기" : "어두운 화면으로 바꾸기"}
            onClick={toggleTheme}
          >
            {theme === "dark" ? <Sun className="ico" aria-hidden="true" /> : <Moon className="ico" aria-hidden="true" />}
          </button>
          {screen.name !== "collection" && screen.name !== "chat" && screen.name !== "swap" && (
            <button type="button" className="header-link" onClick={toCollection}>
              <BookOpen className="ico" aria-hidden="true" />{" "}
              <span className="label">도감</span>
            </button>
          )}
          {screen.name !== "chat" &&
            screen.name !== "swap" &&
            screen.name !== "account" &&
            (account.status === "signedOut" || account.status === "signedIn") && (
              <button
                type="button"
                className="header-link"
                onClick={toAccount}
                aria-label={account.status === "signedIn" ? "내 계정" : undefined}
                title={account.status === "signedIn" ? "내 계정" : undefined}
              >
                {account.status === "signedIn" ? <CircleUserRound className="ico" aria-hidden="true" /> : "로그인"}
              </button>
            )}
        </div>
      </header>
      <main className="app-main">
        {screen.name === "resume" &&
          (screen.error ? (
            <LoadFailed
              message={screen.error}
              action={screen.gone ? "처음부터 다시 시작하기" : undefined}
              onRetry={() => {
                if (screen.gone) return toSetup();
                setScreen({ name: "resume", sessionId: screen.sessionId });
                void resume(screen.sessionId);
              }}
            />
          ) : (
            <p className="loading" role="status">
              하던 대화를 불러오는 중이에요…
            </p>
          ))}
        {screen.name === "intro" && <Intro
            onStart={(scenarioId) => {
              setScreen({ name: "setup", scenarioId });
            }}
            member={account.status === "signedIn" && !account.guest}
          />}
        {screen.name === "setup" && (
          <Setup
            initialScenarioId={screen.scenarioId}
            member={account.status === "signedIn" && !account.guest}
            onStarted={(session) => {
              // 비회원 기록은 고지를 본 뒤 대화를 시작할 때 만든다.
              // 기다리지 않고 바로 넘어간다. 계정을 못 만들어도 연습은 할 수 있다
              void startGuest();
              setScreen({ name: "chat", session });
            }}
          />
        )}
        {screen.name === "chat" && (
          <Chat
            key={`${screen.session.sessionId}-${screen.session.attempt}`}
            initial={screen.session}
            hint={screen.hint}
            onRestart={toSetup}
            onFinished={() => setScreen({ name: "result", session: screen.session })}
          />
        )}
        {screen.name === "result" && (
          <Result
            key={`${screen.session.sessionId}-${screen.session.attempt}`}
            session={screen.session}
            onRestart={toSetup}
            onRetry={(m) => retry(screen.session, m)}
            onNextStage={(g) => nextStage(screen.session, g)}
            onOpenCollection={toCollection}
            onSwap={(report) => setScreen({ name: "swap", session: screen.session, report })}
          />
        )}
        {screen.name === "swap" && (
          <Swap
            session={screen.session}
            report={screen.report}
            onBack={() => setScreen({ name: "result", session: screen.session })}
            onRestart={toSetup}
          />
        )}
        {screen.name === "collection" && <Collection key={account.recordsVersion} onPractice={toSetup} />}
        {screen.name === "account" && <Account onDone={toIntro} onAdmin={() => setScreen({ name: "admin" })} />}
        {screen.name === "admin" && account.admin && <Admin />}
      </main>
    </div>
  );
}
