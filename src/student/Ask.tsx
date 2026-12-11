/** A question answered by typing a call to one of your own functions. The
 *  API works it out and says whether it counts: only the student's own
 *  function gives the answer, typing the number is not enough. */

import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "../api/client";
import type { Answer, AnswerView, QuestionText, Status } from "../api/types";
import { Bulb, Check, Spinner } from "../ui/bits";

export function Ask({ question, answer, token, onStatus, locked, title = "Try it on a real patient", compact = false }: {
  question: QuestionText;
  /** The answer already given, if any (from the API's status). */
  answer: AnswerView | null;
  token: string;
  onStatus: (status: Status) => void;
  locked?: string | null;
  title?: string;
  compact?: boolean;
}) {
  const [line, setLine] = useState("");
  const [output, setOutput] = useState<Answer | null>(null);
  const [hint, setHint] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => { setOutput(null); setLine(""); setHint(false); setProblem(null); }, [question.id]);

  const run = async () => {
    const text = line.trim();
    if (!text) { field.current?.focus(); return; }
    setBusy(true);
    setProblem(null);
    try {
      const result = await api<{ answer: Answer; status: Status }>("/api/me/ask", { body: { question: question.id, line: text }, student: token });
      setOutput(result.answer);
      onStatus(result.status);
    } catch (error) {
      setProblem(error instanceof ApiError ? error.message : "That did not work. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={`ask ${compact ? "ask--compact" : ""} ${answer ? "ask--right" : ""}`} aria-label={title}>
      <div className="ask__main">
        <h2 className="ask__title">{title}</h2>
        <p className="ask__q">{question.ask}</p>
        {locked ? (
          <p className="ask__locked">{locked}</p>
        ) : (
          <>
            <form className="console" onSubmit={(event) => { event.preventDefault(); void run(); }}>
              <span className="console__prompt" aria-hidden="true">&gt;&gt;&gt;</span>
              <input
                ref={field}
                className="console__input"
                value={line}
                onChange={(event) => setLine(event.target.value.slice(0, 200))}
                placeholder={`type a call to ${question.use}(…) and press Enter`}
                spellCheck={false}
                autoCapitalize="off"
                autoComplete="off"
                autoCorrect="off"
                aria-label={`Python: work it out with your ${question.use} function`}
              />
              <button type="submit" className="btn btn--ink btn--md" disabled={busy}>{busy ? <Spinner /> : "Run"}</button>
            </form>
            {problem && <p className="form-error" role="alert">{problem}</p>}
            {output && output.output !== null && (
              <div className={`console__out ${output.error ? "console__out--error" : ""}`} aria-live="polite">
                <code>{output.output}</code>
                {output.message && <p>{output.message}</p>}
              </div>
            )}
            {!answer && (
              hint
                ? <p className="ask__hint"><Bulb /> <span>Use <code>{question.hint}</code></span></p>
                : <button type="button" className="link-button ask__hint-button" onClick={() => setHint(true)}><Bulb /> Show a hint</button>
            )}
          </>
        )}
      </div>
      {answer && (
        <div className="ask__answer rise" aria-live="polite">
          <p className="ask__answer-label"><Check size={12} /> Your answer</p>
          <p className="ask__number">{answer.display} <span>{answer.units}</span></p>
          <p className="ask__by"><code>{answer.line}</code></p>
          <p className="ask__lesson">{answer.lesson}</p>
        </div>
      )}
    </section>
  );
}
