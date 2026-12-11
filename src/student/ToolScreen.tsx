/** The finished tool. Every number comes from the API, which runs the
 *  student's own seven functions: simulate a dosing plan, analyse samples,
 *  the challenge, and the ready-made input sets A, B and C. */

import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, download } from "../api/client";
import type { AnalyseInputs, AnalyseResult, Course, InputSet, MeView, Out, Plan, PlanCheck, PlanResult, SimInputs, SimResult, Work } from "../api/types";
import { Chart } from "../ui/Chart";
import { Check, Copy, Download, Lock, Spinner, Stars, fmt } from "../ui/bits";

type Tab = "simulate" | "analyse" | "sets" | "challenge";

export function ToolScreen({ course, work, me, token, onSent }: {
  course: Course;
  work: Work;
  me: MeView;
  token: string;
  onSent: (result: PlanResult) => void;
}) {
  const [tab, setTab] = useState<Tab>(me.challenge.open ? "challenge" : work.tool.tab);
  const [sim, setSim] = useState<SimInputs>(work.tool.sim);
  const [samples, setSamples] = useState<AnalyseInputs>(work.tool.analyse);
  const [plan, setPlan] = useState<Plan>(work.plan);
  const pick = (next: Tab) => {
    setTab(next);
    if (next === "simulate" || next === "analyse") void api("/api/me/tool/tab", { method: "PUT", body: { tab: next }, student: token }).catch(() => {});
  };
  const useSet = (set: InputSet, where: "simulate" | "analyse") => {
    if (where === "simulate") setSim({ ...sim, ...set.simulate, patient: "custom", tablet: sim.tablet });
    else setSamples({ dose: set.analyse.dose, samples: set.analyse.samples.map(([t, c]) => [t, c]) });
    pick(where);
  };

  return (
    <div className="tool">
      <div className="tool__head">
        <div>
          <p className="kicker">Part 4 · Your PK tool</p>
          <h1 className="display display--step">Your PK tool</h1>
          <p className="tool__lede">Every number below comes from the seven functions you wrote, run on the workshop server.</p>
        </div>
        <div className="tabs" role="tablist" aria-label="Tool">
          <button role="tab" aria-selected={tab === "simulate"} className="tab" onClick={() => pick("simulate")}>Simulate a dose</button>
          <button role="tab" aria-selected={tab === "analyse"} className="tab" onClick={() => pick("analyse")}>Analyse samples</button>
          <button role="tab" aria-selected={tab === "sets"} className="tab" onClick={() => pick("sets")}>Input sets</button>
          <button role="tab" aria-selected={tab === "challenge"} className="tab" onClick={() => pick("challenge")}>
            Challenge {me.challenge.open ? <span className="tab__dot" aria-label="open" /> : <Lock size={13} />}
          </button>
        </div>
      </div>
      {tab === "simulate" && <Simulate course={course} sim={sim} token={token} onChange={setSim} onSets={() => pick("sets")} />}
      {tab === "analyse" && <Analyse course={course} inputs={samples} token={token} onChange={setSamples} onSets={() => pick("sets")} />}
      {tab === "sets" && <InputSets sets={course.tool.input_sets} onUse={useSet} />}
      {tab === "challenge" && <Challenge course={course} plan={plan} me={me} token={token} onPlan={setPlan} onSent={onSent} />}
      <Sources course={course} />
    </div>
  );
}

/** Ask the API for a result whenever the inputs change, a moment after the last change. */
function useResult<T>(path: string, body: unknown, token: string, delay = 350) {
  const [result, setResult] = useState<T | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const key = JSON.stringify(body);
  const latest = useRef(0);
  useEffect(() => {
    const ticket = ++latest.current;
    const timer = window.setTimeout(() => {
      setBusy(true);
      api<T>(path, { body: JSON.parse(key), student: token })
        .then((next) => { if (ticket === latest.current) { setResult(next); setProblem(null); } })
        .catch((error) => { if (ticket === latest.current) setProblem(error instanceof ApiError ? error.message : "That did not work."); })
        .finally(() => { if (ticket === latest.current) setBusy(false); });
    }, delay);
    return () => window.clearTimeout(timer);
  }, [path, key, token, delay]);
  return { result, busy, problem };
}

