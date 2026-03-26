import React from "react";

function cellNumber(x: number, y: number) {
  // y=0 is bottom row
  const row = y;
  const base = row * 10;
  const col = row % 2 === 0 ? x : 9 - x;
  return base + col + 1;
}

function xyOf(n: number) {
  // n: 1..100, 0 means start
  if (n <= 0) return null;
  const idx = n - 1;
  const y = Math.floor(idx / 10);
  const pos = idx % 10;
  const x = y % 2 === 0 ? pos : 9 - pos;
  return { x, y };
}

export function SnakeBoard({ state }: { state: any }) {
  const players = state?.players ?? [];
  const jumps = new Map<number, number>((state?.jumps ?? []).map((j: any) => [j.from, j.to]));

  return (
    <div className="row" style={{ gap: 16, alignItems: "flex-start" }}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(10, 38px)",
          gridTemplateRows: "repeat(10, 38px)",
          border: "1px solid var(--border)",
          borderRadius: 12,
          overflow: "hidden",
        }}
      >
        {Array.from({ length: 100 }, (_, i) => i).map((i) => {
          const x = i % 10;
          const y = 9 - Math.floor(i / 10); // render top->bottom
          const n = cellNumber(x, y);
          const jumpTo = jumps.get(n);
          const here = players.filter((p: any) => p.pos === n);
          const bg = (x + y) % 2 === 0 ? "#0f1620" : "#1a2430";
          return (
            <div
              key={i}
              style={{
                width: 38,
                height: 38,
                background: bg,
                position: "relative",
                outline: "1px solid color-mix(in srgb, var(--border), black 35%)",
                padding: 4,
                fontSize: 10,
                color: "var(--muted)",
              }}
              title={jumpTo ? `${n} → ${jumpTo}` : String(n)}
            >
              <div style={{ position: "absolute", top: 4, left: 6 }}>{n}</div>
              {jumpTo ? (
                <div style={{ position: "absolute", bottom: 4, left: 6, fontSize: 10, color: jumpTo > n ? "#38d18a" : "#ff5571" }}>
                  →{jumpTo}
                </div>
              ) : null}
              <div style={{ position: "absolute", right: 4, bottom: 4, display: "flex", gap: 2 }}>
                {here.map((p: any) => (
                  <span key={p.id} title={p.name} style={{ width: 8, height: 8, borderRadius: 999, background: tokenColor(p.color), display: "inline-block" }} />
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="col" style={{ minWidth: 260 }}>
        <div style={{ fontWeight: 700 }}>Snakes & Ladders</div>
        <div className="muted">Turn: {state?.turnPlayerId ?? "—"}</div>
        <div>{state?.message}</div>
        <div className="card">
          {players.map((p: any) => (
            <div key={p.id} className="row" style={{ justifyContent: "space-between" }}>
              <span>
                <span style={{ width: 10, height: 10, borderRadius: 999, background: tokenColor(p.color), display: "inline-block", marginRight: 8 }} />
                {p.name}
              </span>
              <span className="muted">{p.pos}</span>
            </div>
          ))}
        </div>
        <div className="muted">Use Roll to play. Tokens are dots in cells.</div>
      </div>
    </div>
  );
}

function tokenColor(id: string) {
  if (id === "red") return "#d14a2f";
  if (id === "green") return "#1aa06b";
  if (id === "yellow") return "#f0b83e";
  if (id === "blue") return "#2b6fe3";
  return "#93a4b8";
}

