import React from "react";
import { xy, idx } from "./common";

const PIECE: Record<string, string> = {
  wK: "♔",
  wQ: "♕",
  wR: "♖",
  wB: "♗",
  wN: "♘",
  wP: "♙",
  bK: "♚",
  bQ: "♛",
  bR: "♜",
  bB: "♝",
  bN: "♞",
  bP: "♟",
};

export function ChessBoard({ state, onMove }: { state: any; onMove: (m: { from: number; to: number }) => void }) {
  const [selected, setSelected] = React.useState<number | null>(null);

  const legalMoves: Array<{ from: number; to: number; promotion?: string }> = state?.legalMoves ?? [];
  const fromMoves = selected == null ? [] : legalMoves.filter((m) => m.from === selected);
  const targets = new Set(fromMoves.map((m) => m.to));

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
          const isTarget = targets.has(i);
          return (
            <button
              key={i}
              onClick={() => {
                if (selected == null) {
                  setSelected(i);
                  return;
                }
                if (selected === i) {
                  setSelected(null);
                  return;
                }
                if (targets.has(i)) {
                  onMove({ from: selected, to: i });
                  setSelected(null);
                  return;
                }
                setSelected(i);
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
                fontSize: 24,
                lineHeight: "44px",
              }}
              title={`${x},${y}`}
            >
              {p ? PIECE[p] ?? p : ""}
            </button>
          );
        })}
      </div>

      <div className="col" style={{ minWidth: 260 }}>
        <div style={{ fontWeight: 700 }}>Chess</div>
        <div className="muted">Turn: {state?.turn}</div>
        <div>{state?.status}</div>
        {state?.pendingPromotion ? (
          <div className="card">
            <div style={{ fontWeight: 700, marginBottom: 8 }}>Promotion</div>
            <div className="row">
              {(["Q", "R", "B", "N"] as const).map((t) => (
                <button key={t} className="primary" onClick={() => (onMove as any)({ promote: t })}>
                  {t}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        <div className="muted">Click a piece then a highlighted square to move.</div>
      </div>
    </div>
  );
}