function NumberField({ label, value, unit, min, max, onChange, id }: {
  label: string; value: number; unit?: string; min: number; max: number; id: string;
  onChange: (value: number) => void;
}) {
  const [text, setText] = useState(String(value));
  const [last, setLast] = useState(value);
  if (value !== last) { setLast(value); setText(String(value)); }
  const number = Number(text.replace(",", "."));
  const bad = text.trim() === "" || !Number.isFinite(number) || number < min || number > max;
  return (
    <div className="nfield">
      <label htmlFor={id}>{label}</label>
      <div className={`nfield__box ${bad ? "nfield__box--bad" : ""}`}>
        <input id={id} inputMode="decimal" value={text} aria-invalid={bad}
               onChange={(event) => {
                 setText(event.target.value);
                 const next = Number(event.target.value.replace(",", "."));
                 if (event.target.value.trim() !== "" && Number.isFinite(next) && next >= min && next <= max) { setLast(next); onChange(next); }
               }} />
        {unit && <span>{unit}</span>}
      </div>
      {bad && <span className="nfield__help">From {min} to {max}</span>}
    </div>
  );
}

function Outs({ out }: { out: Out[] }) {
  return (
    <dl className="outs">
      {out.map((one) => (
        <div key={one.label} className="out">
          <dt>{one.label}</dt>
          <dd><b>{fmt(one.value)}</b> <span>{one.units}</span></dd>
          <dd className="out__by">{one.by === "tool" ? (one.note ?? "worked out by the tool") : <>by your <code>{one.by}()</code>{one.note ? ` · ${one.note}` : ""}</>}</dd>
        </div>
      ))}
    </dl>
  );
}

function Working({ busy, problem }: { busy: boolean; problem: string | null }) {
  if (problem) return <p className="tool__error" role="alert">{problem}</p>;
  return busy ? <span className="tool__busy" aria-live="polite"><Spinner size={14} /> Working it out</span> : null;
}

