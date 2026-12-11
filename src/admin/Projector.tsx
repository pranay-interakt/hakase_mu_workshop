/** The projector view: the only window to share with the room. It shows
 *  what the class needs to see now, large, and never an answer before the
 *  instructor reveals it. Everything is sized from the window, so it fits
 *  any projector. */

import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api } from "../api/client";
import type { ContentView, LiveView } from "../api/types";
import { apiUrl } from "../api/client";
import { usePoll } from "../lib/hooks";
import { Check, Logo, Ring, Spinner, fmt } from "../ui/bits";
import { joinHost, joinUrl, useAdmin } from "./shared";

const LETTERS = "ABCDEF";

export default function Projector() {
  const admin = useAdmin();
  const { id = "" } = useParams();
  const live = usePoll((signal) => api<LiveView>(`/api/admin/sessions/${id}/live`, { signal }), 2000, !!admin);
  const [content, setContent] = useState<ContentView | null>(null);
  useEffect(() => { if (admin) api<ContentView>("/api/admin/content").then(setContent).catch(() => {}); }, [admin]);
  useEffect(() => { document.title = "Projector · Hakase Workshop"; }, []);  // the window to share

  if (!admin || !live.data || !content) return <div className="proj proj--loading"><Spinner size={28} /></div>;
  const data = live.data;
  const s = data.session;

  let stage;
  if (s.poll && content.polls[s.poll]) stage = <PollStage data={data} content={content} />;
  else if (s.quiz) stage = <QuizStage data={data} content={content} />;
  else if (s.part === 0) stage = <JoinStage data={data} />;
  else if (s.part <= 3) stage = <PartStage data={data} content={content} />;
  else if (s.part === 4) stage = s.challenge_revealed ? <BoardStage data={data} content={content} /> : <ChallengeStage data={data} content={content} />;
  else stage = <WrapStage data={data} />;

  return (
    <div className="proj">
      <Ring className="proj__ring" stroke="#33c5f4" width={9} />
      <div className="proj__top">
        <Logo light className="proj__logo" />
        {!s.ended_at && <span className="proj__join">Join at <b>{joinHost()}</b> · code <b className="proj__code">{s.code}</b></span>}
      </div>
      <div className="proj__stage">{stage}</div>
      {live.failures >= 2 && <span className="proj__offline">Reconnecting…</span>}
      <button type="button" className="proj__full" onClick={() => {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen?.();
      }}>Full screen</button>
    </div>
  );
}

/** The QR code, drawn by the API, for the join link on this site's address. */
function useQr(sessionId: number, code: string): string | null {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let url: string | null = null;
    let cancelled = false;
    fetch(apiUrl(`/api/admin/sessions/${sessionId}/qr.svg?base=${encodeURIComponent(window.location.origin)}`), { credentials: "include" })
      .then((response) => (response.ok ? response.blob() : null))
      .then((blob) => { if (blob && !cancelled) { url = URL.createObjectURL(blob); setSrc(url); } })
      .catch(() => {});
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [sessionId, code]);
  return src;
}

function JoinStage({ data }: { data: LiveView }) {
  const qr = useQr(data.session.id, data.session.code);
  // Newest first, so whoever just joined sees their name appear.
  const names = data.roster.map((row) => row.name.split(" ")[0]).reverse();
  const shown = names.slice(0, 30);
  return (
    <div className="proj-join">
      <div className="proj-join__text">
        <p className="proj__kicker">{data.session.title}</p>
        <h1 className="proj__title">Build your own PK tool</h1>
        <ol className="proj-join__how">
          <li>Open <b>{joinHost()}</b> on your laptop</li>
          <li>Type the code <b className="proj__code">{data.session.code}</b></li>
          <li>Add your name</li>
        </ol>
        <p className="proj-join__count"><b>{data.counts.joined}</b> {data.counts.joined === 1 ? "person has" : "people have"} joined</p>
        <ul className="proj-join__names" aria-label="Joined">
          {shown.map((name, index) => <li key={`${names.length - index}-${name}`} className="pop">{name}</li>)}
        </ul>
      </div>
      <div className="proj-join__qr">
        {qr ? <img src={qr} alt={`QR code for ${joinUrl(data.session.code)}`} /> : <div className="proj-join__qr-wait" />}
        <span>Or scan with your phone camera</span>
      </div>
    </div>
  );
}

