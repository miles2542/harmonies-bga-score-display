import { parseGameState } from "./parser.js";
import { scorePlayer } from "./scoring.js";
import { createOverlay } from "./overlay.js";

/**
 * @typedef {import('./scoring.js').PlayerState} PlayerState
 * @typedef {import('./scoring.js').ScoreBreakdown} ScoreBreakdown
 */

(function harmoniesContentScript() {
  // Guard: Run only on active table / spectate pages
  const urlParams = new URLSearchParams(window.location.search);
  if (!urlParams.has("table")) {
    return;
  }

  const EVENT_TYPE = "HARMONIES_BGA_STATE";
  const SCRIPT_ID = "harmonies-score-page-bridge";

  /** @type {any} */
  let latestPayload = null;
  /** @type {MutationObserver|null} */
  let domObserver = null;
  /** @type {number|null} */
  let debounceTimeout = null;
  /** @type {any} */
  let overlay = null;
  /** @type {any[]|null} */
  let lastValidResults = null;

  /**
   * Safe injection of the page bridge.
   */
  function injectPageBridge() {
    if (document.getElementById(SCRIPT_ID)) {
      return;
    }
    const runtime = typeof browser !== "undefined" ? browser : chrome;
    const script = document.createElement("script");
    script.id = SCRIPT_ID;
    script.src = runtime.runtime.getURL("dist/pageBridge.js");
    script.onload = () => script.remove();
    (document.head || document.documentElement).appendChild(script);
  }

  /**
   * Verifies if the active table is running Harmonies.
   * @param {any} gamedatas
   * @returns {boolean}
   */
  function isHarmoniesGame(gamedatas) {
    const name = String(gamedatas?.game_name || gamedatas?.gamename || "").toLowerCase();
    return name.includes("harmonies") || Boolean(gamedatas?.tokensOnCentralBoard);
  }

  /**
   * Recalculates and updates scores for all players in the overlay UI.
   */
  function calculateScores() {
    const gamedatas = latestPayload?.gamedatas;
    if (!isHarmoniesGame(gamedatas)) {
      return;
    }

    // Initialize HUD overlay if not already done
    if (!overlay) {
      overlay = createOverlay();
    }

    try {
      // 1. Run the DOM-first state parser
      const parsedState = parseGameState(gamedatas);

      // Verify if player boards were parsed from the DOM
      const hasBoards = parsedState.players.some(player => player.cells.length > 0);

      // If BGA has hidden the boards (e.g. game ended results tab) and we have cache, keep showing last scores
      if (!hasBoards && lastValidResults) {
        overlay.updateScores(lastValidResults);
        return;
      }

      // 2. Fetch Board Side override from settings
      const sideSetting = localStorage.getItem("harmonies-score-boardside") || "auto";
      const finalSide = sideSetting === "auto" ? parsedState.boardSide : /** @type {any} */ (sideSetting);

      // 3. Compute scores for all players
      const results = parsedState.players.map(player => {
        const breakdown = scorePlayer(player, finalSide);
        return {
          playerId: player.playerId,
          name: player.name,
          breakdown
        };
      });

      // Cache the results if boards are active
      if (hasBoards) {
        lastValidResults = results;
      }

      // 4. Update the HUD overlay UI
      overlay.updateScores(results);

    } catch (error) {
      console.error("[HarmoniesScore] Calculation failed:", error);
    }
  }

  /**
   * Debounces the score calculation to prevent layout thrashing on multiple rapid mutations.
   */
  function triggerCalculation() {
    if (debounceTimeout) {
      clearTimeout(debounceTimeout);
    }
    debounceTimeout = window.setTimeout(() => {
      calculateScores();
    }, 150);
  }

  /**
   * Sets up a MutationObserver on BGA game elements to trigger real-time updates.
   */
  function setupDomObserver() {
    if (domObserver) {
      domObserver.disconnect();
    }

    // Observe player tables, cards, board tokens, and animal cubes
    const targetNode = document.getElementById("game_play_area") || document.body;
    domObserver = new MutationObserver((mutations) => {
      let shouldTrigger = false;
      for (const mutation of mutations) {
        // Only trigger if mutation affects tokens, cells, cubes, or cards
        const target = /** @type {Element} */ (mutation.target);
        const className = String(target.className || "");
        const id = String(target.id || "");

        if (
          className.includes("colored-token") ||
          className.includes("animal-cube") ||
          className.includes("harmonies-card") ||
          id.startsWith("cell_") ||
          id.startsWith("hand-") ||
          id.startsWith("done-") ||
          mutation.addedNodes.length > 0 ||
          mutation.removedNodes.length > 0
        ) {
          shouldTrigger = true;
          break;
        }
      }

      if (shouldTrigger) {
        triggerCalculation();
      }
    });

    domObserver.observe(targetNode, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style"]
    });
  }

  // Handle incoming BGA state payloads from page bridge
  window.addEventListener("message", (event) => {
    if (event.source !== window || event.data?.type !== EVENT_TYPE) {
      return;
    }

    const firstPayload = !latestPayload;
    latestPayload = event.data.payload;

    if (firstPayload) {
      console.log("[HarmoniesScore] Extension backend active and initialized.");
      setupDomObserver();
    }

    triggerCalculation();
  });

  // Listen to HUD settings change triggers to recalculate immediately
  window.addEventListener("harmonies-hud-settings-changed", () => {
    triggerCalculation();
  });

  // Start the page bridge injection
  injectPageBridge();
})();
