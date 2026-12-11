/** The control room: on the instructor's laptop, never on the projector.
 *  Open each part, run the polls, the quiz and the challenge, see who is
 *  stuck. Answers stay here, folded away until asked for. */

import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, ApiError } from "../api/client";
import type { ContentView, LiveView, RosterRow } from "../api/types";
import { usePoll, useTitle } from "../lib/hooks";
import { ArrowRight, Check, Download, Lock, Logo, Screen, Spinner, fmt, plural } from "../ui/bits";
import { useAdmin } from "./shared";

const LETTERS = "ABCDEF";

export default function Control() {
  const admin = useAdmin();
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const live = usePoll((signal) => api<LiveView>(`/api/admin/sessions/${id}/live`, { signal }), 2000, !!admin);
  const [content, setContent] = useState<ContentView | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  useTitle(live.data ? `Control room · ${live.data.session.title}` : "Control room");
  useEffect(() => { if (admin) api<ContentView>("/api/admin/content").then(setContent).catch(() => {}); }, [admin]);


  const act = async (path: string, body: unknown = {}, method = "POST") => {
    setBusy(true);
    setProblem(null);
    try {
      await api(`/api/admin/sessions/${id}${path}`, { method, body });
      live.refresh();
    } catch (error) {
      setProblem(error instanceof ApiError ? error.message : "That did not work. Try again.");
    } finally {
      setBusy(false);
    }
  };

  if (live.error?.status === 404) {
    return <div className="page-loading"><p>This session does not exist. <Link to="/admin">Back to sessions</Link></p></div>;
  }
  if (!admin || !live.data || !content) return <div className="page-loading" aria-busy="true"><Spinner size={22} /></div>;
  const data = live.data;
  const s = data.session;
  const part = s.part;
  const partInfo = content.parts.find((one) => one.n === part);
  const nextPart = part + 1;

  const openPart = (n: number) => {
    if (n < part && !window.confirm(`Go back to ${n === 0 ? "the lobby" : `Part ${n}`}? Students keep their work.`)) return;
    void act("/part", { part: n });
  };

  return (
    <div className="admin admin--control">
      <header className="admin-bar">
        <Link to="/admin" aria-label="All sessions"><Logo light className="admin-bar__logo" /></Link>
        <span className="admin-bar__rule" aria-hidden="true" />
        <span className="admin-bar__title">{s.title}</span>
        <span className="code-chip-dark">Code <b>{s.code}</b></span>
        <span className="admin-bar__count"><b>{data.counts.joined}</b> joined{data.counts.joined !== data.counts.online ? ` · ${data.counts.online} online` : ""}</span>
        <div className="admin-bar__end">
          {live.failures >= 2 && <span className="pill pill--warn">Reconnecting…</span>}
          <button type="button" className="btn btn--cyan-line btn--md"
                  onClick={() => window.open(`/admin/s/${id}/screen`, `hw-screen-${id}`, "popup,width=1280,height=760")}>
            <Screen /> Open projector view
          </button>
          {s.ended_at
            ? <button type="button" className="btn btn--on-dark btn--md" disabled={busy} onClick={() => void act("/reopen")}>Reopen</button>
            : <button type="button" className="btn btn--on-dark btn--md" disabled={busy}
                      onClick={() => { if (window.confirm("End the session? Students are signed out; their work and results are kept.")) void act("/end"); }}>End session</button>}
        </div>
      </header>

      {problem && <div className="admin-problem" role="alert">{problem}</div>}
      {s.ended_at && <div className="admin-banner">This session has ended. Students cannot join. Results are kept below.</div>}

      <main className="control">
        <nav className="rail" aria-label="Parts">
          <p className="eyebrow">The session</p>
          {[0, 1, 2, 3, 4, 5].map((n) => {
            const info = content.parts.find((one) => one.n === n);
            const label = n === 0 ? "Lobby and warm-up" : n === 5 ? "Wrap-up" : `Part ${n} · ${info?.title ?? ""}`;
            const state = n < part ? "past" : n === part ? "now" : "next";
            return (
              <button key={n} type="button" className={`rail__item rail__item--${state}`} disabled={busy || n === part} onClick={() => openPart(n)}
                      aria-current={n === part ? "step" : undefined}>
                {state === "now" && <span className="rail__open">Open{s.open_minutes === null ? "" : ` · ${s.open_minutes < 1 ? "just now" : `${s.open_minutes} min`}`}</span>}
                <span className="rail__label">{state === "past" && <span className="dot dot--done" aria-hidden="true" />}{label}</span>
                {state === "now" && info && info.steps.length > 0 && (
                  <span className="rail__sub">{info.steps.map((step) => `Step ${step.n}`).join(" · ")}{info.poll ? " · poll first" : ""}</span>
                )}
              </button>
            );
          })}
          {nextPart <= 5 && (
            <>
              <button type="button" className="btn btn--primary btn--xl rail__next" disabled={busy} onClick={() => openPart(nextPart)}>
                {nextPart === 5 ? "Go to the wrap-up" : `Open Part ${nextPart}`} <ArrowRight />
              </button>
              <p className="rail__help">{nextPart === 5 ? "Everyone sees their summary and download." : `Part ${nextPart} opens on every screen. Students who have finished move to it.`}</p>
            </>
          )}
          <div className="rail__settings">
            <label className="toggle">
              <input type="checkbox" checked={s.joining_open} onChange={(event) => void act("", { joining_open: event.target.checked }, "PATCH")} />
              <span>Students can join</span>
            </label>
            <label className="toggle">
              <input type="checkbox" checked={s.names_on_board} onChange={(event) => void act("", { names_on_board: event.target.checked }, "PATCH")} />
              <span>Names on the leaderboard</span>
            </label>
            <a className="btn btn--ghost btn--sm" href={`/api/admin/sessions/${id}/results.csv`}><Download size={14} /> Results (CSV)</a>
            <button type="button" className="btn btn--quiet btn--sm"
                    onClick={() => { if (window.confirm("Make a new code? The old one stops working for new joins. Students already in stay in.")) void act("/new-code"); }}>New code</button>
          </div>
        </nav>

        <section className="control__centre">
          <Progress data={data} part={part} guide={content.guide[String(part)]} />
          {part === 0 && (
            <>
              <PollCard pollId="p0" data={data} content={content} busy={busy} act={act} />
              <QuizCard run="before" data={data} content={content} busy={busy} act={act} />
            </>
          )}
          {part >= 1 && part <= 3 && partInfo?.poll && <PollCard pollId={partInfo.poll} data={data} content={content} busy={busy} act={act} />}
          {part === 3 && <ClearanceCard data={data} content={content} />}
          {part === 4 && <ChallengeCard data={data} busy={busy} act={act} />}
          {part === 5 && (
            <>
              <QuizCard run="after" data={data} content={content} busy={busy} act={act} />
              <ChallengeCard data={data} busy={busy} act={act} />
            </>
          )}
          <ClassGrid data={data} part={part} onRemove={(row) => {
            if (window.confirm(`Remove ${row.name} from the session? Their work is deleted.`)) void act(`/participants/${row.id}`, undefined, "DELETE");
          }} />
        </section>

        <aside className="control__side">
          <HelpCard data={data} onHelped={(pid) => void act(`/help/${pid}/done`)} />
          <Notes part={part} content={content} />
        </aside>
      </main>
      <footer className="control__foot">
        <button type="button" className="link-button" onClick={() => navigate("/admin")}>All sessions</button>
        <span className="muted small">Share only the projector window with the room. This page shows answers.</span>
      </footer>
    </div>
  );
}

