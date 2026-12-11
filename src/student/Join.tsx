/** The first screen a student sees: the code and their name. The code is
 *  filled in when they come from the QR code (/j/K7QM4P). */

import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, ApiError, readPass, savePass } from "../api/client";
import type { Joined } from "../api/types";
import { useTitle } from "../lib/hooks";
import { ArrowRight, Logo, Ring, Spinner } from "../ui/bits";

const cleanCode = (raw: string) => raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);

export function Join() {
  const navigate = useNavigate();
  const params = useParams();
  const fromLink = cleanCode(params.code ?? "");
  const [code, setCode] = useState(fromLink);
  const [name, setName] = useState("");
  const [found, setFound] = useState<{ title: string; instructor: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ field: "code" | "name" | null; text: string } | null>(null);
  const [taken, setTaken] = useState(false);
  useTitle("Join");

  // Already in this session on this device: carry on.
  useEffect(() => {
    const pass = readPass();
    if (pass && (!fromLink || pass.code === fromLink)) navigate("/session", { replace: true });
  }, [fromLink, navigate]);

  // Show the session's name as soon as the code is whole.
  useEffect(() => {
    setFound(null);
    if (code.length !== 6) return;
    const controller = new AbortController();
    api<{ title: string; instructor: string | null }>(`/api/join/${code}`, { signal: controller.signal })
      .then(setFound)
      .catch(() => {});
    return () => controller.abort();
  }, [code]);

  const join = async (resume = false) => {
    setBusy(true);
    setProblem(null);
    try {
      const joined = await api<Joined>("/api/join", { body: { code, name, resume } });
      savePass({ token: joined.token, code, name: joined.me.name, id: joined.me.id });
      navigate("/session", { replace: true });
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) setTaken(true);
      else {
        const field = error instanceof ApiError && (error.data.field === "code" || error.data.field === "name") ? error.data.field : null;
        setProblem({ field, text: error instanceof Error ? error.message : "That did not work. Try again." });
      }
    } finally {
      setBusy(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (code.length < 6) { setProblem({ field: "code", text: "The code has six letters and numbers. It is on the big screen." }); return; }
    if (!name.trim()) { setProblem({ field: "name", text: "Type your name." }); return; }
    void join(false);
  };

  return (
    <div className="join">
      <Ring className="join__ring" />
      <div className="join__inner">
        <div className="join__top">
          <Logo className="join__logo" />
          <span className="eyebrow">Workshop</span>
        </div>

        <div className="join__intro">
          <p className="kicker">{found?.title ?? "Hakase Workshop"}</p>
          <h1 className="display">Build your own PK tool</h1>
          <p className="lede">Write a small drug-level calculator in Python, one line at a time. No experience needed.</p>
        </div>

        {taken ? (
          <div className="join__taken" role="alert">
            <p className="join__taken-title">Someone called {name.trim()} has already joined.</p>
            <p>If that is you on another device, carry on here. Your work comes with you.</p>
            <div className="join__taken-actions">
              <button type="button" className="btn btn--primary btn--lg" disabled={busy} onClick={() => void join(true)}>
                {busy ? <Spinner /> : null} Yes, that is me
              </button>
              <button type="button" className="btn btn--ghost btn--lg" onClick={() => { setTaken(false); setName(""); }}>
                Use another name
              </button>
            </div>
          </div>
        ) : (
          <form className="join__form" onSubmit={submit} noValidate>
            <div className="field">
              <label htmlFor="code">Session code</label>
              <input
                id="code"
                className={`input input--code ${problem?.field === "code" ? "input--bad" : ""}`}
                value={code}
                onChange={(event) => { setCode(cleanCode(event.target.value)); setProblem(null); }}
                inputMode="text"
                autoCapitalize="characters"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                maxLength={8}
                aria-describedby="code-help"
                aria-invalid={problem?.field === "code"}
              />
              <span id="code-help" className="help">{fromLink ? "Filled in from the QR code" : "On the big screen"}</span>
            </div>
            <div className="field">
              <label htmlFor="name">Your name</label>
              <input
                id="name"
                className={`input input--name ${problem?.field === "name" ? "input--bad" : ""}`}
                value={name}
                onChange={(event) => { setName(event.target.value.slice(0, 40)); setProblem(null); }}
                autoComplete="name"
                maxLength={40}
                aria-describedby="name-help"
                aria-invalid={problem?.field === "name"}
              />
              <span id="name-help" className="help">Your instructor sees this name</span>
            </div>
            {problem && <p className="form-error" role="alert">{problem.text}</p>}
            <button type="submit" className="btn btn--primary btn--xl" disabled={busy}>
              {busy ? <Spinner /> : null} Join the session <ArrowRight size={18} />
            </button>
          </form>
        )}

        <div className="join__foot">
          <span>No account needed</span>
          <span>{found?.instructor ? `Instructor: ${found.instructor}` : "Hakase AI"}</span>
        </div>
      </div>
    </div>
  );
}
