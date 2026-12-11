/** The instructor's list of sessions: make one, open its control room. */

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, ApiError } from "../api/client";
import type { SessionSummary } from "../api/types";
import { useTitle } from "../lib/hooks";
import { ArrowRight, Logo, Spinner, plural } from "../ui/bits";
import { PART_NAMES, useAdmin } from "./shared";

export default function Sessions() {
  const admin = useAdmin();
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<SessionSummary[] | null>(null);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  useTitle("Sessions");

  const load = useCallback(() => {
    api<{ sessions: SessionSummary[] }>("/api/admin/sessions").then((found) => setSessions(found.sessions)).catch(() => setSessions([]));
  }, []);
  useEffect(() => { if (admin) load(); }, [admin, load]);

  const create = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) { setProblem("Give the session a name, such as the class and the date."); return; }
    setBusy(true);
    setProblem(null);
    try {
      const made = await api<SessionSummary>("/api/admin/sessions", { body: { title: title.trim() } });
      navigate(`/admin/s/${made.id}`);
    } catch (error) {
      setProblem(error instanceof ApiError ? error.message : "That did not work.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (session: SessionSummary) => {
    if (!window.confirm(`Delete "${session.title}" and everything its ${plural(session.joined, "student")} did? This cannot be undone.`)) return;
    await api(`/api/admin/sessions/${session.id}`, { method: "DELETE" }).catch(() => {});
    load();
  };

  const signOut = async () => {
    await api("/api/admin/logout", { body: {} }).catch(() => {});
    navigate("/admin/login", { replace: true });
  };

  if (!admin) return <div className="page-loading" aria-busy="true"><Spinner size={22} /></div>;
  return (
    <div className="admin">
      <header className="admin-bar">
        <Logo light className="admin-bar__logo" />
        <span className="admin-bar__rule" aria-hidden="true" />
        <span className="admin-bar__title">Workshop sessions</span>
        <div className="admin-bar__end">
          <span className="admin-bar__who">{admin.name}</span>
          <button type="button" className="btn btn--on-dark btn--sm" onClick={() => void signOut()}>Sign out</button>
        </div>
      </header>
      <main className="sessions">
        <form className="card sessions__new" onSubmit={(event) => void create(event)}>
          <h1 className="display display--small">New session</h1>
          <p className="muted">Each session gets its own six-letter code. Students join with it and their name.</p>
          <div className="sessions__new-row">
            <label htmlFor="title" className="sr-only">Session name</label>
            <input id="title" className="input" placeholder="Mahindra University · PK lab · 18 Dec" value={title}
                   onChange={(event) => setTitle(event.target.value.slice(0, 120))} />
            <button type="submit" className="btn btn--primary btn--lg" disabled={busy}>{busy ? <Spinner /> : null} Create <ArrowRight /></button>
          </div>
          {problem && <p className="form-error" role="alert">{problem}</p>}
        </form>

        <section className="card">
          <h2 className="card__title">Your sessions</h2>
          {sessions === null && <p className="muted"><Spinner /> Loading</p>}
          {sessions?.length === 0 && <p className="muted">None yet. Create one above; you can rehearse with it, then delete it.</p>}
          {sessions && sessions.length > 0 && (
            <table className="table table--sessions">
              <thead><tr><th>Session</th><th>Code</th><th>Students</th><th>Where it is</th><th /></tr></thead>
              <tbody>
                {sessions.map((session) => (
                  <tr key={session.id}>
                    <td><Link to={`/admin/s/${session.id}`} className="strong-link">{session.title}</Link>
                      <div className="muted small">{new Date(session.created_at * 1000).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</div></td>
                    <td><code className="code-tag">{session.code}</code></td>
                    <td>{session.joined}</td>
                    <td>{session.ended_at ? "Ended" : PART_NAMES[session.part] ?? ""}</td>
                    <td className="table__actions">
                      <Link to={`/admin/s/${session.id}`} className="btn btn--ghost btn--sm">Open</Link>
                      <button type="button" className="btn btn--quiet btn--sm" onClick={() => void remove(session)}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </main>
    </div>
  );
}
