/** One step: what to write and why on the left; the editor, its tests and
 *  the question on the right. The tests run on the server when the student
 *  presses Run; what they type is saved as they go. */

import { useEffect, useRef, useState } from "react";
import { api, ApiError, readDraft, saveDraft } from "../api/client";
import type { Course, Status, StepText, TestRun, Work } from "../api/types";
import { Check, Copy, Cross, Play, Rich, Spinner } from "../ui/bits";
import { Ask } from "./Ask";

export function StepScreen({ step, course, work, status, token, onStatus, onCode, nextLocked }: {
  step: StepText;
  course: Course;
  work: Work;
  status: Status;
  token: string;
  onStatus: (status: Status) => void;
  onCode: (fn: string, code: string) => void;
  /** Set when this step is done but the next part is not open yet. */
  nextLocked: boolean;
}) {
  const draftKey = `${token.slice(0, 12)}:${step.fn}`;
  const [code, setCode] = useState(() => readDraft(draftKey) ?? work.code[step.fn] ?? "");
  const [run, setRun] = useState<TestRun | null>(null);
  const [ranCode, setRanCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const timer = useRef(0);

  // A new step: its saved code, and its tests as they stand.
  useEffect(() => {
    const saved = readDraft(draftKey) ?? work.code[step.fn] ?? "";
    setCode(saved);
    setRun(null);
    setRanCode(null);
    setProblem(null);
    if (saved.trim()) void runTests(saved, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step.n]);

  const save = (text: string) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      api("/api/me/code", { method: "PUT", body: { step: step.n, code: text }, student: token })
        .then(() => saveDraft(draftKey, null))
        .catch(() => { /* kept on the device; sent with the next Run */ });
    }, 900);
  };

  async function runTests(text = code, quiet = false) {
    window.clearTimeout(timer.current);
    setBusy(true);
    if (!quiet) setProblem(null);
    try {
      const result = await api<{ run: TestRun; status: Status }>("/api/me/run", { body: { step: step.n, code: text }, student: token });
      setRun(result.run);
      setRanCode(text);
      saveDraft(draftKey, null);
      onCode(step.fn, text);
      onStatus(result.status);
    } catch (error) {
      if (!quiet) setProblem(error instanceof ApiError ? error.message : "The tests could not run. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const type = (text: string) => {
    const value = text.slice(0, 300);
    setCode(value);
    saveDraft(draftKey, value);
    save(value);
  };

  const state = status.steps[String(step.n)];
  const stale = run !== null && ranCode !== code;
  // Green: the last run passed and the code has not changed since; before any run, what the API last said.
  const green = run ? !stale && run.passed : !!state?.passed;
  const answered = state?.answer ?? null;
  const part = course.parts.find((one) => one.n === step.part);
  const bonus = course.bonus[String(step.part)];
  const earlier = course.steps.filter((one) => one.n < step.n);

  return (
    <div className="step">
      <section className="step__brief">
        <p className="kicker">Part {step.part} · {part?.title}</p>
        <h1 className="display display--step">{step.title}</h1>
        {step.read.map((text, index) => <p key={index} className="step__read"><Rich text={text} /></p>)}
        <div className="formula" aria-label={`Formula: ${step.formula}`}>{step.formula}</div>
        {step.formula_note && <p className="formula__note">{step.formula_note}</p>}
        <CodeChip code={step.code} />
        <ol className="ticks">
          <Tick done={code.trim().length > 0} n={1}>Type the line</Tick>
          <Tick done={state?.passed ?? false} n={2}>Run the tests until they are green</Tick>
          <Tick done={!!answered} n={3}>Try it on a real patient</Tick>
        </ol>
      </section>

      <section className="step__work">
        <section className="editor" aria-label="Code editor">
          <div className="editor__head">
            <span className="editor__file">my_pk_tool.py</span>
            <button type="button" className="btn btn--cyan btn--md" disabled={busy} onClick={() => void runTests()}>
              {busy ? <Spinner /> : <Play />} Run tests
            </button>
          </div>
          <Editor step={step} earlier={earlier} work={work} code={code} onType={type} onRun={() => void runTests()} />
        </section>
        {problem && <p className="form-error" role="alert">{problem}</p>}
        <Tests run={run} stale={stale} />
        <Ask
          question={step.question}
          answer={green ? answered : null}
          token={token}
          onStatus={onStatus}
          locked={green ? null : `Get the tests green first. Then use your ${step.fn}() here.`}
        />
        {step.n === 6 && status.slices && <SliceTable course={course} slices={status.slices} />}
        {nextLocked && answered && bonus && (
          <div className="waiting rise">
            <p className="waiting__title"><Check size={13} /> Part {step.part} done. Your instructor will open the next part soon.</p>
            <Ask compact title="While you wait" question={bonus} answer={status.bonus[bonus.id] ?? null} token={token} onStatus={onStatus} />
          </div>
        )}
      </section>
    </div>
  );
}

function Tick({ done, n, children }: { done: boolean; n: number; children: string }) {
  return (
    <li className={`tick ${done ? "tick--done" : ""}`}>
      <span className="tick__mark" aria-hidden="true">{done ? <Check size={13} /> : n}</span>
      <span>{children}</span>
      <span className="sr-only">{done ? " (done)" : ""}</span>
    </li>
  );
}

function CodeChip({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const text = useRef<HTMLElement>(null);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Without clipboard access (plain http), select it for Ctrl+C.
      const range = document.createRange();
      if (text.current) { range.selectNodeContents(text.current); window.getSelection()?.removeAllRanges(); window.getSelection()?.addRange(range); }
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };
  return (
    <div className="chip-block">
      <p className="chip-block__label">Type this after <code>return</code></p>
      <div className="code-chip">
        <code ref={text}>{code}</code>
        <button type="button" className="code-chip__copy" onClick={() => void copy()}>
          {copied ? <><Check size={12} /> Copied</> : <><Copy size={13} /> Copy</>}
        </button>
      </div>
    </div>
  );
}

function Editor({ step, earlier, work, code, onType, onRun }: {
  step: StepText;
  earlier: StepText[];
  work: Work;
  code: string;
  onType: (code: string) => void;
  onRun: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const numbered = [
    ...earlier.map((one) => ({ key: `e${one.n}`, done: true, body: (
      <><span className="kw">def</span> <span className="fn">{one.fn}</span>({one.params.join(", ")}): <span className="kw">return</span> {(work.code[one.fn] ?? "").replace(/^\s*return\s+/, "") || "…"}</>) })),
    ...(earlier.length ? [{ key: "gap", done: false, body: <></> }] : []),
    { key: "def", done: false, body: (
      <><span className="kw">def</span> <span className="fn">{step.fn}</span>({step.params.join(", ")}):<span className="comment">  # {step.doc}</span></>) },
  ];
  return (
    <div className="editor__code" onClick={() => input.current?.focus()}>
      {numbered.map((line, index) => (
        <div key={line.key} className={`editor__line ${line.done ? "editor__line--done" : ""}`}>
          <span className="editor__n">{index + 1}</span>
          <span className="editor__text">{line.body}</span>
        </div>
      ))}
      <div className="editor__line editor__line--input">
        <span className="editor__n">{numbered.length + 1}</span>
        <span className="editor__text editor__text--input">
          <span className="editor__indent" aria-hidden="true">{"    "}</span>
          <span className="kw">return</span>
          <input
            ref={input}
            className="editor__input"
            value={code}
            onChange={(event) => onType(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); onRun(); } }}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            aria-label={`What ${step.fn} returns, in Python`}
            placeholder="type the formula here"
          />
        </span>
      </div>
    </div>
  );
}

function Tests({ run, stale }: { run: TestRun | null; stale: boolean }) {
  const passed = run ? run.results.filter((result) => result.pass).length : 0;
  return (
    <section className="tests" aria-live="polite" aria-label="Tests">
      <div className="tests__head">
        <h2>Tests</h2>
        {run && !stale && !run.error && (
          <span className={run.passed ? "tests__count tests__count--good" : "tests__count"}>{passed} of {run.results.length} passed</span>
        )}
      </div>
      {!run && <p className="tests__empty">Type the formula, then press <b>Run tests</b> (or Enter).</p>}
      {run && stale && <p className="tests__empty">Your code changed. Run the tests again.</p>}
      {run && !stale && run.error && <p className="tests__error">{run.error}</p>}
      {run && !stale && !run.error && (
        <ol className="tests__grid">
          {run.results.map((result, index) => (
            <li key={index} className={`test ${result.pass ? "test--pass" : "test--fail"} rise`} style={{ animationDelay: `${index * 60}ms` }}>
              <div className="test__call">
                <span className="test__mark" aria-hidden="true">{result.pass ? <Check size={11} /> : <Cross size={11} />}</span>
                <code>{result.call}</code>
              </div>
              <div className="test__line">
                {result.pass
                  ? <><b>{result.expected}</b>{result.note && <span> · {result.note}</span>}</>
                  : <>should be <b>{result.expected}</b>, yours gave <b>{result.got}</b></>}
              </div>
              <span className="sr-only">{result.pass ? "passed" : "failed"}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function SliceTable({ course, slices }: { course: Course; slices: NonNullable<Status["slices"]> }) {
  const volunteer = course.volunteer;
  return (
    <section className="slices rise" aria-label="Your volunteer's slices">
      <div className="slices__head">
        <h2>Volunteer {volunteer.id}: every slice, by your slice_area()</h2>
        <p>{volunteer.weight} kg · took {volunteer.dose} mg</p>
      </div>
      <div className="slices__scroll">
        <table className="table">
          <thead><tr><th>From</th><th>To</th><th>Levels (mg/L)</th><th className="num">Slice</th></tr></thead>
          <tbody>
            {slices.rows.map((row, index) => (
              <tr key={index}><td>{row.t1} h</td><td>{row.t2} h</td><td>{row.c1} → {row.c2}</td><td className="num">{row.area}</td></tr>
            ))}
          </tbody>
          <tfoot>
            <tr><td colSpan={3}>Total, 0 to {slices.last} h</td><td className="num"><b>{slices.total}</b></td></tr>
            <tr className="slices__tail"><td colSpan={3}>The tail after the last sample (step 7)</td><td className="num">+ {slices.tail}</td></tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