function PollStage({ data, content }: { data: LiveView; content: ContentView }) {
  const poll = content.polls[data.session.poll!];
  const revealed = data.session.poll_revealed;
  const counts = data.poll?.counts ?? poll.options.map(() => 0);
  const shares = data.poll?.shares ?? poll.options.map(() => 0);
  const most = Math.max(1, ...shares);
  return (
    <div className="proj-poll">
      <p className="proj__kicker">{poll.kind}{poll.part ? ` · Part ${poll.part}` : ""}</p>
      <h1 className="proj__title proj__title--q">{poll.question}</h1>
      <div className="proj-poll__rows">
        {poll.options.map((option, index) => {
          const right = revealed && index === poll.correct;
          return (
            <div key={index} className={`proj-poll__row ${right ? "proj-poll__row--right" : ""}`}>
              <span className="proj-poll__option"><span className="proj-poll__letter">{LETTERS[index]}</span>{option}
                {right && <Check size={26} />}</span>
              {revealed ? (
                <>
                  <span className="proj-poll__track"><span className="proj-poll__fill" style={{ width: `${(shares[index] / most) * 100}%` }} /></span>
                  <span className="proj-poll__n">{counts[index]} <small>{shares[index]}%</small></span>
                </>
              ) : <span className="proj-poll__track proj-poll__track--hidden" />}
            </div>
          );
        })}
      </div>
      <div className="proj__bottom">
        <span>{revealed ? poll.explain : "Answer on your laptop. The result comes up here in a moment."}</span>
        <span><b>{data.poll?.answered ?? 0}</b> of {data.counts.joined} answered</span>
      </div>
    </div>
  );
}

function QuizStage({ data, content }: { data: LiveView; content: ContentView }) {
  const run = data.session.quiz!;
  const results = data.quizzes[run];
  const revealed = data.session.quiz_revealed;
  const before = data.quizzes.before;
  return (
    <div className="proj-quiz">
      <p className="proj__kicker">Quiz · {content.quiz.length} questions</p>
      <h1 className="proj__title">{run === "before" ? "Quick quiz, before we start" : "The same quiz, now you have built it"}</h1>
      {!revealed && (
        <div className="proj-quiz__wait">
          <span className="proj-quiz__big">{results.answered}</span>
          <span>of {data.counts.joined} answered</span>
        </div>
      )}
      {revealed && (
        <>
          <div className="proj-quiz__rows">
            {content.quiz.map((question, index) => (
              <div key={index} className="proj-quiz__row">
                <span className="proj-quiz__q"><b>{index + 1}</b> {question.question}<em>{question.options[question.correct]}</em></span>
                <span className="proj-poll__track"><span className="proj-poll__fill" style={{ width: `${results.per_question[index] ?? 0}%` }} /></span>
                <span className="proj-poll__n">{results.per_question[index] ?? 0}%</span>
              </div>
            ))}
          </div>
          <div className="proj__bottom">
            <span>Class average <b>{results.percent ?? 0}%</b>{run === "after" && before.percent !== null ? <> · at the start: <b>{before.percent}%</b></> : null}</span>
            <span><b>{results.answered}</b> answered</span>
          </div>
        </>
      )}
    </div>
  );
}

function PartStage({ data, content }: { data: LiveView; content: ContentView }) {
  const part = content.parts.find((one) => one.n === data.session.part)!;
  const { joined, done } = data.counts;
  const showChart = part.n === 3 && data.clearances.count >= 3;
  return (
    <div className="proj-part">
      <p className="proj__kicker">Part {part.n}</p>
      <h1 className="proj__title">{part.title}</h1>
      {!showChart && (
        <ol className="proj-part__steps">
          {part.steps.map((step) => <li key={step.n}><span>Step {step.n}</span><b>{step.title}</b><code>{step.fn}()</code></li>)}
        </ol>
      )}
      {showChart && <ClearanceChart data={data} content={content} />}
      <div className="proj-part__progress">
        <div className="proj-part__bar"><span style={{ width: `${data.shares.done}%` }} /></div>
        <span><b>{done}</b> of {joined} done</span>
      </div>
    </div>
  );
}