function Progress({ data, part, guide }: { data: LiveView; part: number; guide?: string }) {
  const { joined, done, working, stuck } = data.counts;
  const what = part === 0 ? "answered the warm-up" : part === 4 ? "sent a plan" : "done with this part";
  const built = data.counts.built;
  const headline = !joined ? "Waiting for students to join" : part === 5 ? `${built} of ${joined} built the whole tool` : `${done} of ${joined} ${what}`;
  return (
    <div className="card">
      <div className="progress__head">
        <h1 className="display display--small">{headline}</h1>
        {joined > 0 && part !== 5 && (
          <span className="progress__counts"><b className="good">{done}</b> done · <b>{working}</b> working · <b className="warn">{stuck}</b> stuck</span>
        )}
      </div>
      {guide && <p className="progress__guide"><b>Now:</b> {guide}</p>}
      {joined > 0 && (
        <div className="stack-bar" aria-hidden="true">
          <span className="stack-bar__done" style={{ width: `${data.shares.done}%` }} />
          <span className="stack-bar__working" style={{ width: `${data.shares.working}%` }} />
          <span className="stack-bar__stuck" style={{ width: `${data.shares.stuck}%` }} />
        </div>
      )}
    </div>
  );
}

type Act = (path: string, body?: unknown, method?: string) => Promise<void>;

