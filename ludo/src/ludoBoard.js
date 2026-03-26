/**
 * Ludo board coordinate model (15x15 grid).
 *
 * Track is a 52-step loop; each color has a rotated view.
 * Home lane is 6 steps towards the center.
 */
export function createBoard() {
  const size = 15;
  const center = { x: 7, y: 7 };

  // Track coordinates (52). Start at RED start square (1,6).
  const track = [
    { x: 1, y: 6 },
    { x: 2, y: 6 },
    { x: 3, y: 6 },
    { x: 4, y: 6 },
    { x: 5, y: 6 },
    { x: 6, y: 5 },
    { x: 6, y: 4 },
    { x: 6, y: 3 },
    { x: 6, y: 2 },
    { x: 6, y: 1 },
    { x: 6, y: 0 },
    { x: 7, y: 0 },
    { x: 8, y: 0 },
    { x: 8, y: 1 },
    { x: 8, y: 2 },
    { x: 8, y: 3 },
    { x: 8, y: 4 },
    { x: 8, y: 5 },
    { x: 9, y: 6 },
    { x: 10, y: 6 },
    { x: 11, y: 6 },
    { x: 12, y: 6 },
    { x: 13, y: 6 },
    { x: 14, y: 6 },
    { x: 14, y: 7 },
    { x: 14, y: 8 },
    { x: 13, y: 8 },
    { x: 12, y: 8 },
    { x: 11, y: 8 },
    { x: 10, y: 8 },
    { x: 9, y: 8 },
    { x: 8, y: 9 },
    { x: 8, y: 10 },
    { x: 8, y: 11 },
    { x: 8, y: 12 },
    { x: 8, y: 13 },
    { x: 8, y: 14 },
    { x: 7, y: 14 },
    { x: 6, y: 14 },
    { x: 6, y: 13 },
    { x: 6, y: 12 },
    { x: 6, y: 11 },
    { x: 6, y: 10 },
    { x: 6, y: 9 },
    { x: 5, y: 8 },
    { x: 4, y: 8 },
    { x: 3, y: 8 },
    { x: 2, y: 8 },
    { x: 1, y: 8 },
    { x: 0, y: 8 },
    { x: 0, y: 7 },
    { x: 0, y: 6 },
  ];

  const colors = [
    { id: "red", name: "Red", offset: 0, css: "#d14a2f" },
    { id: "green", name: "Green", offset: 13, css: "#1aa06b" },
    { id: "yellow", name: "Yellow", offset: 26, css: "#f0b83e" },
    { id: "blue", name: "Blue", offset: 39, css: "#2b6fe3" },
  ];

  const safe = new Set([
    key(trackAt("red", 0)),
    key(trackAt("green", 0)),
    key(trackAt("yellow", 0)),
    key(trackAt("blue", 0)),
    // extra safe points near mid-arms
    key({ x: 6, y: 1 }),
    key({ x: 13, y: 6 }),
    key({ x: 8, y: 13 }),
    key({ x: 1, y: 8 }),
  ]);

  function trackAt(colorId, index) {
    const c = colors.find((x) => x.id === colorId);
    const i = (index + c.offset) % 52;
    return track[i];
  }

  function key(c) {
    return `${c.x},${c.y}`;
  }

  const yards = {
    red: [
      { x: 2, y: 2 },
      { x: 4, y: 2 },
      { x: 2, y: 4 },
      { x: 4, y: 4 },
    ],
    green: [
      { x: 10, y: 2 },
      { x: 12, y: 2 },
      { x: 10, y: 4 },
      { x: 12, y: 4 },
    ],
    yellow: [
      { x: 10, y: 10 },
      { x: 12, y: 10 },
      { x: 10, y: 12 },
      { x: 12, y: 12 },
    ],
    blue: [
      { x: 2, y: 10 },
      { x: 4, y: 10 },
      { x: 2, y: 12 },
      { x: 4, y: 12 },
    ],
  };

  const home = {
    red: [
      { x: 1, y: 7 },
      { x: 2, y: 7 },
      { x: 3, y: 7 },
      { x: 4, y: 7 },
      { x: 5, y: 7 },
      { x: 6, y: 7 },
    ],
    green: [
      { x: 7, y: 1 },
      { x: 7, y: 2 },
      { x: 7, y: 3 },
      { x: 7, y: 4 },
      { x: 7, y: 5 },
      { x: 7, y: 6 },
    ],
    yellow: [
      { x: 13, y: 7 },
      { x: 12, y: 7 },
      { x: 11, y: 7 },
      { x: 10, y: 7 },
      { x: 9, y: 7 },
      { x: 8, y: 7 },
    ],
    blue: [
      { x: 7, y: 13 },
      { x: 7, y: 12 },
      { x: 7, y: 11 },
      { x: 7, y: 10 },
      { x: 7, y: 9 },
      { x: 7, y: 8 },
    ],
  };

  return {
    size,
    center,
    colors,
    track,
    trackCoord(colorId, idx) {
      return trackAt(colorId, idx);
    },
    startCoord(colorId) {
      return trackAt(colorId, 0);
    },
    isSafeCoord(c) {
      return safe.has(key(c));
    },
    yardCoord(colorId, slot) {
      return yards[colorId][slot] ?? yards[colorId][0];
    },
    homeCoord(colorId, i) {
      return home[colorId][i] ?? home[colorId][0];
    },
  };
}

