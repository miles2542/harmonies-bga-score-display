import { describe, it, expect } from "vitest";
import {
  getNeighbors,
  getConnectedComponents,
  longestShortestWaterPath,
  riverScore,
  scorePlayer,
  scoreSpiritLogic
} from "../src/scoring.js";

describe("Hex Grid Geometry & Neighbors", () => {
  it("even column neighbors match BGA DOM layout", () => {
    // col 2 is even (2 & 1 === 0)
    const n = getNeighbors(2, 2);
    expect(n).toEqual([
      { col: 3, row: 2 },
      { col: 3, row: 1 },
      { col: 2, row: 1 },
      { col: 1, row: 1 },
      { col: 1, row: 2 },
      { col: 2, row: 3 }
    ]);
  });

  it("odd column neighbors match BGA DOM layout", () => {
    // col 3 is odd (3 & 1 === 1)
    const n = getNeighbors(3, 2);
    expect(n).toEqual([
      { col: 4, row: 3 },
      { col: 4, row: 2 },
      { col: 3, row: 1 },
      { col: 2, row: 2 },
      { col: 2, row: 3 },
      { col: 3, row: 3 }
    ]);
  });
});

describe("Connected Components", () => {
  it("groups adjacent coordinates correctly", () => {
    const coords = [
      { col: 0, row: 0 },
      { col: 1, row: 0 }, // adjacent to (0,0) (odd col 1, row 0 neighbor includes (0,0))
      { col: 5, row: 5 },
      { col: 5, row: 6 }  // adjacent to (5,5)
    ];
    const groups = getConnectedComponents(coords);
    expect(groups.length).toBe(2);
    expect(groups.map(g => g.length).sort()).toEqual([2, 2]);
  });

  it("handles empty list", () => {
    expect(getConnectedComponents([])).toEqual([]);
  });
});

describe("Water path length", () => {
  it("calculates longest shortest path correctly", () => {
    // Construct a simple path: (0,0) -> (1,0) -> (1,-1)
    // Neighbors of (0,0) [even]: includes (1,0), (1,-1)
    // Neighbors of (1,0) [odd]: includes (0,0), (0,-1), (1,-1) etc.
    const water = [
      { col: 0, row: 0 },
      { col: 1, row: 0 },
      { col: 2, row: 0 }
    ];
    const length = longestShortestWaterPath(water);
    expect(length).toBe(3);
  });

  it("maps river lengths to score correctly", () => {
    expect(riverScore(0)).toBe(0);
    expect(riverScore(1)).toBe(0);
    expect(riverScore(2)).toBe(2);
    expect(riverScore(3)).toBe(5);
    expect(riverScore(4)).toBe(8);
    expect(riverScore(5)).toBe(11);
    expect(riverScore(6)).toBe(15);
    expect(riverScore(7)).toBe(19);
  });
});

