/** What the instructor puts on every screen: a poll to predict, and the quiz. */

import { useEffect, useState } from "react";
import { api, ApiError } from "../api/client";
import type { PollView, QuizView } from "../api/types";
import { ArrowRight, Check, Cross, Spinner } from "../ui/bits";

const LETTERS = "ABCDEF";

export function PollOverlay({ poll, token, onChanged }: { poll: PollView; token: string; onChanged: () => void }) {
  // Closed by the student: for this poll, in this state (asked, or revealed).
  const key = `${poll.id}:${poll.revealed ? "r" : poll.mine === null ? "a" : "w"}`;
  const [closed, setClosed] = useState<string | null>(null);
  const [mine, setMine] = useState<number | null>(poll.mine);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => { setMine(poll.mine); }, [poll.id, poll.mine]);
  if (closed === key) return null;

  const vote = async (choice: number) => {
    setBusy(true);
    setProblem(null);
    try {
      await api("/api/me/vote", { body: { poll: poll.id, choice }, student: token });
      setMine(choice);
      onChanged();
    } catch (error) {
      setProblem(error instanceof ApiError ? error.message : "Your answer did not send. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="poll-q">
      <div className="sheet rise">
        <p className="kicker">{poll.kind}</p>
        <h2 id="poll-q" className="sheet__q">{poll.question}</h2>
        {!poll.revealed && (
          <>
            <p className="sheet__sub">{mine === null ? "Choose one. There is no penalty for being wrong." : "You can change your answer until the result is shown."}</p>
            <div className="options">
              {poll.options.map((option, index) => (
                <button key={index} type="button" className="option" aria-pressed={mine === index} disabled={busy} onClick={() => void vote(index)}>
                  <span className="option__letter">{LETTERS[index]}</span>
                  <span>{option}</span>
                </button>
              ))}
            </div>
            {problem && <p className="form-error" role="alert">{problem}</p>}
            {mine !== null && (
              <div className="sheet__foot">
                <span className="muted">The result will come on the big screen.</span>
                <button type="button" className="btn btn--primary btn--md" onClick={() => setClosed(key)}>Back to work <ArrowRight /></button>
              </div>
            )}
          </>
        )}
        {poll.revealed && poll.counts && (
          <>
            <div className="vbars">
              {poll.options.map((option, index) => {
                const share = poll.shares?.[index] ?? 0;
                const right = index === poll.correct;
                return (
                  <div key={index} className={`vbar ${right ? "vbar--right" : ""}`}>
                    <span className="vbar__label">
                      {option}
                      {right && <span className="vbar__tag"><Check size={11} /> right</span>}
                      {index === mine && <span className="vbar__you">your answer</span>}
                    </span>
                    <span className="vbar__track"><span className="vbar__fill" style={{ width: `${share}%` }} /></span>
                    <span className="vbar__n">{share}%</span>
                  </div>
                );
              })}
            </div>
            <p className="sheet__explain">{poll.explain}</p>
            <div className="sheet__foot">
              <span className="muted">{mine === poll.correct ? "You got it." : mine === null ? "" : "Now you know why."}</span>
              <button type="button" className="btn btn--primary btn--md" onClick={() => setClosed(key)}>Got it</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function QuizOverlay({ quiz, token, onChanged }: { quiz: QuizView; token: string; onChanged: () => void }) {
  const key = `${quiz.run}:${quiz.revealed ? "r" : quiz.mine ? "s" : "a"}`;
  const [closed, setClosed] = useState<string | null>(null);
  const [answers, setAnswers] = useState<(number | null)[]>(() => quiz.questions.map(() => null));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // Only a new quiz clears the answers: the screen refreshes every two seconds
  // with a fresh copy of the same questions, which must not.
  const count = quiz.questions.length;
  useEffect(() => { setAnswers(Array.from({ length: count }, () => null)); }, [quiz.run, count]);
  if (closed === key) return null;
  const left = answers.filter((one) => one === null).length;

  const send = async () => {
    if (left) { setProblem(`Answer every question first (${left} left).`); return; }
    setBusy(true);
    setProblem(null);
    try {
      await api("/api/me/quiz", { body: { run: quiz.run, answers }, student: token });
      onChanged();
    } catch (error) {
      setProblem(error instanceof ApiError ? error.message : "Your answers did not send. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const title = quiz.run === "before" ? "Quick quiz, before we start" : "The same quiz, now you have built it";
  return (
    <div className="overlay overlay--full" role="dialog" aria-modal="true" aria-labelledby="quiz-title">
      <div className="quiz rise">
        <p className="kicker">Quiz · {quiz.questions.length} questions</p>
        <h2 id="quiz-title" className="display display--quiz">{title}</h2>
        {!quiz.mine && !quiz.revealed && (
          <>
            <p className="sheet__sub">{quiz.run === "before" ? "Nobody expects you to know these yet. Make your best guess." : "Compare with what you answered at the start."}</p>
            <ol className="quiz__list">
              {quiz.questions.map((question, qi) => (
                <li key={qi} className="quiz__item">
                  <p className="quiz__q"><span>{qi + 1}</span>{question.question}</p>
                  <div className="options options--compact" role="radiogroup" aria-label={`Question ${qi + 1}`}>
                    {question.options.map((option, oi) => (
                      <button key={oi} type="button" role="radio" aria-checked={answers[qi] === oi} className="option"
                              onClick={() => setAnswers((now) => now.map((one, at) => (at === qi ? oi : one)))}>
                        <span className="option__letter">{LETTERS[oi]}</span><span>{option}</span>
                      </button>
                    ))}
                  </div>
                </li>
              ))}
            </ol>
            {problem && <p className="form-error" role="alert">{problem}</p>}
            <div className="sheet__foot">
              <span className="muted">{left ? `${left} left` : "All answered"}</span>
              <button type="button" className="btn btn--primary btn--lg" disabled={busy} onClick={() => void send()}>
                {busy ? <Spinner /> : null} Send my answers
              </button>
            </div>
          </>
        )}
        {quiz.mine && !quiz.revealed && (
          <div className="quiz__sent">
            <p className="quiz__sent-title"><Check size={14} /> Sent. The answers come on the big screen.</p>
            <button type="button" className="btn btn--primary btn--md" onClick={() => setClosed(key)}>Back</button>
          </div>
        )}
        {quiz.revealed && (
          <>
            {quiz.mine && <p className="quiz__score">You got <b>{quiz.mine.score} of {quiz.questions.length}</b>{quiz.results?.percent != null ? <> · the class got {quiz.results.percent}%</> : null}</p>}
            <ol className="quiz__list">
              {quiz.questions.map((question, qi) => {
                const correct = quiz.correct?.[qi];
                const picked = quiz.mine?.answers[qi];
                return (
                  <li key={qi} className="quiz__item">
                    <p className="quiz__q"><span>{qi + 1}</span>{question.question}</p>
                    <p className={`quiz__answer ${picked === correct ? "quiz__answer--right" : "quiz__answer--wrong"}`}>
                      {picked === correct ? <Check size={12} /> : <Cross size={11} />}
                      <span>{correct !== undefined ? question.options[correct] : ""}</span>
                      {picked !== undefined && picked !== correct && <span className="muted"> · you chose {question.options[picked]}</span>}
                    </p>
                  </li>
                );
              })}
            </ol>
            <div className="sheet__foot"><span /><button type="button" className="btn btn--primary btn--md" onClick={() => setClosed(key)}>Close</button></div>
          </>
        )}
      </div>
    </div>
  );
}