function ClearanceChart({ data, content }: { data: LiveView; content: ContentView }) {
  const { rows, axis, low, high } = data.clearances;
  const x = (value: number) => `${(Math.min(value, axis) / axis) * 100}%`;
  return (
    <div className="proj-cl">
      <p className="proj-cl__lede">Clearance measured by the class, one row per volunteer</p>
      <div className="proj-cl__plot">
        <div className="proj-cl__layer" aria-hidden="true">
          <span className="proj-cl__avg" style={{ left: x(content.adult.CL) }}><span>published average {content.adult.CL} L/h</span></span>
        </div>
        {rows.map((row) => (
          <div key={row.volunteer} className="proj-cl__row">
            <span className="proj-cl__label">Volunteer {row.volunteer}</span>
            <span className="proj-cl__line">
              {row.values.map((value, index) => <i key={index} className="proj-cl__dot pop" style={{ left: x(value) }} title={fmt(value)} />)}
            </span>
            <span className="proj-cl__value">{fmt(row.mid)}{row.students > 1 && <small> · {row.students} students</small>}</span>
          </div>
        ))}
        <div className="proj-cl__axis">
          {Array.from({ length: axis + 1 }, (_, n) => <span key={n} style={{ left: `${(n / axis) * 100}%` }}>{n}</span>)}
          <em>L/h</em>
        </div>
      </div>
      {rows.length > 1 && <p className="proj-cl__note">Same drug, same dose: clearance ranges from {fmt(low)} to {fmt(high)} L/h.</p>}
    </div>
  );
}

function ChallengeStage({ data, content }: { data: LiveView; content: ContentView }) {
  const c = content.challenge;
  return (
    <div className="proj-challenge">
      <p className="proj__kicker">Part 4 · The challenge</p>
      <h1 className="proj__title">Keep {c.name} between {c.low} and {c.high} mg/L</h1>
      <div className="proj-challenge__card">
        <p><b>{c.name}</b>, {c.about}. Smoking makes her clear theophylline {c.times_faster} times faster: <b>CL {c.CL} L/h</b>.</p>
        <p>Choose a tablet, a dose in {c.dose_step} mg steps and how often. Check it with your tool, then send it. Scored on days 2 and 3.</p>
      </div>
      {data.session.challenge_open
        ? <p className="proj-challenge__count"><b>{data.challenge.entries}</b> {data.challenge.entries === 1 ? "plan" : "plans"} sent</p>
        : <p className="proj-challenge__count proj-challenge__count--soon">Opens in a moment</p>}
    </div>
  );
}

function BoardStage({ data, content }: { data: LiveView; content: ContentView }) {
  return (
    <div className="proj-board">
      <p className="proj__kicker">The challenge · leaderboard</p>
      <h1 className="proj__title">Who kept {content.challenge.name} in range</h1>
      <ol className="proj-board__list" data-count={data.challenge.board.length}>
        {data.challenge.board.map((row) => (
          <li key={row.id} className={row.rank <= 3 ? "proj-board__top pop" : "pop"}>
            <span className="proj-board__rank">{row.rank}</span>
            <span className="proj-board__name">{row.name}</span>
            <span className="proj-board__plan">{row.kind === "slow" ? "Slow" : "Quick"} · {row.dose} mg · every {row.every} h</span>
            <span className="proj-board__score">{fmt(row.percent)}%</span>
          </li>
        ))}
      </ol>
      <p className="proj__bottom"><span>Ties: fewer doses a day, then furthest from the edges, then sent first.</span><span><b>{data.challenge.entries}</b> {data.challenge.entries === 1 ? "plan" : "plans"}</span></p>
    </div>
  );
}

function WrapStage({ data }: { data: LiveView }) {
  const { before, after } = data.quizzes;
  const top = data.challenge.board.slice(0, 3);
  return (
    <div className="proj-wrap">
      <p className="proj__kicker">{data.session.title}</p>
      <h1 className="proj__title">You built a PK tool.</h1>
      <div className="proj-wrap__grid">
        <div className="proj-stat"><b>{data.counts.built} of {data.counts.joined}</b><span>built the whole tool</span></div>
        {before.percent !== null && after.percent !== null && (
          <div className="proj-stat"><b>{before.percent}% → {after.percent}%</b><span>the quiz, before and after</span></div>
        )}
        {data.session.challenge_revealed && top.length > 0 && (
          <div className="proj-stat proj-stat--names"><b>{top.map((row) => row.name).join(", ")}</b><span>top of the challenge</span></div>
        )}
      </div>
      <p className="proj-wrap__next">Download your notebook from your screen: it runs in Google Colab with your own functions in it.</p>
    </div>
  );
}