function Simulate({ course, sim, token, onChange, onSets }: { course: Course; sim: SimInputs; token: string; onChange: (sim: SimInputs) => void; onSets: () => void }) {
  const { result, busy, problem } = useResult<SimResult>("/api/me/tool/simulate", { sim }, token);
  const set = (patch: Partial<SimInputs>) => onChange({ ...sim, ...patch });
  const { patients, tablets, intervals } = course.tool;
  const range = course.tool.range;
  return (
    <div className="tool__body">
      <div className="panel tool__inputs">
        <fieldset className="choice-group">
          <legend>Patient</legend>
          <div className="choices choices--patients">
            {patients.map((patient) => (
              <button key={patient.id} type="button" aria-pressed={sim.patient === patient.id} className="choice"
                      onClick={() => set({ patient: patient.id, CL: patient.CL, V: patient.V })}>
                <b>{patient.name}</b><span>{patient.about}</span><span className="choice__note">CL {patient.CL} L/h</span>
              </button>
            ))}
            <button type="button" aria-pressed={sim.patient === "custom"} className="choice" onClick={() => set({ patient: "custom" })}>
              <b>Your own drug</b><span>look it up, type its numbers</span>
            </button>
          </div>
          <button type="button" className="link-button tool__sets-link" onClick={onSets}>Use input set A, B or C</button>
        </fieldset>
        {sim.patient === "custom" && (
          <div className="own-drug">
            <p className="muted small">From a drug label or DrugBank. Per-kg values: multiply by the patient's weight.</p>
            <div className="row">
              <NumberField id="sim-cl" label="Clearance" unit="L/h" value={sim.CL} min={0.01} max={1000} onChange={(CL) => set({ CL })} />
              <NumberField id="sim-v" label="Volume" unit="L" value={sim.V} min={0.1} max={50000} onChange={(V) => set({ V })} />
            </div>
            {sim.route === "tablet" && (
              <div className="row">
                <NumberField id="sim-f" label="Share absorbed, F" value={sim.F} min={0.01} max={1} onChange={(F) => set({ F })} />
                <NumberField id="sim-ka" label="Absorption rate, ka" unit="per h" value={sim.ka} min={0.01} max={50} onChange={(ka) => set({ ka })} />
              </div>
            )}
          </div>
        )}
        <fieldset className="choice-group">
          <legend>How it is given</legend>
          <div className="segmented">
            {sim.patient === "custom"
              ? <button type="button" aria-pressed={sim.route === "tablet"} onClick={() => set({ route: "tablet" })}>Tablet</button>
              : (["quick", "slow"] as const).map((kind) => (
                <button key={kind} type="button" aria-pressed={sim.route === "tablet" && sim.tablet === kind}
                        onClick={() => set({ route: "tablet", tablet: kind })}>{tablets[kind].label} tablet</button>
              ))}
            <button type="button" aria-pressed={sim.route === "injection"} onClick={() => set({ route: "injection" })}>Injection</button>
          </div>
        </fieldset>
        <div className="row">
          <NumberField id="sim-dose" label="Dose" unit="mg" value={sim.dose} min={1} max={5000} onChange={(dose) => set({ dose })} />
          <NumberField id="sim-days" label="Days" value={sim.days} min={1} max={7} onChange={(days) => set({ days: Math.round(days) })} />
        </div>
        <fieldset className="choice-group">
          <legend>How often</legend>
          <div className="segmented">
            <button type="button" aria-pressed={sim.every === 0} onClick={() => set({ every: 0 })}>Once</button>
            {intervals.map((every) => (
              <button key={every} type="button" aria-pressed={sim.every === every} onClick={() => set({ every })}>Every {every} h</button>
            ))}
          </div>
        </fieldset>
      </div>
      <div className="panel tool__result">
        <Working busy={busy && !result} problem={problem} />
        {result?.error && <p className="tool__error">{result.error}</p>}
        {result && !result.error && (
          <>
            <Chart title="Drug level over time, from your functions" line={result.points} band={range} doses={result.doses} />
            <Outs out={result.out} />
          </>
        )}
      </div>
    </div>
  );
}

function Analyse({ course, inputs, token, onChange, onSets }: { course: Course; inputs: AnalyseInputs; token: string; onChange: (inputs: AnalyseInputs) => void; onSets: () => void }) {
  const { result, busy, problem } = useResult<AnalyseResult>("/api/me/tool/analyse", { analyse: inputs }, token);
  const volunteer = course.volunteer;
  const shown: AnalyseInputs = inputs.samples.length ? inputs : { dose: volunteer.dose, samples: volunteer.samples };
  const setRow = (index: number, column: 0 | 1, value: string) => {
    const number = Number(value.replace(",", "."));
    if (value.trim() !== "" && !Number.isFinite(number)) return;
    const rows = shown.samples.map((row) => [...row] as [number, number]);
    rows[index][column] = value.trim() === "" ? 0 : number;
    onChange({ ...shown, samples: rows });
  };
  const mine = !inputs.samples.length;
  return (
    <div className="tool__body">
      <div className="panel tool__inputs">
        <div className="analyse__head">
          <div>
            <h2 className="panel__title">Blood samples</h2>
            <p className="muted">{mine ? `Volunteer ${volunteer.id}, from the published study. Change any number to try your own.` : "Your own samples."}</p>
          </div>
          {!mine && <button type="button" className="btn btn--ghost btn--sm" onClick={() => onChange({ dose: 0, samples: [] })}>Back to volunteer {volunteer.id}</button>}
        </div>
        <button type="button" className="link-button tool__sets-link" onClick={onSets}>Use input set A, B or C</button>
        <NumberField id="an-dose" label="Dose given" unit="mg" value={shown.dose} min={1} max={10000} onChange={(dose) => onChange({ ...shown, dose })} />
        <div className="samples">
          <div className="samples__row samples__row--head"><span>Hours</span><span>mg/L</span><span /></div>
          {shown.samples.map(([t, c], index) => (
            <div key={`${index}:${t}:${c}`} className="samples__row">
              <input aria-label={`Sample ${index + 1}, hours`} inputMode="decimal" defaultValue={t} onBlur={(event) => setRow(index, 0, event.target.value)} />
              <input aria-label={`Sample ${index + 1}, mg/L`} inputMode="decimal" defaultValue={c} onBlur={(event) => setRow(index, 1, event.target.value)} />
              <button type="button" className="icon-button" aria-label={`Remove sample ${index + 1}`}
                      onClick={() => onChange({ ...shown, samples: shown.samples.filter((_, at) => at !== index) })}>×</button>
            </div>
          ))}
          {shown.samples.length < 40 && (
            <button type="button" className="link-button" onClick={() => {
              const last = shown.samples[shown.samples.length - 1];
              onChange({ ...shown, samples: [...shown.samples, [last ? last[0] + 1 : 0, last ? last[1] : 0]] });
            }}>+ Add a sample</button>
          )}
        </div>
      </div>
      <div className="panel tool__result">
        <Working busy={busy && !result} problem={problem} />
        {result?.error && <p className="tool__error">{result.error}</p>}
        {result && (
          <>
            <Chart title="Blood samples, with the fall at the end" dots={result.samples} dashed={result.tail} />
            {result.out.length > 0 && <Outs out={result.out} />}
          </>
        )}
      </div>
    </div>
  );
}

