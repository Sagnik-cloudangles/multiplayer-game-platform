import React from "react";
import { Link, useNavigate } from "react-router-dom";

export function LandingPage() {
  const nav = useNavigate();

  return (
    <div className="col" style={{ gap: 16 }}>
      <div className="card glow hero">
        <div className="col" style={{ gap: 12 }}>
          <div className="pill good">Multiplayer · Fastify + Socket.IO</div>
          <h1 className="heroTitle">
            Game Platform.
            <br />
            Play in lobbies with friends.
          </h1>
          <p className="heroSub">
            Create a lobby, invite friends with a code, chat, spectate, and start a match.
          </p>

          <div className="row" style={{ flexWrap: "wrap", marginTop: 6 }}>
            <span className="pill">
              Lobby size: <span className="kbd">max 4</span>
            </span>
            <span className="pill">
              Realtime: <span className="kbd">WebSocket</span>
            </span>
            <span className="pill">
              UI: <span className="kbd">React + TS</span>
            </span>
          </div>
        </div>

        <div className="card" style={{ borderColor: "color-mix(in srgb, var(--accent), var(--border) 40%)" }}>
          <div className="col" style={{ gap: 12 }}>
            <div>
              <div className="sectionTitle">Get started</div>
              <div className="muted" style={{ marginTop: 6 }}>
                Sign in to enable multiplayer actions, then hit Play.
              </div>
            </div>

            <div className="row" style={{ flexWrap: "wrap" }}>
              <button className="primary" onClick={() => nav("/play")}>
                Play
              </button>
              <span className="muted">or</span>
              <Link className="pill" to="/auth">
                Account
              </Link>
            </div>

            <div className="muted" style={{ fontSize: 13, lineHeight: 1.45 }}>
              If you’re not signed in, you’ll be redirected to <span className="kbd">/auth</span>.
            </div>
          </div>
        </div>
      </div>

      <div className="grid">
        <div className="card hover span8">
          <div className="sectionTitle">Games</div>
          <div className="grid" style={{ marginTop: 10 }}>
            {[
              { title: "Chess", meta: ["2 players", "validated moves"] },
              { title: "Checkers", meta: ["2 players", "forced captures"] },
              { title: "Poker", meta: ["2 players", "hidden cards"] },
              { title: "Ludo", meta: ["2–4 players", "dice"] },
              { title: "Snakes & Ladders", meta: ["2–4 players", "dice"] },
              { title: "Tetris", meta: ["real-time", "tick loop"] },
            ].map((g) => (
              <div key={g.title} className="card hover span4 gameCard" style={{ padding: 14 }}>
                <div className="gameCardTitle">{g.title}</div>
                <div className="gameCardMeta">
                  {g.meta.map((m) => (
                    <span key={m} className="pill">
                      {m}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card hover span4">
          <div className="sectionTitle">How it works</div>
          <div className="col" style={{ marginTop: 10, gap: 10 }}>
            <div className="pill">Sign in</div>
            <div className="pill">Create / join lobby</div>
            <div className="pill">Pick game + ready</div>
            <div className="pill">Start + play</div>
          </div>
        </div>
      </div>
    </div>
  );
}

