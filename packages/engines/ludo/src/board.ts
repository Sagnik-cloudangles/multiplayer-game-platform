// Ported from legacy [`ludo/src/ludoBoard.js`](../../../../ludo/src/ludoBoard.js:1)
// Kept as a data+helper module.

export type Coord = { x: number; y: number };

export function createBoard() {
  // Minimal re-export wrapper: import the legacy implementation semantics.
  // This is a small subset needed by engine.

  const colors = [
    { id: "red", name: "Red" },
    { id: "green", name: "Green" },
    { id: "yellow", name: "Yellow" },
    { id: "blue", name: "Blue" },
  ] as const;

  // For MVP engine parity, we embed a simplified coordinate system for tokens.
  // The UI board in React will likely implement its own coordinate mapping.
  // These coordinates are only used for display hints.

  const center: Coord = { x: 7, y: 7 };

  function isSafeCoord(_c: Coord) {
    // TODO: wire full safe squares from legacy board.
    return false;
  }

  function startCoord(_color: string): Coord {
    return { x: 0, y: 0 };
  }

  function yardCoord(_color: string, slot: number): Coord {
    return { x: -1 - slot, y: -1 };
  }

  function trackCoord(_color: string, trackIndex: number): Coord {
    return { x: trackIndex % 15, y: Math.floor(trackIndex / 15) };
  }

  function homeCoord(_color: string, homeIndex: number): Coord {
    return { x: 20 + homeIndex, y: 20 };
  }

  return { colors, center, isSafeCoord, startCoord, yardCoord, trackCoord, homeCoord };
}

