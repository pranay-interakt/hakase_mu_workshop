/** A student's session: asks the API what is happening every two seconds,
 *  loads their course and work, and shows the screen the instructor has
 *  opened. Which steps are done and open comes from the API. */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, ApiError, download, readDraft, readPass, saveDraft, savePass } from "../api/client";
import type { Course, MeView, PlanResult, Status, Work } from "../api/types";
import { usePoll, useTitle } from "../lib/hooks";
import { ArrowLeft, ArrowRight, Check, Download, Hand, Logo, Ring, Spinner, Stars, fmt } from "../ui/bits";
import { PollOverlay, QuizOverlay } from "./Overlays";
import { StepScreen } from "./StepScreen";
import { Sources, ToolScreen } from "./ToolScreen";

const TOOL = 8;

export function Session() {
  const navigate = useNavigate();
  const pass = useMemo(() => readPass(), []);
  useEffect(() => { if (!pass) navigate("/", { replace: true }); }, [pass, navigate]);
  const token = pass?.token ?? "";
  const live = usePoll((signal) => api<MeView>("/api/me", { student: token, signal }), 2000, !!pass);

  if (!pass) return null;
  if (live.error?.status === 401) return <Ended onAgain={() => { savePass(null); navigate(`/j/${pass.code}`, { replace: true }); }} />;
  if (!live.data) {
    return <div className="page-loading" aria-busy="true">{live.error ? <p className="muted">{live.error.message}</p> : <Spinner size={22} />}</div>;
  }
  return <Workspace me={live.data} token={token} offline={live.failures >= 2} refresh={live.refresh} setMe={live.setData} />;
}

function Ended({ onAgain }: { onAgain: () => void }) {
  return (
    <div className="join">
      <Ring className="join__ring" />
      <div className="join__inner join__inner--center">
        <Logo className="join__logo" />
        <h1 className="display">You are signed out here</h1>
        <p className="lede">You joined from another device, or your instructor ended the session. To carry on here, join again with the same name: your work comes with you.</p>
        <button type="button" className="btn btn--primary btn--lg" onClick={onAgain}>Join again</button>
      </div>
    </div>
  );
}

function Workspace({ me, token, offline, refresh, setMe }: {
  me: MeView; token: string; offline: boolean; refresh: () => void; setMe: (me: MeView) => void;
}) {
  const [course, setCourse] = useState<Course | null>(null);
  const [work, setWork] = useState<Work | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const part = me.session.part;

  const loadWork = useCallback(async () => {
    const loaded = await api<{ work: Work; status: Status }>("/api/me/work", { student: token });
    // A move made while the API was out of reach is kept on the device: it wins.
    const local = Number(readDraft(`${token.slice(0, 12)}:screen`));
    if (local && local !== loaded.work.screen) {
      loaded.work.screen = local;
      void api("/api/me/screen", { method: "PUT", body: { screen: local }, student: token })
        .then(() => saveDraft(`${token.slice(0, 12)}:screen`, null))
        .catch(() => {});
    }
    setWork(loaded.work);
    setStatus(loaded.status);
  }, [token]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [loadedCourse] = await Promise.all([api<Course>("/api/me/course", { student: token }), loadWork()]);
        if (!cancelled) { setCourse(loadedCourse); setProblem(null); }
      } catch (error) {
        if (!cancelled) setProblem(error instanceof ApiError ? error.message : "Your work could not be loaded.");
        if (!cancelled) window.setTimeout(() => void load(), 3000);
      }
    };
    void load();
    return () => { cancelled = true; };
  }, [token, loadWork]);

  // A new part: which steps are open has changed.
  useEffect(() => { if (course) void loadWork().catch(() => {}); }, [part, course, loadWork]);

  if (!course || !work || !status) {
    return <div className="page-loading" aria-busy="true">{problem ? <p className="muted">{problem}</p> : <Spinner size={22} />}</div>;
  }
  return <Room me={me} token={token} course={course} work={work} status={status} offline={offline}
               setWork={(change) => setWork((now) => (now ? change(now) : now))} setStatus={setStatus} refresh={refresh} setMe={setMe} />;
}

