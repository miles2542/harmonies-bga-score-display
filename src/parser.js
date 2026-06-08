import { CARD_CATALOG } from "./scoring.js";

/**
 * @typedef {import('./scoring.js').Coord} Coord
 * @typedef {import('./scoring.js').Cell} Cell
 * @typedef {import('./scoring.js').ActiveCard} ActiveCard
 * @typedef {import('./scoring.js').PlayerState} PlayerState
 */

const COLOR_BY_TYPE_ARG = {
  1: "water",
  2: "mountain",
  3: "trunk",
  4: "foliage",
  5: "field",
  6: "building",
  7: "building"
};

const CUBE_COUNT_BY_CARD_TYPE_ARG = {
  1: 3, 2: 3, 3: 4, 4: 3, 5: 5, 6: 4, 7: 3, 8: 3, 9: 3, 10: 3, 11: 3,
  12: 2, 13: 2, 14: 2, 15: 3, 16: 3, 17: 3, 18: 4, 19: 3, 20: 3, 21: 3,
  22: 4, 23: 3, 24: 2, 25: 2, 26: 4, 27: 2, 28: 2, 29: 3, 30: 2, 31: 5,
  32: 2, 33: 1, 34: 1, 35: 1, 36: 1, 37: 1, 38: 1, 39: 1, 40: 1, 41: 1, 42: 1
};

/**
 * Checks if a DOM node is visible in the viewport.
 * @param {Element} node
 * @returns {boolean}
 */
function isVisibleElement(node) {
  if (!node) return false;
  const style = window.getComputedStyle(node);
  const rect = node.getBoundingClientRect();
  return (
    style.display !== "none" &&
    style.visibility !== "hidden" &&
    Number(style.opacity || 1) > 0.01 &&
    rect.width > 2 &&
    rect.height > 2
  );
}

/**
 * Helper to check if a bounding rect contains the center of another rect.
 * @param {DOMRect} container
 * @param {DOMRect} child
 * @returns {boolean}
 */
function rectContainsCenter(container, child) {
  const x = child.left + child.width / 2;
  const y = child.top + child.height / 2;
  return x >= container.left && x <= container.right && y >= container.top && y <= container.bottom;
}

/**
 * Reads all Harmonies card elements currently visible on the page.
 * @returns {Element[]}
 */
function allCardNodes() {
  return Array.from(document.querySelectorAll(".harmonies-card[id^='card_'], [data-card-id][data-card-type-arg]"))
    .filter(isVisibleElement);
}

/**
 * Extracts BGA card instance ID from a card element's ID.
 * @param {Element} node
 * @returns {string}
 */
function cardIdFromNode(node) {
  const match = /^card_(\d+)$/.exec(String(node.id || ""));
  return match ? match[1] : "";
}

/**
 * Reads a number value from an attribute or variable.
 * @param {any} value
 * @returns {number}
 */
function numberValue(value) {
  if (typeof value === "number") return value;
  if (typeof value === "string" && value.trim() !== "") return Number(value);
  return Number.NaN;
}

/**
 * Reads level attribute of a colored token element.
 * @param {Element} node
 * @returns {number}
 */
function domTokenLevel(node) {
  const className = String(node.className || "");
  const matches = Array.from(className.matchAll(/(?:^|\s)level-(\d+)(?:\s|$)/g));
  const last = matches.at(-1);
  return last ? Number.parseInt(last[1], 10) : 1;
}

/**
 * Reads color attribute of a colored token element.
 * @param {Element} node
 * @returns {string|null}
 */
function domTokenColor(node) {
  const className = [node, ...node.querySelectorAll("*")]
    .map((item) => String(item.className || ""))
    .join(" ");
  const match = /(?:^|\s)color-(\d)(?:\s|$)/.exec(className);
  const typeArg = match?.[1];
  return COLOR_BY_TYPE_ARG[Number(typeArg)] || null;
}

/**
 * Reads colored tokens on a cell element.
 * @param {Element} cell
 * @returns {string[]}
 */
function domTokensInCell(cell) {
  const rect = cell.getBoundingClientRect();
  return Array.from(document.querySelectorAll(".colored-token, [class*='colored-token']"))
    .filter((node) => isVisibleElement(node) && rectContainsCenter(rect, node.getBoundingClientRect()))
    .map((node) => ({ color: domTokenColor(node), level: domTokenLevel(node) }))
    .filter((token) => token.color)
    .sort((left, right) => left.level - right.level)
    .map((token) => /** @type {string} */ (token.color));
}