describe("Terrain scoring rules", () => {
  it("scores tree height levels correctly", () => {
    const player = {
      playerId: "p1",
      cells: [
        { coord: { col: 0, row: 0 }, stack: { tokens: ["foliage"] }, lockedByCube: false },
        { coord: { col: 1, row: 0 }, stack: { tokens: ["trunk", "foliage"] }, lockedByCube: false },
        { coord: { col: 2, row: 0 }, stack: { tokens: ["trunk", "trunk", "foliage"] }, lockedByCube: false },
        { coord: { col: 3, row: 0 }, stack: { tokens: ["trunk"] }, lockedByCube: false } // 0 points
      ],
      activeCards: [],
      completedCards: []
    };
    const breakdown = scorePlayer(player, "sideA");
    expect(breakdown.trees).toBe(1 + 3 + 7);
  });

  it("scores mountain stacks correctly when adjacent", () => {
    const player = {
      playerId: "p1",
      cells: [
        // Adjacent mountain stacks: (2,2) and (3,2)
        { coord: { col: 2, row: 2 }, stack: { tokens: ["mountain"] }, lockedByCube: false }, // height 1 -> 1pt
        { coord: { col: 3, row: 2 }, stack: { tokens: ["mountain", "mountain"] }, lockedByCube: false }, // height 2 -> 3pt
        // Isolated mountain stack: (0,0)
        { coord: { col: 0, row: 0 }, stack: { tokens: ["mountain"] }, lockedByCube: false } // 0pt
      ],
      activeCards: [],
      completedCards: []
    };
    const breakdown = scorePlayer(player, "sideA");
    expect(breakdown.mountains).toBe(1 + 3);
  });

  it("scores field groups of size >= 2", () => {
    const player = {
      playerId: "p1",
      cells: [
        // Group of 2: (0,0) and (1,0)
        { coord: { col: 0, row: 0 }, stack: { tokens: ["field"] }, lockedByCube: false },
        { coord: { col: 1, row: 0 }, stack: { tokens: ["field"] }, lockedByCube: false },
        // Isolated field: (5,5)
        { coord: { col: 5, row: 5 }, stack: { tokens: ["field"] }, lockedByCube: false }
      ],
      activeCards: [],
      completedCards: []
    };
    const breakdown = scorePlayer(player, "sideA");
    expect(breakdown.fields).toBe(5); // 1 group of size >= 2
  });

  it("scores buildings when surrounded by >= 3 distinct top colors", () => {
    const player = {
      playerId: "p1",
      cells: [
        // Building stack at (2,2) [even]
        { coord: { col: 2, row: 2 }, stack: { tokens: ["trunk", "building"] }, lockedByCube: false },
        // Surrounded by: water at (3,2), mountain at (3,1), field at (2,1)
        { coord: { col: 3, row: 2 }, stack: { tokens: ["water"] }, lockedByCube: false },
        { coord: { col: 3, row: 1 }, stack: { tokens: ["mountain"] }, lockedByCube: false },
        { coord: { col: 2, row: 1 }, stack: { tokens: ["field"] }, lockedByCube: false }
      ],
      activeCards: [],
      completedCards: []
    };
    const breakdown = scorePlayer(player, "sideA");
    expect(breakdown.buildings).toBe(5);
  });

  it("scores Side B land components", () => {
    const player = {
      playerId: "p1",
      cells: [
        // Component 1 (size 2): (0,0) and (1,0)
        { coord: { col: 0, row: 0 }, stack: { tokens: ["field"] }, lockedByCube: false },
        { coord: { col: 1, row: 0 }, stack: { tokens: ["trunk"] }, lockedByCube: false },
        // Water dividing component: (2,0)
        { coord: { col: 2, row: 0 }, stack: { tokens: ["water"] }, lockedByCube: false },
        // Component 2 (size 1): (3,0)
        { coord: { col: 3, row: 0 }, stack: { tokens: ["mountain"] }, lockedByCube: false }
      ],
      activeCards: [],
      completedCards: []
    };
    const breakdown = scorePlayer(player, "sideB");
    expect(breakdown.water).toBe(2 * 5); // 2 land components * 5 = 10 pts (water category in BGA B)
  });
});

describe("Animal and Spirit cards scoring", () => {
  it("scores animal cards correctly based on remaining cubes", () => {
    const player = {
      playerId: "p1",
      cells: [],
      activeCards: [
        { cardId: 101, typeArg: 1, remainingCubes: 2, isSpirit: false } // definition 1: [4, 9, 15], remaining=2 -> settled=1 -> 4 pts
      ],
      completedCards: [
        { cardId: 102, typeArg: 2, remainingCubes: 0, isSpirit: false } // definition 2: [4, 10, 16], remaining=0 -> settled=3 -> 16 pts
      ]
    };
    const breakdown = scorePlayer(player, "sideA");
    expect(breakdown.animals).toBe(4 + 16);
  });

  it("scores Spirit cards when completed", () => {
    const player = {
      playerId: "p1",
      cells: [
        // 3 fields on top
        { coord: { col: 0, row: 0 }, stack: { tokens: ["field"] }, lockedByCube: false },
        { coord: { col: 1, row: 0 }, stack: { tokens: ["field"] }, lockedByCube: false },
        { coord: { col: 2, row: 0 }, stack: { tokens: ["field"] }, lockedByCube: false }
      ],
      activeCards: [
        // Spirit 33 (Fields groups: size >=3 -> 10 pts, else 2 pts)
        { cardId: 201, typeArg: 33, remainingCubes: 0, isSpirit: true }
      ],
      completedCards: []
    };
    const breakdown = scorePlayer(player, "sideA");
    expect(breakdown.spirits).toBe(10);
  });
});
