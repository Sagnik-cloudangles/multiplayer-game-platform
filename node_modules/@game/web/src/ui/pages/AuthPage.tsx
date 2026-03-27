import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";

export function AuthPage() {
  const auth = useAuth();
  const nav = useNavigate();
  const loc = useLocation();

  const [mode, setMode] = React.useState<"login" | "signup">("login");
  const [email, setEmail] = React.useState("");
  const [name, setName] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [status, setStatus] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (auth.isAuthenticated) {
      nav("/play", { replace: true });
    }
  }, [auth.isAuthenticated, nav]);

  async function submit() {
    setStatus(null);
    const url = mode === "login" ? "/api/auth/login" : "/api/auth/signup";
    const body: any = { email, password };
    if (mode === "signup") body.name = name || "Player";

    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => null);
    if (!json?.ok) {
      setStatus(json?.error ?? "Auth failed");
      return;
    }

    if (json?.token && json?.user?.id && json?.user?.email) {
      auth.login(json.token, { id: json.user.id, name: json.user.name ?? "Player", email: json.user.email });
      const from = (loc.state as any)?.from as string | undefined;
      nav(from || "/play", { replace: true });
      return;
    }

    setStatus("Auth succeeded but response was incomplete");
  }

  return (
    <div className="col">
      <div className="card glow col" style={{ maxWidth: 560, margin: "0 auto" }}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div>
            <div style={{ fontWeight: 900, fontSize: 20 }}>Account</div>
            <div className="muted">Email + password (JWT).</div>
          </div>
          <div className="row">
            <button className={mode === "login" ? "primary" : ""} onClick={() => setMode("login")}>Login</button>
            <button className={mode === "signup" ? "primary" : ""} onClick={() => setMode("signup")}>Sign up</button>
          </div>
        </div>

        <div className="col">
          <div className="muted">Email</div>
          <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        </div>

        {mode === "signup" ? (
          <div className="col">
            <div className="muted">Display name</div>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Player" />
          </div>
        ) : null}

        <div className="col">
          <div className="muted">Password</div>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
        </div>

        <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap" }}>
          <button className="primary" onClick={submit}>Continue</button>
          <div className="muted">Token stored in localStorage (MVP). Cookies later.</div>
        </div>

        {status ? <div className={status === "Logged in." ? "muted" : ""} style={{ color: status === "Logged in." ? "var(--good)" : "var(--danger)" }}>{status}</div> : null}
      </div>
    </div>
  );
}
