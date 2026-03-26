import React from "react";
import { useNavigate } from "react-router-dom";
import { emitWithAck, getSocket, waitForConnect } from "../ws";

export function HomePage() {
  const nav = useNavigate();
  const [name, setName] = React.useState(() => localStorage.getItem("name") ?? "Guest");
  const [code, setCode] = React.useState("");
  const [status, setStatus] = React.useState<string>("");
  const [creating, setCreating] = React.useState(false);
  const [joining, setJoining] = React.useState(false);

  const inviteCode = code.trim().toUpperCase();
  const canJoin = inviteCode.length >= 4 && !creating && !joining;
  const canCreate = !creating && !joining;

  function persistName(n: string) {
    setName(n);
    localStorage.setItem("name", n);
  }

  async function createLobby() {
    try {
      setCreating(true);
      setStatus("");
      const s = getSocket(name);
      await waitForConnect(s);
      const res = await emitWithAck<any>(s, "lobby.create", { gameId: null });
      if (!res.ok) return setStatus(res.error ?? "Failed to create lobby");
      nav(`/lobby/${res.lobby.id}`);
    } catch (e: any) {
      setStatus(e?.message ?? "Failed to connect to server");
    } finally {
      setCreating(false);
    }
  }

  async function joinLobby() {
    try {
      setJoining(true);
      setStatus("");
      const s = getSocket(name);
      await waitForConnect(s);
      const res = await emitWithAck<any>(s, "lobby.join", { code: inviteCode });
      if (!res.ok) return setStatus(res.error ?? "Failed to join lobby");
      nav(`/lobby/${res.lobby.id}`);
    } catch (e: any) {
      setStatus(e?.message ?? "Failed to connect to server");
    } finally {
      setJoining(false);
    }
  }

  return (
    <div className="col" style={{ gap: 16 }}>
      <div className="card glow hero">
        <div className="col" style={{ gap: 12 }}>
          <div className="pill good">Server-authoritative multiplayer · Socket.IO</div>
          <h1 className="heroTitle">
            Play together.
            <br />
            Chat, spectate, and climb the leaderboard.
          </h1>
          <p className="heroSub">
            A modern multiplayer game platform: lobbies (max 4), real-time gameplay, spectators with enforced permissions, and a foundation for
            persistence + rankings.
          </p>

          <div className="row" style={{ flexWrap: "wrap", marginTop: 6 }}>
            <span className="pill">Lobby size: <span className="kbd">max 4</span></span>
            <span className="pill">Spectators: <span className="kbd">watch-only</span></span>
            <span className="pill">Realtime: <span className="kbd">WS</span></span>
            <span className="pill">UI: <span className="kbd">React + TS</span></span>
          </div>
        </div>

        <div className="card" style={{ borderColor: "color-mix(in srgb, var(--accent), var(--border) 40%)" }}>
          <div className="col" style={{ gap: 12 }}>
            <div>
              <div className="sectionTitle">Get started</div>
              <div className="muted" style={{ marginTop: 6 }}>
                Pick a display name (stored locally). Create a lobby or join with an invite code.
              </div>
            </div>

            <div>
              <div className="muted" style={{ marginBottom: 6 }}>Display name</div>
              <input value={name} onChange={(e) => persistName(e.target.value)} placeholder="Guest" />
              <div className="muted" style={{ marginTop: 6, fontSize: 13, lineHeight: 1.45 }}>
                Tip: create an account on the <span className="kbd">Account</span> page to store a token in
                <span className="kbd">localStorage</span>.
              </div>
            </div>

            <div className="row" style={{ flexWrap: "wrap" }}>
              <button className="primary" onClick={createLobby} disabled={!canCreate}>
                {creating ? "Creating…" : "Create Lobby"}
              </button>

              <span className="muted">or</span>

              <input
                placeholder="Invite code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                style={{ minWidth: 180 }}
                onKeyDown={(e) => e.key === "Enter" && canJoin && joinLobby()}
                aria-label="Invite code"
              />

              <button onClick={joinLobby} disabled={!canJoin}>
                {joining ? "Joining…" : "Join"}
              </button>

              {inviteCode ? <span className="pill">Code: <span className="kbd">{inviteCode}</span></span> : null}
            </div>

            {status ? <div style={{ color: "var(--danger)" }}>{status}</div> : null}
          </div>
        </div>
      </div>

      <div className="grid">
        <div className="card hover span8">
          <div className="sectionTitle">Games</div>
          <div className="grid" style={{ marginTop: 10 }}>
            {[
              { id: "chess", title: "Chess", meta: ["2 players", "moves validated", "spectate"] },
              { id: "checkers", title: "Checkers", meta: ["2 players", "forced captures", "spectate"] },
              { id: "poker", title: "Poker", meta: ["2 players", "hidden cards", "actions"] },
              { id: "ludo", title: "Ludo", meta: ["2–4 players", "dice", "captures"] },
              { id: "snake", title: "Snakes & Ladders", meta: ["2–4 players", "dice", "jumps"] },
              { id: "tetris", title: "Tetris", meta: ["real-time", "tick loop", "watch"] },
            ].map((g) => (
              <div key={g.id} className="card hover span4 gameCard" style={{ padding: 14 }}>
                <div className="gameCardTitle">{g.title}</div>
                <div className="gameCardMeta">
                  {g.meta.map((m) => (
                    <span key={m} className="pill">
                      {m}
                    </span>
                  ))}
                </div>
                <div className="muted" style={{ marginTop: 2 }}>
                  Start a lobby → select {g.title} → ready up → start.
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card hover span4">
          <div className="sectionTitle">Features</div>
          <div className="col" style={{ marginTop: 10, gap: 10 }}>
            <div className="pill">Lobby system (codes, max 4)</div>
            <div className="pill">In-lobby chat + history on rejoin</div>
            <div className="pill">Spectator mode (server enforced)</div>
            <div className="pill">Sequence sync + resync on desync</div>
            <div className="pill">Rate limits (MVP)</div>
            <div className="pill">Leaderboard page (DB-backed)</div>
          </div>
        </div>

        <div className="card hover span12">
          <div className="sectionTitle">Is the app fully ready?</div>
          <div className="muted" style={{ marginTop: 10, lineHeight: 1.55 }}>
            Multiplayer gameplay + lobbies + chat + spectators + basic leaderboard UI are ready.
            Persistence is partially wired: lobbies/chat can use Prisma when <span className="kbd">DATABASE_URL</span> is set; match result persistence is best-effort.
            Ratings updates (writing true skill/elo after each match) are not fully implemented yet.
          </div>
        </div>
      </div>
    </div>
  );
}
