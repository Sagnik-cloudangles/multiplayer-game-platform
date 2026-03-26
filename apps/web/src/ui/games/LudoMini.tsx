import React from "react";

function tokenColor(id: string) {
  if (id === "red") return "#d14a2f";
  if (id === "green") return "#1aa06b";
  if (id === "yellow") return "#f0b83e";
  if (id === "blue") return "#2b6fe3";
  return "#93a4b8";
}

export function LudoMini({ state, onRoll, onMove }: { state: any; onRoll: () => void; onMove: (tokenId: string) => void }) {
  const players = state?.players ?? [];
  const tokens = state?.tokens ?? [];
  const movable = new Set<string>(state?.movableTokenIds ?? []);

  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div>
          <div style={{ fontWeight: 700 }}>Ludo</div>
          <div className="muted">Phase: {state?.phase} • Turn: {state?.turnPlayerId}</div>
        </div>
        <div>
          <button className="primary" onClick={onRoll} disabled={state?.phase !== "roll"}>
            Roll
          </button>
        </div>
      </div>

      <div>{state?.message}</div>

      <div className="row" style={{ gap: 12, alignItems: "stretch" }}>
        {players.map((p: any) => (
          <div key={p.id} className="card" style={{ flex: 1 }}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <span>
                <span style={{ width: 10, height: 10, borderRadius: 999, background: tokenColor(p.color), display: "inline-block", marginRight: 8 }} />
                <strong>{p.name}</strong>
              </span>
              <span className="muted">finished: {p.finished}</span>
            </div>
            <div className="row" style={{ marginTop: 8, flexWrap: "wrap" }}>
              {tokens
                .filter((t: any) => t.owner === p.id)
                .map((t: any) => (
                  <button
                    key={t.id}
                    onClick={() => onMove(t.id)}
                    disabled={!movable.has(t.id)}
                    className={movable.has(t.id) ? "primary" : ""}
                    title={`state=${t.state} track=${t.trackIndex} home=${t.homeIndex}`}
                  >
                    {t.state === "yard" ? "Y" : t.state === "track" ? `T${t.trackIndex}` : t.state === "home" ? `H${t.homeIndex}` : "F"}
                  </button>
                ))}
            </div>
          </div>
        ))}
      </div>

      <div className="muted">MVP: token buttons (highlighted = legal to move). Full board UI comes later.</div>
    </div>
  );
}

