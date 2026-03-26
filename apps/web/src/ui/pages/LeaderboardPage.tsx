import React from "react";
import { Link } from "react-router-dom";

type GameId = "chess" | "checkers" | "ludo" | "snake" | "tetris" | "poker";

export function LeaderboardPage() {
  const [gameId, setGameId] = React.useState<GameId>("chess");
  const [rows, setRows] = React.useState<any[]>([]);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    setError(null);
    fetch(`/api/leaderboard/${gameId}?limit=25`)
      .then((r) => r.json())
      .then((j) => {
        if (cancelled) return;
        if (!j.ok) {
          setError(j.error ?? "Failed to load leaderboard");
          setRows([]);
          return;
        }
        setRows(j.rows ?? []);
      })
      .catch((e) => {
        if (cancelled) return;
        setError(String(e));
      });
    return () => {
      cancelled = true;
    };
  }, [gameId]);

  return (
    <div className="col">
      <div className="card col">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div>
            <div style={{ fontWeight: 800 }}>Leaderboard</div>
            <div className="muted">Requires Postgres (`DATABASE_URL`) enabled on server.</div>
          </div>
          <div className="row">
            <Link to="/">Home</Link>
          </div>
        </div>

        <div className="row" style={{ alignItems: "center" }}>
          <div className="muted">Game:</div>
          <select value={gameId} onChange={(e) => setGameId(e.target.value as GameId)}>
            <option value="chess">Chess</option>
            <option value="checkers">Checkers</option>
            <option value="poker">Poker</option>
            <option value="ludo">Ludo</option>
            <option value="snake">Snakes & Ladders</option>
            <option value="tetris">Tetris</option>
          </select>
        </div>

        {error ? <div className="card" style={{ borderColor: "#7f1d1d" }}>{error}</div> : null}

        <div className="card" style={{ overflow: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>#</th>
                <th style={{ textAlign: "left", padding: 8 }}>Player</th>
                <th style={{ textAlign: "right", padding: 8 }}>Rating</th>
                <th style={{ textAlign: "right", padding: 8 }}>μ</th>
                <th style={{ textAlign: "right", padding: 8 }}>σ</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.userId ?? i} style={{ borderTop: "1px solid var(--border)" }}>
                  <td style={{ padding: 8 }} className="muted">
                    {i + 1}
                  </td>
                  <td style={{ padding: 8 }}>{r.name ?? r.userId}</td>
                  <td style={{ padding: 8, textAlign: "right" }}>{Number(r.rating ?? 0).toFixed(2)}</td>
                  <td style={{ padding: 8, textAlign: "right" }}>{Number(r.mu ?? 0).toFixed(2)}</td>
                  <td style={{ padding: 8, textAlign: "right" }}>{Number(r.sigma ?? 0).toFixed(2)}</td>
                </tr>
              ))}
              {!rows.length ? (
                <tr>
                  <td colSpan={5} style={{ padding: 12 }} className="muted">
                    No data yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