/**
 * Checks if a cube is locked on a cell element.
 * Checks coordinate offset height for 3D stacking support.
 * @param {Element} cell
 * @returns {boolean}
 */
function domCubeInCell(cell) {
  const rect = cell.getBoundingClientRect();
  return Array.from(document.querySelectorAll(".animal-cube, [class*='animal-cube']")).some(
    (node) => {
      if (!isVisibleElement(node)) return false;
      const cubeRect = node.getBoundingClientRect();
      const center_x = cubeRect.left + cubeRect.width / 2;
      const center_y = cubeRect.top + cubeRect.height / 2;
      return (
        center_x >= rect.left &&
        center_x <= rect.right &&
        center_y >= rect.top - 65 &&
        center_y <= rect.top + rect.height * 0.6
      );
    }
  );
}

/**
 * Reads remaining cubes on a card element.
 * @param {number} cardInstanceId
 * @param {number} typeArg
 * @param {Map<number, number>} cardPointCounts
 * @returns {number}
 */
function remainingCubes(cardInstanceId, typeArg, cardPointCounts) {
  const prefix = `card_${cardInstanceId}-score-`;
  const visibleCount = Array.from(document.querySelectorAll(`[id^='${CSS.escape(prefix)}']`)).filter((node) => {
    const className = String(node.className || "");
    return className.includes("points-location") && className.includes("animal-cube") && isVisibleElement(node);
  }).length;
  return visibleCount || cardPointCounts.get(cardInstanceId) || CUBE_COUNT_BY_CARD_TYPE_ARG[typeArg] || 0;
}

/**
 * Reads visible card information.
 * @param {Element} node
 * @param {boolean} completed
 * @param {Map<number, number>} cardPointCounts
 * @returns {ActiveCard|null}
 */
function readVisibleCard(node, completed, cardPointCounts) {
  const cardInstanceId = numberValue(node.dataset?.cardId) || numberValue(cardIdFromNode(node));
  const typeArg = numberValue(node.dataset?.cardTypeArg);
  if (!Number.isFinite(cardInstanceId) || !Number.isFinite(typeArg)) {
    return null;
  }
  const isSpirit = CARD_CATALOG[typeArg]?.isSpirit || false;
  return {
    cardId: cardInstanceId,
    typeArg,
    remainingCubes: completed ? 0 : remainingCubes(cardInstanceId, typeArg, cardPointCounts),
    isSpirit
  };
}

/**
 * Finds all card nodes inside a specific container element.
 * @param {Element} container
 * @param {boolean} completed
 * @param {Map<number, number>} cardPointCounts
 * @returns {ActiveCard[]}
 */
function cardsInsideContainer(container, completed, cardPointCounts) {
  if (!container) return [];
  const containerRect = container.getBoundingClientRect();
  if (containerRect.width <= 2 || containerRect.height <= 2) {
    return [];
  }
  return allCardNodes()
    .filter((node) => rectContainsCenter(containerRect, node.getBoundingClientRect()))
    .map((node) => readVisibleCard(node, completed, cardPointCounts))
    .filter(Boolean);
}

/**
 * Builds card point counts from gamedatas structure if available.
 * @param {any} gamedatas
 * @returns {Map<number, number>}
 */
function cardPointCountsByInstanceId(gamedatas) {
  const counts = new Map();
  if (!gamedatas) return counts;
  
  const add = (card) => {
    const cardId = numberValue(card?.id);
    const points = Array.isArray(card?.pointLocations) ? card.pointLocations.length : 0;
    if (Number.isFinite(cardId) && points > 0) {
      counts.set(cardId, points);
    }
  };
  Object.values(gamedatas.players || {}).forEach((player) => {
    (Array.isArray(player?.boardAnimalCards) ? player.boardAnimalCards : []).forEach(add);
    (Array.isArray(player?.doneAnimalCards) ? player.doneAnimalCards : []).forEach(add);
  });
  (Array.isArray(gamedatas.river) ? gamedatas.river : []).forEach(add);
  (Array.isArray(gamedatas.spiritsCards) ? gamedatas.spiritsCards : []).forEach(add);
  return counts;
}

/**
 * Scrapes player board cells directly from DOM.
 * @param {string} playerId
 * @returns {Cell[]}
 */
function parseDomPlayerCells(playerId) {
  const cells = [];
  const cellElements = document.querySelectorAll(`[id^="cell_${playerId}_"]`);
  for (const cellEl of cellElements) {
    const match = new RegExp(`^cell_${playerId}_(-?\\d+)_(-?\\d+)$`).exec(cellEl.id);
    if (!match) continue;
    const col = parseInt(match[1], 10);
    const row = parseInt(match[2], 10);
    cells.push({
      coord: { col, row },
      stack: { tokens: domTokensInCell(cellEl) },
      lockedByCube: domCubeInCell(cellEl)
    });
  }
  return cells;
}