function PollCard({ pollId, data, content, busy, act }: { pollId: string; data: LiveView; content: ContentView; busy: boolean; act: Act }) {
  const poll = content.polls[pollId];
  const active = data.session.poll === pollId;
  const counts = active && data.poll ? data.poll.counts : null;
  const total = data.poll?.answered ?? 0;
  const revealed = active && data.session.poll_revealed;
  return (
    <div className={`card ${active ? "card--active" : ""}`}>
      <div className="activity__head">
        <div>
          <p className="eyebrow eyebrow--cyan">Poll · {poll.kind.toLowerCase()}</p>
          <h2 className="activity__q">{poll.question}</h2>
        </div>
        <div className="activity__actions">
          {active && <span className="muted">{total} of {data.counts.joined} answered</span>}
          {!active && <button type="button" className="btn btn--primary btn--md" disabled={busy} onClick={() => void act("/poll", { poll: pollId })}>Ask the class</button>}
          {active && !revealed && <button type="button" className="btn btn--cyan btn--md" disabled={busy} onClick={() => void act("/poll/reveal", { revealed: true })}>Show the result</button>}
          {active && <button type="button" className="btn btn--ghost btn--md" disabled={busy} onClick={() => void act("/poll", { poll: null })}>Close</button>}
        </div>
      </div>
      {active && counts && (
        <div className="mini-bars">
          {poll.options.map((option, index) => (
            <div key={index} className={`mini-bar ${index === poll.correct ? "mini-bar--right" : ""}`}>
              <span>{LETTERS[index]} · {option}</span>
              <span className="mini-bar__track"><span style={{ width: `${data.poll?.shares[index] ?? 0}%` }} /></span>
              <b>{counts[index]}</b>
            </div>
          ))}
        </div>
      )}
      <p className="activity__note">
        {active
          ? (revealed ? "Everyone sees the result now." : `Only you see these counts until you show the result. Right answer: ${poll.options[poll.correct]}.`)
          : "Ask before students start the part, so they predict first."}
      </p>
    </div>
  );
}

