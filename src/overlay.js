import { SVG_ICONS } from "./overlayIcons.js";

const ROOT_ID = "harmonies-score-root";
const SETTINGS_KEY_GRANULARITY = "harmonies-score-granularity";
const SETTINGS_KEY_OPACITY = "harmonies-score-opacity";
const SETTINGS_KEY_BOARDSIDE = "harmonies-score-boardside";

/**
 * Creates the overlay HUD panel.
 * @returns {any}
 */
export function createOverlay() {
  let root = document.getElementById(ROOT_ID);
  if (root) {
    return root;
  }

  root = document.createElement("div");
  root.id = ROOT_ID;
  root.className = "harmonies-hud-container";
  root.innerHTML = `
    <div class="harmonies-hud-header">
      <span class="harmonies-hud-title">Scores</span>
      <div class="harmonies-hud-actions">
        <button type="button" class="hud-action-btn" id="hud-settings-toggle" title="Settings">⚙️</button>
        <button type="button" class="hud-action-btn" id="hud-collapse-toggle" title="Minimize">—</button>
      </div>
    </div>
    
    <div class="harmonies-hud-body" id="hud-players-list">
      <!-- Dynamically filled by updateScores -->
    </div>

    <div class="harmonies-hud-settings hidden" id="hud-settings-drawer">
      <div class="settings-header">
        <span>Settings</span>
      </div>
      <div class="settings-row">
        <label for="settings-granularity">Granularity</label>
        <select id="settings-granularity">
          <option value="full">Full Grid Breakdown</option>
          <option value="summary">Total & Summary</option>
          <option value="total">Total Score Only</option>
        </select>
      </div>
      <div class="settings-row">
        <label for="settings-opacity">Opacity</label>
        <input type="range" id="settings-opacity" min="30" max="100" value="95" />
      </div>
      <div class="settings-row">
        <label for="settings-boardside">Board Side</label>
        <select id="settings-boardside">
          <option value="auto">Auto Detect</option>
          <option value="sideA">Force Side A</option>
          <option value="sideB">Force Side B</option>
        </select>
      </div>
    </div>
    <div class="harmonies-hud-resizer" id="hud-resizer"></div>
  `;

  document.body.appendChild(root);

  // Load positioning / dimensions
  const savedX = localStorage.getItem("harmonies-hud-x");
  const savedY = localStorage.getItem("harmonies-hud-y");
  if (savedX !== null && savedY !== null) {
    root.style.left = `${savedX}px`;
    root.style.top = `${savedY}px`;
    root.style.right = "auto";
  } else {
    root.style.left = "16px";
    root.style.top = "60px";
  }

  const savedWidth = localStorage.getItem("harmonies-hud-width");
  const savedHeight = localStorage.getItem("harmonies-hud-height");
  if (savedWidth) root.style.width = `${savedWidth}px`;
  if (savedHeight) root.style.height = `${savedHeight}px`;

  // Bind dragging (draggable header)
  const header = root.querySelector(".harmonies-hud-header");
  let isDragging = false;
  let startX = 0, startY = 0;
  let initialLeft = 0, initialTop = 0;

  header.addEventListener("mousedown", (e) => {
    if (e.target.closest("button") || e.target.closest("select") || e.target.closest("input")) return;
    isDragging = true;
    startX = e.clientX;
    startY = e.clientY;
    const rect = root.getBoundingClientRect();
    initialLeft = rect.left;
    initialTop = rect.top;
    root.style.left = `${initialLeft}px`;
    root.style.top = `${initialTop}px`;
    root.style.right = "auto";
    e.preventDefault();
  });

  // Resizing
  const resizer = root.querySelector("#hud-resizer");
  let isResizing = false;
  let startW = 0, startH = 0;

  resizer.addEventListener("mousedown", (e) => {
    isResizing = true;
    startX = e.clientX;
    startY = e.clientY;
    const rect = root.getBoundingClientRect();
    startW = rect.width;
    startH = rect.height;
    e.preventDefault();
    e.stopPropagation();
  });

  document.addEventListener("mousemove", (e) => {
    if (isDragging) {
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      const finalLeft = Math.max(0, Math.min(window.innerWidth - 100, initialLeft + dx));
      const finalTop = Math.max(0, Math.min(window.innerHeight - 50, initialTop + dy));
      root.style.left = `${finalLeft}px`;
      root.style.top = `${finalTop}px`;
      localStorage.setItem("harmonies-hud-x", String(finalLeft));
      localStorage.setItem("harmonies-hud-y", String(finalTop));
    }
    if (isResizing) {
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      const finalW = Math.max(180, startW + dx);
      const finalH = Math.max(80, startH + dy);
      root.style.width = `${finalW}px`;
      root.style.height = `${finalH}px`;
      localStorage.setItem("harmonies-hud-width", String(finalW));
      localStorage.setItem("harmonies-hud-height", String(finalH));
    }
  });

  document.addEventListener("mouseup", () => {
    isDragging = false;
    isResizing = false;
  });

  // Settings Panel State
  const settingsToggle = root.querySelector("#hud-settings-toggle");
  const settingsDrawer = root.querySelector("#hud-settings-drawer");
  settingsToggle.addEventListener("click", () => {
    settingsDrawer.classList.toggle("hidden");
  });

  // Minimize Toggle
  const collapseToggle = root.querySelector("#hud-collapse-toggle");
  collapseToggle.addEventListener("click", () => {
    root.classList.toggle("hud-collapsed");
    collapseToggle.textContent = root.classList.contains("hud-collapsed") ? "＋" : "—";
  });

  // Settings elements handlers
  const granularitySelect = root.querySelector("#settings-granularity");
  const opacityInput = root.querySelector("#settings-opacity");
  const boardsideSelect = root.querySelector("#settings-boardside");

  granularitySelect.value = localStorage.getItem(SETTINGS_KEY_GRANULARITY) || "full";
  opacityInput.value = localStorage.getItem(SETTINGS_KEY_OPACITY) || "95";
  boardsideSelect.value = localStorage.getItem(SETTINGS_KEY_BOARDSIDE) || "auto";

  const applyOpacity = () => {
    root.style.opacity = String(Number(opacityInput.value) / 100);
  };
  applyOpacity();

  granularitySelect.addEventListener("change", () => {
    localStorage.setItem(SETTINGS_KEY_GRANULARITY, granularitySelect.value);
    window.dispatchEvent(new CustomEvent("harmonies-hud-settings-changed"));
  });

  opacityInput.addEventListener("input", () => {
    localStorage.setItem(SETTINGS_KEY_OPACITY, opacityInput.value);
    applyOpacity();
  });

  boardsideSelect.addEventListener("change", () => {
    localStorage.setItem(SETTINGS_KEY_BOARDSIDE, boardsideSelect.value);
    window.dispatchEvent(new CustomEvent("harmonies-hud-settings-changed"));
  });

  // Global listener to re-evaluate scoring when options change
  window.addEventListener("harmonies-hud-settings-changed", () => {
    // Dispatch message to content script to recalculate immediately
    window.dispatchEvent(new CustomEvent("harmonies-score-recalculate"));
  });

  return {
    root,
    updateScores(results) {
      const granularity = granularitySelect.value;
      const listContainer = root.querySelector("#hud-players-list");
      listContainer.innerHTML = "";

      // Adapt column widths dynamically based on number of players to remain compact
      if (results.length > 2) {
        listContainer.style.flexDirection = "column";
      } else {
        listContainer.style.flexDirection = "row";
      }

      results.forEach(player => {
        const bd = player.breakdown;
        const playerDiv = document.createElement("div");
        playerDiv.className = `player-card-hud ${granularity}`;

        // Find player color from BGA DOM
        let nameColor = "#3e2715"; // default ink
        const nameNodes = Array.from(document.querySelectorAll(".player-name a, [id^='player_name_'] a, [id^='player-name-']"));
        for (const n of nameNodes) {
          if (n.textContent.trim().toLowerCase() === player.name.toLowerCase() && n.style.color) {
            nameColor = n.style.color;
            break;
          }
        }

        // Header Row
        const header = document.createElement("div");
        header.className = "player-header-hud";

        const nameSpan = document.createElement("span");
        nameSpan.className = "player-name-hud";
        nameSpan.textContent = player.name;
        nameSpan.style.color = nameColor;
        header.appendChild(nameSpan);

        // Grand Total Score (large hierarchy)
        const totalSpan = document.createElement("span");
        totalSpan.className = "player-total-hud";
        totalSpan.textContent = String(bd.total);
        header.appendChild(totalSpan);

        playerDiv.appendChild(header);

        // Summary Row (Terrain vs Cards) - Medium hierarchy
        if (granularity === "summary" || granularity === "full") {
          const terrTotal = bd.trees + bd.mountains + bd.fields + bd.buildings + bd.water;
          const summaryRow = document.createElement("div");
          summaryRow.className = "player-summary-row";
          summaryRow.innerHTML = `
            <span>T <strong>${terrTotal}</strong></span>
            <span>C <strong>${bd.animals + bd.spirits}</strong></span>
          `;
          playerDiv.appendChild(summaryRow);
        }

        // Full Detailed Grid - Smallest hierarchy
        if (granularity === "full") {
          const detailGrid = document.createElement("div");
          detailGrid.className = "player-detail-grid";

          // Terrains Splatter badging
          const terrains = [
            { key: "tree", val: bd.trees, bg: "var(--color-tree-bg)", text: "var(--color-tree-text)" },
            { key: "mountain", val: bd.mountains, bg: "var(--color-mountain-bg)", text: "var(--color-mountain-text)" },
            { key: "field", val: bd.fields, bg: "var(--color-field-bg)", text: "var(--color-field-text)" },
            { key: "building", val: bd.buildings, bg: "var(--color-building-bg)", text: "var(--color-building-text)" },
            { key: "water", val: bd.water, bg: "var(--color-water-bg)", text: "var(--color-water-text)" }
          ];

          terrains.forEach(t => {
            const row = document.createElement("div");
            row.className = "detail-row-hud";
            row.innerHTML = `
              <div class="icon-label-hud">
                ${SVG_ICONS[t.key]}
              </div>
              <div class="blob-badge-hud" style="background-color: ${t.bg}; color: ${t.text};">
                ${t.val}
              </div>
            `;
            detailGrid.appendChild(row);
          });
          playerDiv.appendChild(detailGrid);

          // Card score bubbles (skip 0 point cards, list completed spirits first)
          const cardsContainer = document.createElement("div");
          cardsContainer.className = "player-cards-bubbles";

          // Read actual card list and filter out 0 points
          const cardList = (bd.cardScores || []).filter(c => c.score > 0);
          
          // Sort: Spirits first
          cardList.sort((a, b) => (b.isSpirit ? 1 : 0) - (a.isSpirit ? 1 : 0));

          cardList.forEach(c => {
            const cardBadge = document.createElement("div");
            cardBadge.className = `card-badge-hud ${c.isSpirit ? "spirit" : "animal"}`;
            cardBadge.innerHTML = `
              ${SVG_ICONS[c.isSpirit ? "spirit" : "card"]}
              <span class="card-score-num">${c.score}</span>
            `;
            cardsContainer.appendChild(cardBadge);
          });

          if (cardList.length > 0) {
            playerDiv.appendChild(cardsContainer);
          }
        }

        listContainer.appendChild(playerDiv);
      });
    }
  };
}
