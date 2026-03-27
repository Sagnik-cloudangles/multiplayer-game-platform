import React from "react";
import { xy } from "./common";

const PIECE: Record<string, string> = {
  wM: "⛀",
  wK: "⛁",
  bM: "⛂",
  bK: "⛃",
};

export function CheckersBoard({ state, onMove }: { state: any; onMove: (m: any) => void }) {
  const [selected, setSelected] = React.useState<number | null>(null);
  const legalMoves: Array<{ path: number[]; capture: boolean }> = state?.legalMoves ?? [];
  const fromMoves = selected == null ? [] : legalMoves.filter((m) => m.path[0] === selected);
  const dests = new Map<number, any>();
  for (const m of fromMoves) dests.set(m.path[m.path.length - 1]!, m);

  return (
    <div className="row" style={{ gap: 16, alignItems: "flex-start" }}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(8, 44px)",
          gridTemplateRows: "repeat(8, 44px)",
          border: "1px solid var(--border)",
          borderRadius: 12,
          overflow: "hidden",
        }}
      >
        {Array.from({ length: 64 }, (_, i) => i).map((i) => {
          const { x, y } = xy(i);
          const isLight = (x + y) % 2 === 0;
          const p = state?.board?.[i] ?? null;
          const isSel = selected === i;
          const isTarget = dests.has(i);
          return (
            <button
              key={i}
              onClick={() => {
                if (selected == null) return setSelected(i);
                if (selected === i) return setSelected(null);
                const mv = dests.get(i);
                if (mv) {
                  onMove(mv);
                  setSelected(null);
                } else {
                  setSelected(i);
                }
              }}
              style={{
                width: 44,
                height: 44,
                padding: 0,
                borderRadius: 0,
                border: "none",
                background: isSel
                  ? "color-mix(in srgb, var(--accent), black 65%)"
                  : isTarget
                    ? "color-mix(in srgb, var(--accent), black 80%)"
                    : isLight
                      ? "#1a2430"
                      : "#0f1620",
                fontSize: 22,
              }}
            >
              {p ? PIECE[p] ?? p : ""}
            </button>
          );
        })}
      </div>

      <div className="col" style={{ minWidth: 260 }}>
        <div style={{ fontWeight: 700 }}>Checkers</div>
        <div className="muted">Turn: {state?.turn}</div>
        <div>{state?.status}</div>
        <div className="muted">Click a piece then a highlighted destination to move.</div>
      </div>
    </div>
  );
}