function QuizCard({ run, data, content, busy, act }: { run: "before" | "after"; data: LiveView; content: ContentView; busy: boolean; act: Act }) {
  const active = data.session.quiz === run;
  const revealed = active && data.session.quiz_revealed;
  const results = data.quizzes[run];
  const before = data.quizzes.before;
  return (
    <div className={`card ${active ? "card--active" : ""}`}>
      <div className="activity__head">
        <div>
          <p className="eyebrow eyebrow--cyan">Quiz · {content.quiz.length} questions</p>
          <h2 className="activity__q">{run === "before" ? "The quiz, before they start" : "The same quiz, at the end"}</h2>
        </div>
        <div className="activity__actions">
          {(active || results.answered > 0) && <span className="muted">{results.answered} of {data.counts.joined} answered</span>}
          {!active && <button type="button" className="btn btn--primary btn--md" disabled={busy} onClick={() => void act("/quiz", { run })}>{results.answered ? "Open it again" : "Start the quiz"}</button>}
          {active && !revealed && <button type="button" className="btn btn--cyan btn--md" disabled={busy} onClick={() => void act("/quiz/reveal", { revealed: true })}>Show the answers</button>}
          {active && <button type="button" className="btn btn--ghost btn--md" disabled={busy} onClick={() => void act("/quiz", { run: null })}>Close</button>}
        </div>
      </div>
      {results.answered > 0 && (
        <div className="quiz-results">
          {content.quiz.map((question, index) => (
            <div key={index} className="mini-bar mini-bar--right">
              <span>{index + 1} · {question.question}</span>
              <span className="mini-bar__track"><span style={{ width: `${results.per_question[index] ?? 0}%` }} /></span>
              <b>{results.per_question[index] ?? 0}%</b>
            </div>
          ))}
          <p className="activity__note">Class average <b>{results.percent ?? 0}%</b>{run === "after" && before.percent !== null ? ` · before: ${before.percent}%` : ""}</p>
        </div>
      )}
      {!results.answered && <p className="activity__note">{run === "before" ? "Five quick questions. The same ones come back at the end, so the class sees what it learned." : "Same five questions as at the start."}</p>}
    </div>
  );
}

function ChallengeCard({ data, busy, act }: { data: LiveView; busy: boolean; act: Act }) {
  const { challenge_open: open, challenge_revealed: revealed } = data.session;
  return (
    <div className={`card ${open ? "card--active" : ""}`}>
      <div className="activity__head">
        <div>
          <p className="eyebrow eyebrow--cyan">Challenge</p>
          <h2 className="activity__q">Keep Meera, who smokes, between 5 and 15 mg/L on days 2 and 3</h2>
        </div>
        <div className="activity__actions">
          <span className="muted">{plural(data.challenge.entries, "plan")} sent</span>
          {!open && <button type="button" className="btn btn--primary btn--md" disabled={busy} onClick={() => void act("/challenge", { open: true })}>Open the challenge</button>}
          {open && <button type="button" className="btn btn--ghost btn--md" disabled={busy} onClick={() => void act("/challenge", { open: false })}>Stop new plans</button>}
          {!revealed
            ? <button type="button" className="btn btn--cyan btn--md" disabled={busy || !data.challenge.entries} onClick={() => void act("/challenge", { revealed: true })}>Show the leaderboard</button>
            : <button type="button" className="btn btn--ghost btn--md" disabled={busy} onClick={() => void act("/challenge", { revealed: false })}>Hide the leaderboard</button>}
        </div>
      </div>
      {data.challenge.board.length > 0 && (
        <ol className="mini-board">
          {data.challenge.board.slice(0, 5).map((row) => (
            <li key={row.id}><span>{row.rank}</span><b>{row.name}</b><span className="muted">{row.kind === "slow" ? "Slow" : "Quick"} {row.dose} mg / {row.every} h</span><b>{fmt(row.percent)}%</b></li>
          ))}
        </ol>
      )}
      <p className="activity__note">{revealed ? "Students and the projector see the leaderboard." : "Only you see this list until you show the leaderboard."}</p>
    </div>
  );
}

function ClearanceCard({ data, content }: { data: LiveView; content: ContentView }) {
  const { count, low, high } = data.clearances;
  if (!count) return null;
  return (
    <div className="card">
      <p className="eyebrow eyebrow--cyan">Class result</p>
      <h2 className="activity__q">{plural(count, "student")} measured a clearance: from {fmt(low)} to {fmt(high)} L/h</h2>
      <p className="activity__note">The projector shows every result next to the published average of {content.adult.CL} L/h.</p>
    </div>
  );
}

