/**
 * @typedef {Object} Coord
 * @property {number} col
 * @property {number} row
 */

/**
 * @typedef {Object} Stack
 * @property {string[]} tokens
 */

/**
 * @typedef {Object} Cell
 * @property {Coord} coord
 * @property {Stack} stack
 * @property {boolean} lockedByCube
 */

/**
 * @typedef {Object} ActiveCard
 * @property {number} cardId
 * @property {number} typeArg
 * @property {number} remainingCubes
 * @property {boolean} isSpirit
 */

/**
 * @typedef {Object} PlayerState
 * @property {string} playerId
 * @property {Cell[]} cells
 * @property {ActiveCard[]} activeCards
 * @property {ActiveCard[]} completedCards
 */

/**
 * @typedef {Object} ScoreBreakdown
 * @property {number} trees
 * @property {number} mountains
 * @property {number} fields
 * @property {number} buildings
 * @property {number} water
 * @property {number} animals
 * @property {number} spirits
 * @property {number} total
 */

/**
 * Simplified card database mapping typeArg to card definition details.
 * @type {Record<number, { pointLocations: number[], isSpirit: boolean }>}
 */
export const CARD_CATALOG = {
  1: { pointLocations: [4, 9, 15], isSpirit: false },
  2: { pointLocations: [4, 10, 16], isSpirit: false },
  3: { pointLocations: [3, 6, 10, 16], isSpirit: false },
  4: { pointLocations: [5, 10, 16], isSpirit: false },
  5: { pointLocations: [2, 4, 6, 10, 15], isSpirit: false },
  6: { pointLocations: [2, 4, 8, 13], isSpirit: false },
  7: { pointLocations: [4, 10, 16], isSpirit: false },
  8: { pointLocations: [5, 10, 16], isSpirit: false },
  9: { pointLocations: [5, 10, 17], isSpirit: false },
  10: { pointLocations: [5, 10, 17], isSpirit: false },
  11: { pointLocations: [4, 9, 15], isSpirit: false },
  12: { pointLocations: [5, 12], isSpirit: false },
  13: { pointLocations: [8, 18], isSpirit: false },
  14: { pointLocations: [5, 11], isSpirit: false },
  15: { pointLocations: [5, 10, 17], isSpirit: false },
  16: { pointLocations: [4, 9, 14], isSpirit: false },
  17: { pointLocations: [4, 8, 13], isSpirit: false },
  18: { pointLocations: [3, 6, 10, 15], isSpirit: false },
  19: { pointLocations: [4, 10, 16], isSpirit: false },
  20: { pointLocations: [5, 11, 18], isSpirit: false },
  21: { pointLocations: [4, 10, 16], isSpirit: false },
  22: { pointLocations: [3, 6, 10, 15], isSpirit: false },
  23: { pointLocations: [4, 9, 16], isSpirit: false },
  24: { pointLocations: [5, 11], isSpirit: false },
  25: { pointLocations: [5, 11], isSpirit: false },
  26: { pointLocations: [2, 5, 9, 14], isSpirit: false },
  27: { pointLocations: [4, 9], isSpirit: false },
  28: { pointLocations: [5, 12], isSpirit: false },
  29: { pointLocations: [5, 10, 17], isSpirit: false },
  30: { pointLocations: [6, 12], isSpirit: false },
  31: { pointLocations: [2, 5, 8, 12, 17], isSpirit: false },
  32: { pointLocations: [5, 11], isSpirit: false },
  33: { pointLocations: [0], isSpirit: true },
  34: { pointLocations: [0], isSpirit: true },
  35: { pointLocations: [0], isSpirit: true },
  36: { pointLocations: [0], isSpirit: true },
  37: { pointLocations: [0], isSpirit: true },
  38: { pointLocations: [0], isSpirit: true },
  39: { pointLocations: [0], isSpirit: true },
  40: { pointLocations: [0], isSpirit: true },
  41: { pointLocations: [0], isSpirit: true },
  42: { pointLocations: [0], isSpirit: true }
};

/**
 * Calculates all neighbors for flat-topped hexagonal grid staggered layout.
 * Matches Rust neighbor calculations.
 * @param {number} col
 * @param {number} row
 * @returns {Coord[]}
 */
export function getNeighbors(col, row) {
  const even = (col & 1) === 0;
  return even
    ? [
        { col: col + 1, row: row },
        { col: col + 1, row: row - 1 },
        { col: col,     row: row - 1 },
        { col: col - 1, row: row - 1 },
        { col: col - 1, row: row },
        { col: col,     row: row + 1 }
      ]
    : [
        { col: col + 1, row: row + 1 },
        { col: col + 1, row: row },
        { col: col,     row: row - 1 },
        { col: col - 1, row: row },
        { col: col - 1, row: row + 1 },
        { col: col,     row: row + 1 }
      ];
}

