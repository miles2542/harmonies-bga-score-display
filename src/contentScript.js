import { parseGameState } from "./parser.js";
import { scorePlayer } from "./scoring.js";

/**
 * @typedef {import('./scoring.js').PlayerState} PlayerState
 * @typedef {import('./scoring.js').ScoreBreakdown} ScoreBreakdown
 */

(function harmoniesContentScript() {
  const EVENT_TYPE = "HARMONIES_BGA_STATE";
  const SCRIPT_ID = "harmonies-score-page-bridge";

  /** @type {any} */
  let latestPayload = null;
  /** @type {MutationObserver|null} */
  let domObserver = null;
  /** @type {number|null} */
  let debounceTimeout = null;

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
   * Recalculates and logs/updates scores for all players.
   */
  function calculateScores() {
    const gamedatas = latestPayload?.gamedatas;
    if (!isHarmoniesGame(gamedatas)) {
      return;
    }

    try {
      // 1. Run the DOM-first state parser
      const parsedState = parseGameState(gamedatas);
      
      // 2. Compute scores for all players
      const results = parsedState.players.map(player => {
        const breakdown = scorePlayer(player, parsedState.boardSide);
        return {
          playerId: player.playerId,
          name: player.name,
          breakdown
        };
      });

      // 3. Log results to console (ready for UI linking)
      console.log("[HarmoniesScore] Updated Scores:", results);

      // (Placeholder for UI integration)
      if (window.HarmoniesOverlay && typeof window.HarmoniesOverlay.updateScores === "function") {
        window.HarmoniesOverlay.updateScores(results, parsedState.boardSide);
      }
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

  // Start the page bridge injection
  injectPageBridge();
})();
