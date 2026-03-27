import React from "react";

function cardLabel(c: any) {
  if (!c) return "?";
  const r = c.rank;
  const rs = r === 14 ? "A" : r === 13 ? "K" : r === 12 ? "Q" : r === 11 ? "J" : String(r);
  return rs + c.suit;
}

export function PokerTable({ state }: { state: any }) {
  const players = state?.players ?? [];
  const board = state?.board ?? [];

  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div>
          <div style={{ fontWeight: 700 }}>Poker (Heads-up)</div>
          <div className="muted">
            Street: {state?.street} • Pot: {state?.pot?.total}
          </div>
        </div>
        <div className="muted">{state?.ui?.status}</div>
      </div>

      <div className="card">
        <div className="muted">Board</div>
        <div className="row" style={{ flexWrap: "wrap", marginTop: 6 }}>
          {board.map((c: any, i: number) => (
            <span key={i} style={{ padding: "6px 8px", border: "1px solid var(--border)", borderRadius: 10, background: "#0b0f14" }}>
              {cardLabel(c)}
            </span>
          ))}
          {!board.length ? <span className="muted">(no cards)</span> : null}
        </div>
      </div>

      <div className="row" style={{ gap: 12, alignItems: "stretch" }}>
        {players.map((p: any) => (
          <div key={p.id} className="card" style={{ flex: 1 }}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <strong>{p.name}</strong>
              <span className="muted">{p.folded ? "folded" : p.allIn ? "all-in" : ""}</span>
            </div>
            <div className="muted">Stack: {p.stack} • Bet: {p.bet}</div>
            <div className="row" style={{ marginTop: 8, flexWrap: "wrap" }}>
              {(p.hole ?? []).length ? (
                p.hole.map((c: any, i: number) => (
                  <span key={i} style={{ padding: "6px 8px", border: "1px solid var(--border)", borderRadius: 10, background: "#0b0f14" }}>
                    {cardLabel(c)}
                  </span>
                ))
              ) : (
                <span className="muted">(hole hidden)</span>
              )}
            </div>
          </div>
        ))}
      </div>

      {state?.lastShowdown ? (
        <div className="card">
          <div style={{ fontWeight: 700 }}>Showdown</div>
          <div className="muted">{state.lastShowdown.result}</div>
          <pre style={{ whiteSpace: "pre-wrap" }}>{JSON.stringify(state.lastShowdown, null, 2)}</pre>
        </div>
      ) : null}
    </div>
  );
}