/**
 * Builds groups of connected hex cells using BFS pathfinding.
 * @param {Coord[]} coordsList
 * @returns {Coord[][]}
 */
export function getConnectedComponents(coordsList) {
  const unseen = new Set(coordsList.map(c => `${c.col},${c.row}`));
  const groups = [];

  while (unseen.size > 0) {
    const startStr = unseen.values().next().value;
    unseen.delete(startStr);
    const [startCol, startRow] = startStr.split(",").map(Number);
    const group = [];
    const stack = [{ col: startCol, row: startRow }];

    while (stack.length > 0) {
      const current = stack.pop();
      group.push(current);
      
      const neighbors = getNeighbors(current.col, current.row);
      for (const next of neighbors) {
        const nextStr = `${next.col},${next.row}`;
        if (unseen.has(nextStr)) {
          unseen.delete(nextStr);
          stack.push(next);
        }
      }
    }
    groups.push(group);
  }
  return groups;
}

/**
 * Computes longest shortest path in water subgraph.
 * Matches Rust longest_shortest_water_path.
 * @param {Coord[]} waterCoords
 * @returns {number}
 */
export function longestShortestWaterPath(waterCoords) {
  const waterSet = new Set(waterCoords.map(c => `${c.col},${c.row}`));
  if (waterSet.size === 0) return 0;

  /**
   * Helper to count water neighbors.
   * @param {number} col
   * @param {number} row
   * @returns {number}
   */
  const getWaterNeighborCount = (col, row) => {
    return getNeighbors(col, row).filter(n => waterSet.has(`${n.col},${n.row}`)).length;
  };

  const terminals = [];
  for (const coord of waterCoords) {
    if (getWaterNeighborCount(coord.col, coord.row) <= 1) {
      terminals.push(coord);
    }
  }

  let maxPath = 0;
  const globalVisited = new Set();

  /**
   * Run BFS to find farthest node and its path length.
   * @param {Coord} start
   * @returns {{ farthest: number, seen: Set<string> }}
   */
  function farthestShortestPath(start) {
    const queue = [[start, 1]];
    const seen = new Set([`${start.col},${start.row}`]);
    let farthest = 1;
    let head = 0;

    while (head < queue.length) {
      const [current, distance] = queue[head++];
      farthest = Math.max(farthest, distance);

      const neighbors = getNeighbors(current.col, current.row);
      for (const next of neighbors) {
        const nextStr = `${next.col},${next.row}`;
        if (waterSet.has(nextStr) && !seen.has(nextStr)) {
          seen.add(nextStr);
          queue.push([next, distance + 1]);
        }
      }
    }
    return { farthest, seen };
  }

  for (const start of terminals) {
    const { farthest, seen } = farthestShortestPath(start);
    maxPath = Math.max(maxPath, farthest);
    for (const s of seen) {
      globalVisited.add(s);
    }
  }

  for (const coord of waterCoords) {
    const coordStr = `${coord.col},${coord.row}`;
    if (!globalVisited.has(coordStr)) {
      const { farthest, seen } = farthestShortestPath(coord);
      maxPath = Math.max(maxPath, farthest);
      for (const s of seen) {
        globalVisited.add(s);
      }
    }
  }

  return maxPath;
}

/**
 * Maps water path length to BGA points score.
 * @param {number} length
 * @returns {number}
 */
export function riverScore(length) {
  switch (length) {
    case 0:
    case 1:
      return 0;
    case 2:
      return 2;
    case 3:
      return 5;
    case 4:
      return 8;
    case 5:
      return 11;
    case 6:
      return 15;
    default:
      return 15 + (length - 6) * 4;
  }
}

/**
 * Checks if cell is a valid mountain stack (contains only mountain tokens).
 * @param {Cell} cell
 * @returns {boolean}
 */
function isMountainStack(cell) {
  const tokens = cell.stack?.tokens || [];
  return tokens.length > 0 && tokens.every(t => t === "mountain");
}

/**
 * Checks if cell is a valid building stack.
 * @param {Cell} cell
 * @returns {boolean}
 */
function isBuildingStack(cell) {
  const tokens = cell.stack?.tokens || [];
  if (tokens.length !== 2) return false;
  return (
    (tokens[0] === "building" && tokens[1] === "building") ||
    (tokens[0] === "trunk" && tokens[1] === "building") ||
    (tokens[0] === "mountain" && tokens[1] === "building")
  );
}