/**
 * Scrapes player active and completed cards directly from DOM.
 * @param {string} playerId
 * @param {Map<number, number>} cardPointCounts
 * @returns {{ activeCards: ActiveCard[], completedCards: ActiveCard[] }}
 */
function parseDomPlayerCards(playerId, cardPointCounts) {
  const hand = document.getElementById(`hand-${playerId}`);
  const done = document.getElementById(`done-${playerId}`);
  return {
    activeCards: hand ? cardsInsideContainer(hand, false, cardPointCounts) : [],
    completedCards: done ? cardsInsideContainer(done, true, cardPointCounts) : []
  };
}

/**
 * Normalizes player state from gamedatas fallback structure.
 * @param {string} playerId
 * @param {any} player
 * @param {any} gamedatas
 * @returns {PlayerState}
 */
function parseFallbackPlayerState(playerId, player, gamedatas) {
  // Parse hex coordinates
  const hexes = Array.isArray(gamedatas.hexes)
    ? gamedatas.hexes.map(h => ({ col: numberValue(h.col), row: numberValue(h.row) }))
    : [];

  // Parse stacks
  const tokensOnBoard = player.tokensOnBoard || {};
  const cells = hexes.map(coord => {
    const key = `cell_${playerId}_${coord.col}_${coord.row}`;
    
    // Extract tokens from stack
    const rawTokens = Array.isArray(tokensOnBoard[key]) ? tokensOnBoard[key] : [];
    const tokens = rawTokens
      .map(t => COLOR_BY_TYPE_ARG[numberValue(t.type_arg)])
      .filter(Boolean);

    // Extract cubes
    let lockedByCube = false;
    const cubes = player.animalCubesOnBoard || {};
    if (Array.isArray(cubes)) {
      lockedByCube = cubes.includes(key);
    } else if (typeof cubes === "object") {
      lockedByCube = Boolean(cubes[key]);
    }

    return {
      coord,
      stack: { tokens },
      lockedByCube
    };
  });

  // Helper to parse card list
  const parseCardList = (rawCards) => {
    return (Array.isArray(rawCards) ? rawCards : [])
      .map(c => {
        const cardId = numberValue(c.id);
        const typeArg = numberValue(c.type_arg);
        if (!Number.isFinite(cardId) || !Number.isFinite(typeArg)) return null;
        return {
          cardId,
          typeArg,
          remainingCubes: numberValue(c.remainingCubes || c.pointLocations?.length || 0),
          isSpirit: CARD_CATALOG[typeArg]?.isSpirit || false
        };
      })
      .filter(Boolean);
  };

  return {
    playerId,
    cells,
    activeCards: parseCardList(player.boardAnimalCards),
    completedCards: parseCardList(player.doneAnimalCards)
  };
}

/**
 * Parses and returns the board side ("sideA" or "sideB") of the game.
 * @param {any} gamedatas
 * @returns {"sideA" | "sideB"}
 */
export function getBoardSide(gamedatas) {
  const side = gamedatas?.boardSide || gamedatas?.gamedatas?.boardSide || "";
  const sideStr = String(side).toLowerCase();
  return sideStr.includes("sideb") ? "sideB" : "sideA";
}

/**
 * Master parser function.
 * Reads DOM first; falls back to gamedatas state data if DOM is empty/unparseable.
 * @param {any} gamedatas
 * @returns {{ boardSide: "sideA" | "sideB", players: PlayerState[] }}
 */
export function parseGameState(gamedatas) {
  const playersMap = gamedatas?.players || {};
  const playerIds = Object.keys(playersMap);
  const cardPointCounts = cardPointCountsByInstanceId(gamedatas);
  const boardSide = getBoardSide(gamedatas);

  const players = playerIds.map(playerId => {
    const player = playersMap[playerId];
    
    // 1. Try DOM Parser
    const cells = parseDomPlayerCells(playerId);
    const { activeCards, completedCards } = parseDomPlayerCards(playerId, cardPointCounts);
    
    if (cells.length > 0) {
      return {
        playerId,
        name: player?.name || player?.player_name || playerId,
        cells,
        activeCards,
        completedCards
      };
    }
    
    // 2. Fall back to gamedatas payload
    return {
      playerId,
      name: player?.name || player?.player_name || playerId,
      ...parseFallbackPlayerState(playerId, player, gamedatas)
    };
  });

  return {
    boardSide,
    players
  };
}