function Room({ me, token, course, work, status, offline, setWork, setStatus, refresh, setMe }: {
  me: MeView; token: string; course: Course; work: Work; status: Status; offline: boolean;
  setWork: (change: (work: Work) => Work) => void; setStatus: (status: Status) => void;
  refresh: () => void; setMe: (me: MeView) => void;
}) {
  const part = me.session.part;
  const last = course.steps.length;
  const [stuckBusy, setStuckBusy] = useState(false);
  const [wrapTool, setWrapTool] = useState(false);
  const reachable = (screen: number) => status.reachable.includes(screen);
  useTitle(part === 0 ? "Lobby" : part >= 5 ? "Wrap-up" : null);

  // The screen saved, or the furthest one open before it.
  const open = status.reachable.filter((n) => n <= work.screen);
  const screen = open.length ? Math.max(...open) : 1;
  const go = (next: number) => {
    setWork((now) => ({ ...now, screen: next }));
    // Kept on the device only until the API has it.
    saveDraft(`${token.slice(0, 12)}:screen`, String(next));
    window.scrollTo({ top: 0 });
    void api("/api/me/screen", { method: "PUT", body: { screen: next }, student: token })
      .then(() => saveDraft(`${token.slice(0, 12)}:screen`, null))
      .catch(() => {});
  };

  // A new part opens: whoever has finished everything before it moves on,
  // once the API has worked out what the new part opens.
  const advance = useRef<number | null>(null);
  const lastPart = useRef(part);
  useEffect(() => {
    if (part > lastPart.current && part <= 4) advance.current = part;
    lastPart.current = part;
  }, [part]);
  useEffect(() => {
    const target = advance.current;
    if (target === null || status.part !== target) return;
    advance.current = null;
    const first = target === 4 ? TOOL : course.parts.find((one) => one.n === target)?.steps[0];
    if (first && reachable(first) && screen < first) go(first);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const setStuck = async (stuck: boolean) => {
    setStuckBusy(true);
    try {
      await api("/api/me/stuck", { body: { stuck }, student: token });
      setMe({ ...me, me: { ...me.me, stuck } });
    } catch { /* the button stays as it was */ } finally { setStuckBusy(false); }
  };

  const step = course.steps.find((one) => one.n === screen);
  useTitle(part >= 1 && part <= 4 ? (screen === TOOL ? "Your PK tool" : step ? `Step ${step.n} · ${step.title}` : null) : null);
  const stepDone = step ? status.done.includes(step.n) : false;
  const next = screen + 1;
  const nextStep = course.steps.find((one) => one.n === next);
  const nextLocked = !!step && stepDone && !reachable(next) && (nextStep ? nextStep.part > part : part < 4);
  const onSent = (result: PlanResult) => setMe({ ...me, challenge: { ...me.challenge, mine: result } });
  const showWrap = part >= 5 && !wrapTool;

  let body;
  if (part === 0) body = <Lobby me={me} course={course} />;
  else if (showWrap) body = <WrapUp me={me} course={course} status={status} token={token} onTool={() => setWrapTool(true)} />;
  else if (screen === TOOL && reachable(TOOL)) body = <ToolScreen course={course} work={work} me={me} token={token} onSent={onSent} />;
  else if (step) {
    body = <StepScreen key={step.n} step={step} course={course} work={work} status={status} token={token} nextLocked={nextLocked}
                       onStatus={setStatus} onCode={(fn, code) => setWork((now) => ({ ...now, code: { ...now.code, [fn]: code } }))} />;
  }

  return (
    <div className="app">
      <header className="bar">
        <Logo className="bar__logo" />
        <span className="bar__rule" aria-hidden="true" />
        <span className="bar__title">{course.title}</span>
        {part >= 1 && !showWrap && (
          <nav className="bar__progress" aria-label="Steps">
            <span className="bar__label">{screen === TOOL ? "Your tool" : `Step ${screen} of ${last}`}</span>
            <span className="segments">
              {course.steps.map((one) => (
                <button key={one.n} type="button" className={`segment ${status.done.includes(one.n) ? "segment--done" : ""} ${one.n === screen ? "segment--now" : ""}`}
                        disabled={!reachable(one.n)} onClick={() => go(one.n)}
                        aria-label={`Step ${one.n}: ${one.title}${status.done.includes(one.n) ? ", done" : ""}`} aria-current={one.n === screen ? "step" : undefined} />
              ))}
              <button type="button" className={`segment segment--tool ${screen === TOOL ? "segment--now" : ""}`}
                      disabled={!reachable(TOOL)} onClick={() => go(TOOL)} aria-label="Your PK tool" />
            </span>
          </nav>
        )}
        <div className="bar__end">
          {offline && <span className="pill pill--warn" role="status">Reconnecting…</span>}
          {part >= 1 && part <= 4 && (
            <button type="button" className={`btn btn--sm ${me.me.stuck ? "btn--warn" : "btn--ghost"}`} disabled={stuckBusy}
                    onClick={() => void setStuck(!me.me.stuck)} aria-pressed={me.me.stuck}>
              <Hand /> {me.me.stuck ? "Help is coming · cancel" : "I'm stuck"}
            </button>
          )}
          <span className="bar__name">{me.me.name}</span>
        </div>
      </header>

      <main className="main">{body}</main>

      {part >= 1 && !showWrap && screen <= last && step && (
        <footer className="foot">
          <button type="button" className="btn btn--ghost btn--lg" disabled={screen <= 1} onClick={() => go(screen - 1)}><ArrowLeft /> Back</button>
          <div className="foot__end">
            {stepDone
              ? <span className="foot__note foot__note--good"><Check size={12} /> {step.fn}() is part of your tool</span>
              : <span className="foot__note">Pass the tests and answer the question to go on</span>}
            <button type="button" className="btn btn--primary btn--lg" disabled={!reachable(next)} onClick={() => go(next)}>
              {nextLocked
                ? (nextStep ? `Part ${nextStep.part} opens soon` : "Your tool opens soon")
                : nextStep ? <>Next: {nextStep.title.toLowerCase()} <ArrowRight /></> : <>Next: your PK tool <ArrowRight /></>}
            </button>
          </div>
        </footer>
      )}
      {screen === TOOL && part >= 4 && !showWrap && (
        <footer className="foot">
          <button type="button" className="btn btn--ghost btn--lg" onClick={() => go(last)}><ArrowLeft /> Back to step {last}</button>
          {part >= 5 && <button type="button" className="btn btn--primary btn--lg" onClick={() => setWrapTool(false)}>The wrap-up <ArrowRight /></button>}
        </footer>
      )}

      {me.quiz && <QuizOverlay quiz={me.quiz} token={token} onChanged={refresh} />}
      {!me.quiz && me.poll && <PollOverlay poll={me.poll} token={token} onChanged={refresh} />}
    </div>
  );
}

function Lobby({ me, course }: { me: MeView; course: Course }) {
  const first = me.me.name.split(" ")[0];
  return (
    <div className="lobby">
      <Ring className="lobby__ring" />
      <div className="lobby__inner">
        <p className="kicker">{me.session.title}</p>
        <h1 className="display">You are in, {first}.</h1>
        <p className="lede">Your instructor will start in a moment. Here is what you will build today.</p>
        <ol className="plan">
          {course.parts.map((one) => (
            <li key={one.n} className="plan__part">
              <span className="plan__n">Part {one.n}</span>
              <span className="plan__title">{one.title}</span>
              <span className="plan__fns">
                {one.steps.length
                  ? one.steps.map((n) => <code key={n}>{course.steps.find((s) => s.n === n)?.fn}()</code>)
                  : <span>a tool that runs on all seven, and a challenge</span>}
              </span>
            </li>
          ))}
        </ol>
        <div className="volunteer-card">
          <span className="volunteer-card__n">{course.volunteer.id}</span>
          <div>
            <p className="volunteer-card__title">Your volunteer</p>
            <p>In Part 3 you will analyse the real blood samples of volunteer {course.volunteer.id} from a published study of theophylline, an asthma medicine.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function WrapUp({ me, course, status, token, onTool }: { me: MeView; course: Course; status: Status; token: string; onTool: () => void }) {
  const [problem, setProblem] = useState<string | null>(null);
  const mine = me.challenge.mine;
  const count = status.done.length;
  return (
    <div className="wrap">
      <Ring className="lobby__ring" />
      <div className="wrap__inner">
        <p className="kicker">{me.session.title}</p>
        <h1 className="display">You built a PK tool, {me.me.name.split(" ")[0]}.</h1>
        <p className="lede">Seven functions, written by you, now simulate doses and analyse real blood samples.</p>
        <div className="wrap__grid">
          <div className="stat"><span className="stat__n">{count}<small> of {course.steps.length}</small></span><span className="stat__label">functions working</span></div>
          <div className="stat"><span className="stat__n">{status.clearance ? fmt(status.clearance) : "–"}<small> L/h</small></span><span className="stat__label">volunteer {course.volunteer.id}'s clearance, measured by you</span></div>
          <div className="stat">
            <span className="stat__n">{mine ? mine.percent : "–"}<small>{mine ? "%" : ""}</small></span>
            <span className="stat__label">{mine ? <>Meera in range · <Stars count={mine.stars} size={14} /></> : "no challenge plan sent"}</span>
            {me.challenge.revealed && me.challenge.rank ? <span className="stat__extra">number {me.challenge.rank} of {me.challenge.entries}</span> : null}
          </div>
        </div>
        <div className="wrap__actions">
          <button type="button" className="btn btn--primary btn--xl"
                  onClick={() => void download("/api/me/notebook", "my_pk_tool.ipynb", { student: token }).catch((error) => setProblem(error.message))}>
            <Download /> Download my tool as a notebook
          </button>
          {count === course.steps.length && <button type="button" className="btn btn--ghost btn--xl" onClick={onTool}>Open my tool</button>}
        </div>
        {problem && <p className="form-error" role="alert">{problem}</p>}
        <p className="muted">The notebook runs in Google Colab: File, then Upload notebook, then Run all.</p>
        <Sources course={course} />
      </div>
    </div>
  );
}