/**
 * Scores tree height tokens on the board.
 * @param {PlayerState} player
 * @returns {number}
 */
function scoreTrees(player) {
  let score = 0;
  for (const cell of player.cells) {
    const tokens = cell.stack?.tokens || [];
    if (tokens.length === 1 && tokens[0] === "foliage") {
      score += 1;
    } else if (tokens.length === 2 && tokens[0] === "trunk" && tokens[1] === "foliage") {
      score += 3;
    } else if (tokens.length === 3 && tokens[0] === "trunk" && tokens[1] === "trunk" && tokens[2] === "foliage") {
      score += 7;
    }
  }
  return score;
}

/**
 * Scores mountain stacks.
 * @param {PlayerState} player
 * @param {Map<string, Cell>} cellsByCoord
 * @returns {number}
 */
function scoreMountains(player, cellsByCoord) {
  let score = 0;
  for (const cell of player.cells) {
    if (!isMountainStack(cell)) continue;
    const neighbors = getNeighbors(cell.coord.col, cell.coord.row);
    const hasAdjMountain = neighbors.some(n => {
      const adj = cellsByCoord.get(`${n.col},${n.row}`);
      return adj && isMountainStack(adj);
    });
    if (hasAdjMountain) {
      const height = cell.stack.tokens.length;
      if (height === 1) score += 1;
      else if (height === 2) score += 3;
      else if (height === 3) score += 7;
    }
  }
  return score;
}

/**
 * Scores connected field components.
 * @param {PlayerState} player
 * @returns {number}
 */
function scoreFields(player) {
  const fieldCoords = [];
  for (const cell of player.cells) {
    const tokens = cell.stack?.tokens || [];
    if (tokens.length > 0 && tokens[tokens.length - 1] === "field") {
      fieldCoords.push(cell.coord);
    }
  }
  const components = getConnectedComponents(fieldCoords);
  return components.filter(group => group.length >= 2).length * 5;
}

/**
 * Scores building stacks with neighbor color requirements.
 * @param {PlayerState} player
 * @param {Map<string, Cell>} cellsByCoord
 * @returns {number}
 */
function scoreBuildings(player, cellsByCoord) {
  let score = 0;
  for (const cell of player.cells) {
    if (!isBuildingStack(cell)) continue;
    const neighbors = getNeighbors(cell.coord.col, cell.coord.row);
    const adjColors = new Set();
    for (const n of neighbors) {
      const adj = cellsByCoord.get(`${n.col},${n.row}`);
      if (adj && adj.stack?.tokens?.length > 0) {
        const topColor = adj.stack.tokens[adj.stack.tokens.length - 1];
        adjColors.add(topColor);
      }
    }
    if (adjColors.size >= 3) {
      score += 5;
    }
  }
  return score;
}

/**
 * Scores water/rivers (Side A path vs Side B land components).
 * @param {PlayerState} player
 * @param {"sideA" | "sideB"} boardSide
 * @returns {number}
 */
function scoreWater(player, boardSide) {
  if (boardSide === "sideB") {
    const landCoords = [];
    for (const cell of player.cells) {
      const tokens = cell.stack?.tokens || [];
      if (tokens.length === 0 || tokens[tokens.length - 1] !== "water") {
        landCoords.push(cell.coord);
      }
    }
    const components = getConnectedComponents(landCoords);
    return components.length * 5;
  } else {
    const waterCoords = [];
    for (const cell of player.cells) {
      const tokens = cell.stack?.tokens || [];
      if (tokens.length > 0 && tokens[tokens.length - 1] === "water") {
        waterCoords.push(cell.coord);
      }
    }
    const length = longestShortestWaterPath(waterCoords);
    return riverScore(length);
  }
}

/**
 * Scores drafted/completed animal cards based on cubes placed.
 * @param {PlayerState} player
 * @param {any[]} cardScoresList
 * @returns {number}
 */
function scoreAnimals(player, cardScoresList) {
  let score = 0;
  const cards = [...(player.activeCards || []), ...(player.completedCards || [])];
  for (const card of cards) {
    const def = CARD_CATALOG[card.typeArg];
    if (def && !def.isSpirit) {
      const total = def.pointLocations.length;
      const settled = Math.max(0, total - (card.remainingCubes || 0));
      let cardScore = 0;
      if (settled > 0) {
        cardScore = def.pointLocations[settled - 1];
      }
      score += cardScore;
      cardScoresList.push({
        cardId: card.cardId,
        typeArg: card.typeArg,
        score: cardScore,
        isSpirit: false
      });
    }
  }
  return score;
}

