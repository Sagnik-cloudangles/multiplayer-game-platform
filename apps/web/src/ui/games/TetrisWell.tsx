import React from "react";

const COLORS: Record<string, string> = {
  I: "#4aa3ff",
  O: "#f0b83e",
  T: "#b57bff",
  S: "#38d18a",
  Z: "#ff5571",
  J: "#3b6eff",
  L: "#ff9f43",
};

export function TetrisWell({ state }: { state: any }) {
  const W = state?.W ?? 10;
  const H = state?.H ?? 20;
  const hidden = state?.hidden ?? 2;
  const cell = 18;
  const grid = state?.grid ?? [];
  const active = state?.active;

  // compose visible grid with active piece
  const visible = [] as Array<Array<string | 0>>;
  for (let y = hidden; y < hidden + H; y++) {
    const row = new Array(W).fill(0) as Array<string | 0>;
    for (let x = 0; x < W; x++) row[x] = grid?.[y]?.[x] ?? 0;
    visible.push(row);
  }

  if (active) {
    const shape = SHAPES[active.type]?.[active.rot] ?? [];
    for (const [dx, dy] of shape) {
      const x = active.x + dx;
      const y = active.y + dy - hidden;
      if (y >= 0 && y < H && x >= 0 && x < W) visible[y]![x] = active.type;
    }
  }

  return (
    <div className="row" style={{ gap: 16, alignItems: "flex-start" }}>
      <div
        style={{
          width: W * cell + 2,
          height: H * cell + 2,
          border: "1px solid var(--border)",
          borderRadius: 12,
          overflow: "hidden",
          background: "#0f1620",
          display: "grid",
          gridTemplateColumns: `repeat(${W}, ${cell}px)`,
          gridTemplateRows: `repeat(${H}, ${cell}px)`,
        }}
      >
        {visible.flatMap((row, y) =>
          row.map((v, x) => {
            const key = `${x},${y}`;
            const color = v ? COLORS[String(v)] ?? "#93a4b8" : "transparent";
            return (
              <div
                key={key}
                style={{
                  width: cell,
                  height: cell,
                  background: v ? color : "#0b0f14",
                  outline: "1px solid color-mix(in srgb, var(--border), black 30%)",
                }}
              />
            );
          })
        )}
      </div>
      <div className="col" style={{ minWidth: 240 }}>
        <div style={{ fontWeight: 700 }}>Tetris</div>
        <div className="muted">Score: {state?.score} • Lines: {state?.lines} • Level: {state?.level}</div>
        <div>{state?.message}</div>
        <div className="muted">Use the buttons below (keyboard controls next).</div>
      </div>
    </div>
  );
}

const SHAPES: any = {
  I: [
    [
      [0, 1],
      [1, 1],
      [2, 1],
      [3, 1],
    ],
    [
      [2, 0],
      [2, 1],
      [2, 2],
      [2, 3],
    ],
    [
      [0, 2],
      [1, 2],
      [2, 2],
      [3, 2],
    ],
    [
      [1, 0],
      [1, 1],
      [1, 2],
      [1, 3],
    ],
  ],
  O: [
    [
      [1, 1],
      [2, 1],
      [1, 2],
      [2, 2],
    ],
    [
      [1, 1],
      [2, 1],
      [1, 2],
      [2, 2],
    ],
    [
      [1, 1],
      [2, 1],
      [1, 2],
      [2, 2],
    ],
    [
      [1, 1],
      [2, 1],
      [1, 2],
      [2, 2],
    ],
  ],
  T: [
    [
      [1, 1],
      [0, 2],
      [1, 2],
      [2, 2],
    ],
    [
      [1, 1],
      [1, 2],
      [2, 2],
      [1, 3],
    ],
    [
      [0, 2],
      [1, 2],
      [2, 2],
      [1, 3],
    ],
    [
      [1, 1],
      [0, 2],
      [1, 2],
      [1, 3],
    ],
  ],
  S: [
    [
      [1, 1],
      [2, 1],
      [0, 2],
      [1, 2],
    ],
    [
      [1, 1],
      [1, 2],
      [2, 2],
      [2, 3],
    ],
    [
      [1, 2],
      [2, 2],
      [0, 3],
      [1, 3],
    ],
    [
      [0, 1],
      [0, 2],
      [1, 2],
      [1, 3],
    ],
  ],
  Z: [
    [
      [0, 1],
      [1, 1],
      [1, 2],
      [2, 2],
    ],
    [
      [2, 1],
      [1, 2],
      [2, 2],
      [1, 3],
    ],
    [
      [0, 2],
      [1, 2],
      [1, 3],
      [2, 3],
    ],
    [
      [1, 1],
      [0, 2],
      [1, 2],
      [0, 3],
    ],
  ],
  J: [
    [
      [0, 1],
      [0, 2],
      [1, 2],
      [2, 2],
    ],
    [
      [1, 1],
      [2, 1],
      [1, 2],
      [1, 3],
    ],
    [
      [0, 2],
      [1, 2],
      [2, 2],
      [2, 3],
    ],
    [
      [1, 1],
      [1, 2],
      [0, 3],
      [1, 3],
    ],
  ],
  L: [
    [
      [2, 1],
      [0, 2],
      [1, 2],
      [2, 2],
    ],
    [
      [1, 1],
      [1, 2],
      [1, 3],
      [2, 3],
    ],
    [
      [0, 2],
      [1, 2],
      [2, 2],
      [0, 3],
    ],
    [
      [0, 1],
      [1, 1],
      [1, 2],
      [1, 3],
    ],
  ],
};