function ClassGrid({ data, part, onRemove }: { data: LiveView; part: number; onRemove: (row: RosterRow) => void }) {
  const [manage, setManage] = useState(false);
  const state = (row: RosterRow) => row.state;
  return (
    <div className="card">
      <div className="grid-head">
        <h2 className="card__title">The class</h2>
        <span className="legend">
          <span><i className="dot dot--done" />done</span><span><i className="dot dot--working" />working</span>
          <span><i className="dot dot--stuck" />stuck</span><span><i className="dot dot--off" />offline</span>
        </span>
        {data.roster.length > 0 && <button type="button" className="link-button" onClick={() => setManage(!manage)}>{manage ? "Done" : "Manage"}</button>}
      </div>
      {!data.roster.length && <p className="muted">Nobody yet. Put the projector view up: it shows the code and a QR code.</p>}
      <ul className="class-grid">
        {data.roster.map((row) => (
          <li key={row.id} className={`class-grid__item ${row.online ? "" : "class-grid__item--off"}`}
              title={`${row.name} · ${row.on_step > 7 ? "all 7 steps done" : `on step ${row.on_step}, ${row.done.length} of 7 done`} · volunteer ${row.volunteer}${row.online ? "" : " · offline"}`}>
            <i className={`dot dot--${state(row)} ${row.online ? "" : "dot--hollow"}`} aria-hidden="true" />
            <span className="class-grid__name">{row.name}</span>
            <span className="sr-only">{state(row)}</span>
            {part >= 1 && part <= 3 && <span className="class-grid__step">{row.done.length}/7</span>}
            {manage && <button type="button" className="icon-button" aria-label={`Remove ${row.name}`} onClick={() => onRemove(row)}>×</button>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function HelpCard({ data, onHelped }: { data: LiveView; onHelped: (id: number) => void }) {
  return (
    <div className="card">
      <div className="grid-head">
        <h2 className="card__title">Help</h2>
        <span className={`count-badge ${data.help.length ? "count-badge--warn" : ""}`}>{data.help.length}</span>
      </div>
      {!data.help.length && <p className="muted">When a student presses I'm stuck, they appear here, oldest first.</p>}
      <ul className="help-list">
        {data.help.map((row) => (
          <li key={row.id} className="help-item">
            <div><b>{row.name}</b><span>{row.step > 7 ? "On the tool" : `Step ${row.step}`} · {row.waiting < 1 ? "just now" : `waiting ${row.waiting} min`}</span></div>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => onHelped(row.id)}>Helped</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Notes({ part, content }: { part: number; content: ContentView }) {
  const [shown, setShown] = useState(false);
  const info = content.parts.find((one) => one.n === part);
  return (
    <div className="notes">
      <div className="notes__head">
        <Lock size={15} />
        <h2>Your notes · only you</h2>
        <button type="button" className="link-button link-button--on-dark" onClick={() => setShown(!shown)}>{shown ? "Hide" : "Show"}</button>
      </div>
      {!shown && <p className="notes__closed">Answers for this part. Folded away so they never end up on a shared screen.</p>}
      {shown && (
        <div className="notes__body">
          {part === 0 && <p><b>Say:</b> "Today you build a real PK tool, one line of Python at a time. No experience needed."</p>}
          {part === 5 && <p><b>Say:</b> "Download your notebook: it runs in Google Colab with your own functions in it."</p>}
          {info && <p><b>Say:</b> "{info.say}"</p>}
          {info && (
            <dl>
              {info.answers.map(([label, value]) => (<div key={label}><dt>{label}</dt><dd>{value}</dd></div>))}
            </dl>
          )}
          {part === 0 && <p className="notes__small"><Check size={11} /> Warm-up: the stomach and gut. Quiz answers appear with the results.</p>}
        </div>
      )}
    </div>
  );
}