/**
 * Helper to count color groups for spirits.
 * @param {PlayerState} player
 * @param {string} color
 * @param {(size: number) => number} pointsFn
 * @returns {number}
 */
function scoreColorGroups(player, color, pointsFn) {
  const coords = [];
  for (const cell of player.cells) {
    if (color === "building") {
      if (isBuildingStack(cell)) {
        coords.push(cell.coord);
      }
    } else {
      const tokens = cell.stack?.tokens || [];
      if (tokens.length > 0 && tokens[tokens.length - 1] === color) {
        coords.push(cell.coord);
      }
    }
  }
  const components = getConnectedComponents(coords);
  let total = 0;
  for (const group of components) {
    total += pointsFn(group.length);
  }
  return total;
}

/**
 * Counts trees matching height thresholds.
 * @param {PlayerState} player
 * @param {number[]} heights
 * @returns {number}
 */
function countTreeHeights(player, heights) {
  return player.cells.filter(cell => {
    const tokens = cell.stack?.tokens || [];
    return (
      tokens.length > 0 &&
      tokens[tokens.length - 1] === "foliage" &&
      heights.includes(tokens.length)
    );
  }).length;
}

/**
 * Counts mountains matching height thresholds.
 * @param {PlayerState} player
 * @param {number[]} heights
 * @returns {number}
 */
function countMountainHeights(player, heights) {
  return player.cells.filter(cell => {
    return isMountainStack(cell) && heights.includes(cell.stack.tokens.length);
  }).length;
}

/**
 * Scores spirit completed criteria (typeArg 33 to 42).
 * @param {PlayerState} player
 * @param {number} typeArg
 * @returns {number}
 */
export function scoreSpiritLogic(player, typeArg) {
  switch (typeArg) {
    case 33:
      return scoreColorGroups(player, "field", size => size >= 3 ? 10 : 2);
    case 34:
      return scoreColorGroups(player, "field", () => 5);
    case 35:
      return countTreeHeights(player, [2, 3]) * 4;
    case 36:
      return countTreeHeights(player, [1, 2]) * 3 + countTreeHeights(player, [3]);
    case 37:
      return scoreColorGroups(player, "building", () => 4);
    case 38:
      return scoreColorGroups(player, "building", size => size >= 2 ? 6 : 0);
    case 39:
      return countMountainHeights(player, [2, 3]) * 4;
    case 40:
      return countMountainHeights(player, [1, 2]) * 3 + countMountainHeights(player, [3]);
    case 41:
      return scoreColorGroups(player, "water", size => size >= 2 ? 7 : 0);
    case 42:
      return player.cells.filter(cell => {
        const tokens = cell.stack?.tokens || [];
        return tokens.length > 0 && tokens[tokens.length - 1] === "water";
      }).length * 2;
    default:
      return 0;
  }
}

/**
 * Scores completed spirit cards (0 cubes remaining).
 * @param {PlayerState} player
 * @param {any[]} cardScoresList
 * @returns {number}
 */
function scoreSpirits(player, cardScoresList) {
  let score = 0;
  const cards = [...(player.activeCards || []), ...(player.completedCards || [])];
  for (const card of cards) {
    const def = CARD_CATALOG[card.typeArg];
    if (def && def.isSpirit) {
      let cardScore = 0;
      if ((card.remainingCubes || 0) === 0) {
        cardScore = scoreSpiritLogic(player, card.typeArg);
      }
      score += cardScore;
      cardScoresList.push({
        cardId: card.cardId,
        typeArg: card.typeArg,
        score: cardScore,
        isSpirit: true
      });
    }
  }
  return score;
}

/**
 * Computes the full score breakdown for a player.
 * Matches Rust score_player function.
 * @param {PlayerState} player
 * @param {"sideA" | "sideB"} boardSide
 * @returns {any}
 */
export function scorePlayer(player, boardSide = "sideA") {
  const cellsByCoord = new Map();
  for (const cell of player.cells || []) {
    cellsByCoord.set(`${cell.coord.col},${cell.coord.row}`, cell);
  }

  const cardScores = [];
  const trees = scoreTrees(player);
  const mountains = scoreMountains(player, cellsByCoord);
  const fields = scoreFields(player);
  const buildings = scoreBuildings(player, cellsByCoord);
  const water = scoreWater(player, boardSide);
  const animals = scoreAnimals(player, cardScores);
  const spirits = scoreSpirits(player, cardScores);

  return {
    trees,
    mountains,
    fields,
    buildings,
    water,
    animals,
    spirits,
    cardScores,
    total: trees + mountains + fields + buildings + water + animals + spirits
  };
}
