import { useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api, ApiError } from "../api/client";
import { useTitle } from "../lib/hooks";
import { ArrowRight, Logo, Ring, Spinner } from "../ui/bits";

export default function Login() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  useTitle("Instructor sign-in");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setProblem(null);
    try {
      await api("/api/admin/login", { body: { email: email.trim(), password } });
      const next = params.get("next");
      navigate(next && next.startsWith("/admin") ? next : "/admin", { replace: true });
    } catch (error) {
      setProblem(error instanceof ApiError ? error.message : "That did not work. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="signin">
      <Ring className="signin__ring" stroke="#33c5f4" width={9} />
      <form className="signin__card" onSubmit={(event) => void submit(event)}>
        <Logo className="signin__logo" />
        <h1 className="display display--small">Instructor sign-in</h1>
        <p className="muted">Run a workshop session: open each part, see who needs help, show results on the big screen.</p>
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" className="input" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <input id="password" className="input" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
        </div>
        {problem && <p className="form-error" role="alert">{problem}</p>}
        <button type="submit" className="btn btn--primary btn--xl" disabled={busy}>{busy ? <Spinner /> : null} Sign in <ArrowRight /></button>
      </form>
    </div>
  );
}