const setText = (set: InputSet): string => [
  set.title,
  set.about,
  "",
  "Simulate a dose (Your own drug):",
  `  Clearance (CL)        ${set.simulate.CL} L/h`,
  `  Volume (V)            ${set.simulate.V} L`,
  `  Share absorbed (F)    ${set.simulate.F}`,
  `  Absorption rate (ka)  ${set.simulate.ka} per hour`,
  `  Dose                  ${set.simulate.dose} mg, every ${set.simulate.every} h, for ${set.simulate.days} days`,
  "",
  `Analyse samples (${set.analyse.from}), dose ${set.analyse.dose} mg:`,
  "  hours  mg/L",
  ...set.analyse.samples.map(([t, c]) => `  ${String(t).padEnd(6)} ${c}`),
].join("\n");

function InputSets({ sets, onUse }: { sets: InputSet[]; onUse: (set: InputSet, where: "simulate" | "analyse") => void }) {
  const [copied, setCopied] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const copy = useCallback(async (id: string, text: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(id); window.setTimeout(() => setCopied(null), 1600); }
    catch { setProblem("Copying is blocked here: select the text and press Ctrl+C."); }
  }, []);
  return (
    <div className="sets">
      <div className="sets__head">
        <p className="muted">Ready-made inputs for your tool. Use one in a click, copy it, or download all three.</p>
        <div className="actions">
          <button type="button" className="btn btn--ghost btn--md" onClick={() => void copy("all", sets.map(setText).join("\n\n"))}>
            {copied === "all" ? <><Check size={12} /> Copied</> : <><Copy /> Copy all three</>}
          </button>
          <button type="button" className="btn btn--primary btn--md"
                  onClick={() => void download("/api/input-sets.csv", "input-sets-A-B-C.csv").catch((error) => setProblem(error.message))}>
            <Download /> Download all three (CSV)
          </button>
        </div>
      </div>
      {problem && <p className="form-error" role="alert">{problem}</p>}
      <div className="sets__grid">
        {sets.map((set) => (
          <article key={set.id} className="set">
            <header className="set__head">
              <span className="set__badge">{set.id}</span>
              <div><h2>{set.title.replace(/^Set [A-C] · /, "")}</h2><p>{set.about}</p></div>
            </header>
            <dl className="set__values">
              <div><dt>Clearance</dt><dd>{set.simulate.CL} L/h</dd></div>
              <div><dt>Volume</dt><dd>{set.simulate.V} L</dd></div>
              <div><dt>Share absorbed</dt><dd>{set.simulate.F}</dd></div>
              <div><dt>Absorption rate</dt><dd>{set.simulate.ka} per h</dd></div>
              <div><dt>Dose</dt><dd>{set.simulate.dose} mg every {set.simulate.every} h</dd></div>
              <div><dt>Days</dt><dd>{set.simulate.days}</dd></div>
            </dl>
            <p className="set__samples">Samples: {set.analyse.from}, {set.analyse.samples.length} samples, {set.analyse.dose} mg</p>
            <pre className="set__text" aria-label={`Set ${set.id} as text`}>{setText(set)}</pre>
            <div className="set__actions">
              <button type="button" className="btn btn--primary btn--sm" onClick={() => onUse(set, "simulate")}>Use in Simulate</button>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => onUse(set, "analyse")}>Use in Analyse</button>
              <button type="button" className="btn btn--quiet btn--sm" onClick={() => void copy(set.id, setText(set))}>
                {copied === set.id ? <><Check size={12} /> Copied</> : <><Copy /> Copy</>}
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

function Challenge({ course, plan, me, token, onPlan, onSent }: {
  course: Course; plan: Plan; me: MeView; token: string; onPlan: (plan: Plan) => void; onSent: (result: PlanResult) => void;
}) {
  const [check, setCheck] = useState<PlanCheck | null>(null);
  const [busy, setBusy] = useState<"check" | "send" | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const c = course.tool.challenge;
  const { tablets, intervals, range } = course.tool;
  const sent = me.challenge.mine;
  const set = (patch: Partial<Plan>) => { onPlan({ ...plan, ...patch }); setProblem(null); };
  const same = check && check.plan.kind === plan.kind && check.plan.dose === plan.dose && check.plan.every === plan.every;

  const run = async (what: "check" | "send") => {
    setBusy(what);
    setProblem(null);
    try {
      if (what === "check") setCheck(await api<PlanCheck>("/api/me/challenge/check", { body: plan, student: token }));
      else onSent(await api<PlanResult>("/api/me/challenge", { body: plan, student: token }));
    } catch (error) {
      setProblem(error instanceof ApiError ? error.message : "That did not work. Try again.");
    } finally {
      setBusy(null);
    }
  };

  if (!me.challenge.open && !me.challenge.revealed) {
    return (
      <div className="panel locked-panel">
        <Lock size={20} />
        <h2>The challenge opens soon</h2>
        <p>Your instructor will start it. Until then, try your tool on the other tabs.</p>
      </div>
    );
  }

  return (
    <div className="tool__body">
      <div className="panel tool__inputs">
        <div className="patient-card">
          <p className="kicker">The challenge</p>
          <h2 className="patient-card__name">{c.name}, {c.about}</h2>
          <p>She has asthma and needs theophylline. Smoking makes her clear it {c.times_faster} times faster than average: <b>CL {c.CL} L/h</b>, V {c.V} L.</p>
          <p><b>Your job:</b> keep her between {c.low} and {c.high} mg/L on days 2 and 3. Below {c.low}, it does little for her asthma. Keeping the peaks at {c.high} or under gives most of the benefit with the least risk of side effects.</p>
          <p className="muted">Smokers often need higher doses than non-smokers. Doses like these are only given when blood levels are measured, as Meera's have been.</p>
          <p className="muted">The most time in range wins. With a tie, fewer doses a day wins, then the plan that stays furthest from the edges.</p>
        </div>
        <fieldset className="choice-group">
          <legend>Tablet</legend>
          <div className="choices">
            {(["quick", "slow"] as const).map((kind) => (
              <button key={kind} type="button" aria-pressed={plan.kind === kind} className="choice" onClick={() => set({ kind })}>
                <b>{tablets[kind].label}</b><span>{tablets[kind].about}</span><span className="choice__note">ka {tablets[kind].ka} per hour</span>
              </button>
            ))}
          </div>
        </fieldset>
        <div className="stepper">
          <span className="stepper__label" id="ch-dose-label">Dose, each time</span>
          <div className="stepper__box" role="group" aria-labelledby="ch-dose-label">
            <button type="button" aria-label={`${c.dose_step} mg less`} disabled={plan.dose <= c.dose_min}
                    onClick={() => set({ dose: Math.max(c.dose_min, plan.dose - c.dose_step) })}>−</button>
            <output id="ch-dose" aria-live="polite">{plan.dose} <span>mg</span></output>
            <button type="button" aria-label={`${c.dose_step} mg more`} disabled={plan.dose >= c.dose_max}
                    onClick={() => set({ dose: Math.min(c.dose_max, plan.dose + c.dose_step) })}>+</button>
          </div>
          <span className="stepper__help">Slow-release tablets come in {c.dose_step} mg steps</span>
        </div>
        <fieldset className="choice-group">
          <legend>How often</legend>
          <div className="segmented">
            {intervals.map((every) => (
              <button key={every} type="button" aria-pressed={plan.every === every} onClick={() => set({ every })}>Every {every} h</button>
            ))}
          </div>
        </fieldset>
        <div className="actions">
          <button type="button" className="btn btn--ghost btn--lg" disabled={busy !== null} onClick={() => void run("check")}>
            {busy === "check" ? <Spinner /> : null} Check with my tool
          </button>
          <button type="button" className="btn btn--primary btn--lg" disabled={busy !== null || !me.challenge.open} onClick={() => void run("send")}>
            {busy === "send" ? <Spinner /> : null} Send this plan
          </button>
        </div>
        {problem && <p className="form-error" role="alert">{problem}</p>}
        {!me.challenge.open && <p className="muted">The challenge is closed.</p>}
      </div>
      <div className="panel tool__result">
        {check?.error && <p className="tool__error">{check.error}</p>}
        {check && !check.error && check.points && (
          <>
            <Chart title={`${c.name}'s level with this plan`} line={check.points} band={range}
                   window={check.window ? { ...check.window, label: "days 2 and 3: scored" } : undefined} doses={check.doses} />
            <dl className="outs outs--three">
              <div className="out"><dt>Time in range, days 2–3</dt><dd><b>{check.percent}</b> <span>%</span></dd><dd className="out__by">by your <code>level_after_tablet()</code></dd></div>
              <div className="out"><dt>Highest</dt><dd><b>{fmt(check.peak)}</b> <span>mg/L</span></dd></div>
              <div className="out"><dt>Lowest</dt><dd><b>{fmt(check.lowest)}</b> <span>mg/L</span></dd></div>
            </dl>
            {!same && <p className="muted">You changed the plan. Check it again.</p>}
          </>
        )}
        {!check && <p className="muted tool__empty">Choose a plan, then <b>Check with my tool</b> to see it on a chart.</p>}
        {sent && (
          <div className="sent rise">
            <div>
              <p className="sent__label">Your plan, sent</p>
              <p className="sent__plan">{tablets[sent.kind].label}, {sent.dose} mg every {sent.every} h</p>
            </div>
            <div className="sent__score">
              <Stars count={sent.stars} />
              <p><b>{sent.percent}%</b> of days 2–3 in range</p>
            </div>
          </div>
        )}
        {me.challenge.revealed && me.challenge.board && (
          <div className="board">
            <h3>Leaderboard{me.challenge.rank ? ` · you are number ${me.challenge.rank} of ${me.challenge.entries}` : ""}</h3>
            <ol>
              {me.challenge.board.map((row) => (
                <li key={row.id} className={row.id === me.me.id ? "board__me" : ""}>
                  <span className="board__rank">{row.rank}</span>
                  <span className="board__name">{row.name}</span>
                  <span className="board__plan">{tablets[row.kind].label}, {row.dose} mg every {row.every} h</span>
                  <span className="board__score">{row.percent}%</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </div>
  );
}

/** Every number the tool starts from, next to the published value and its source. */
export function Sources({ course }: { course: Course }) {
  return (
    <details className="sources">
      <summary>Where these numbers come from, and how to check them</summary>
      <table className="table sources__table">
        <thead><tr><th>What</th><th>In this tool</th><th>Published</th><th>Source</th></tr></thead>
        <tbody>
          {course.tool.checks.map((row) => (
            <tr key={row.what}>
              <td>{row.what}</td><td>{row.ours}</td><td>{row.published}</td>
              <td><a href={row.url} target="_blank" rel="noreferrer">{row.source}</a></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">{course.tool.checks_note}</p>
    </details>
  );
}
