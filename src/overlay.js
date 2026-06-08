import { SVG_ICONS } from "./overlayIcons.js";

const ROOT_ID = "harmonies-score-root";
const SETTINGS_KEY_GRANULARITY = "harmonies-score-granularity";
const SETTINGS_KEY_OPACITY = "harmonies-score-opacity";
const SETTINGS_KEY_BOARDSIDE = "harmonies-score-boardside";
const SETTINGS_KEY_SCALE = "harmonies-score-scale";

let baseWidth = 272;
let baseHeight = 280;

/**
 * Recalculates base dimensions of the HUD and applies the current scale transform.
 * @param {HTMLElement} root
 */
function refreshDimensions(root) {
  if (!root) return;
  if (root.classList.contains("hud-collapsed")) {
    root.style.transform = "";
    root.style.width = "";
    root.style.height = "";
    return;
  }

  // 1. Temporarily clear transform and dimensions to let it layout naturally
  root.style.transform = "none";
  root.style.width = "auto";
  root.style.height = "auto";

  // Also clear any legacy styles on body
  const body = root.querySelector(".harmonies-hud-body");
  if (body) {
    body.style.transform = "none";
    body.style.width = "auto";
  }

  // Let browser layout, then measure
  baseWidth = root.offsetWidth;
  baseHeight = root.offsetHeight;

  // 2. Lock in natural sizes
  root.style.width = `${baseWidth}px`;
  root.style.height = `${baseHeight}px`;

  // Apply scale
  const savedScale = localStorage.getItem(SETTINGS_KEY_SCALE);
  let s = savedScale ? parseFloat(savedScale) : 1.0;
  s = Math.max(0.4, Math.min(2.5, s));

  root.style.transform = `scale(${s})`;
  root.style.transformOrigin = "top left";
}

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
      <div class="harmonies-hud-actions">
        <button type="button" class="hud-action-btn" id="hud-settings-toggle" title="Settings">${SVG_ICONS.settings}</button>
        <button type="button" class="hud-action-btn" id="hud-collapse-toggle" title="Minimize">${SVG_ICONS.minimize}</button>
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

  // Resizing with Proportional Scaling
  const resizer = root.querySelector("#hud-resizer");
  let isResizing = false;

  resizer.addEventListener("mousedown", (e) => {
    isResizing = true;
    const rect = root.getBoundingClientRect();
    initialLeft = rect.left;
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
      const visualWidth = Math.max(80, e.clientX - initialLeft);
      let s = visualWidth / baseWidth;
      s = Math.max(0.4, Math.min(2.5, s));
      
      root.style.transform = `scale(${s})`;
      root.style.transformOrigin = "top left";
      localStorage.setItem(SETTINGS_KEY_SCALE, String(s));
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
    refreshDimensions(root);
  });

  // Minimize Toggle
  const collapseToggle = root.querySelector("#hud-collapse-toggle");
  collapseToggle.addEventListener("click", () => {
    root.classList.toggle("hud-collapsed");
    collapseToggle.innerHTML = root.classList.contains("hud-collapsed") ? SVG_ICONS.maximize : SVG_ICONS.minimize;
    refreshDimensions(root);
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
    window.dispatchEvent(new CustomEvent("harmonies-score-recalculate"));
  });

  return {
    root,
    updateScores(results) {
      const granularity = granularitySelect.value;
      const listContainer = root.querySelector("#hud-players-list");
      listContainer.innerHTML = "";

      // Horizontal layout for proportional scaling support
      listContainer.style.flexDirection = "row";

      results.forEach(player => {
        const bd = player.breakdown;
        const playerDiv = document.createElement("div");
        playerDiv.className = `player-card-hud ${granularity}`;

        // Find player color from BGA DOM
        let nameColor = "#3e2715";
        const nameNodes = Array.from(document.querySelectorAll(".player-name a, [id^='player_name_'] a, [id^='player-name-']"));
        for (const n of nameNodes) {
          if (n.textContent.trim().toLowerCase() === player.name.toLowerCase() && n.style.color) {
            nameColor = n.style.color;
            break;
          }
        }

        // Header Row (Name + Grand Total)
        const header = document.createElement("div");
        header.className = "player-header-hud";

        const nameSpan = document.createElement("span");
        nameSpan.className = "player-name-hud";
        nameSpan.textContent = player.name;
        nameSpan.style.color = nameColor;
        header.appendChild(nameSpan);

        const totalSpan = document.createElement("span");
        totalSpan.className = "player-total-hud";
        totalSpan.textContent = String(bd.total);
        header.appendChild(totalSpan);

        playerDiv.appendChild(header);

        // Summary Row (Terrain vs Cards totals)
        const terrTotal = bd.trees + bd.mountains + bd.fields + bd.buildings + bd.water;
        const cardTotal = bd.animals + bd.spirits;
        
        if (granularity === "summary" || granularity === "full") {
          const summaryRow = document.createElement("div");
          summaryRow.className = "player-summary-row";
          summaryRow.innerHTML = `
            <span class="summary-item-hud terr">T <strong>${terrTotal}</strong></span>
            <span class="summary-item-hud card">C <strong>${cardTotal}</strong></span>
          `;
          playerDiv.appendChild(summaryRow);
        }

        // Aligned 2-Column layout under granularity full
        if (granularity === "full") {
          const detailGrid = document.createElement("div");
          detailGrid.className = "player-detail-grid";

          const terrains = [
            { key: "tree", val: bd.trees, bg: "var(--color-tree-bg)", text: "var(--color-tree-text)" },
            { key: "mountain", val: bd.mountains, bg: "var(--color-mountain-bg)", text: "var(--color-mountain-text)" },
            { key: "field", val: bd.fields, bg: "var(--color-field-bg)", text: "var(--color-field-text)" },
            { key: "building", val: bd.buildings, bg: "var(--color-building-bg)", text: "var(--color-building-text)" },
            { key: "water", val: bd.water, bg: "var(--color-water-bg)", text: "var(--color-water-text)" }
          ];

          // Filter out 0 points and sort spirit cards first
          const cardList = (bd.cardScores || []).filter(c => c.score > 0);
          cardList.sort((a, b) => (b.isSpirit ? 1 : 0) - (a.isSpirit ? 1 : 0));

          // Align row-by-row
          const maxRows = Math.max(5, cardList.length);
          for (let i = 0; i < maxRows; i++) {
            const rowDiv = document.createElement("div");
            rowDiv.className = "player-row-item-hud";

            // Left Side: Terrain Splatter cell
            let terrainCellHtml = "";
            if (i < 5) {
              const t = terrains[i];
              terrainCellHtml = `
                <div class="terrain-cell-hud">
                  <div class="terrain-badge-icon" style="color: ${t.text};">${SVG_ICONS[t.key]}</div>
                  <div class="terrain-splatter-hud" style="background-color: ${t.bg}; color: ${t.text};">${t.val}</div>
                </div>
              `;
            } else {
              terrainCellHtml = `<div class="terrain-cell-hud spacer"></div>`;
            }

            // Right Side: Card box cell
            let cardCellHtml = "";
            if (i < cardList.length) {
              const c = cardList[i];
              if (c.isSpirit) {
                cardCellHtml = `
                  <div class="card-cell-hud spirit">
                    <div class="card-badge-icon-hud" style="color: #4a148c;">${SVG_ICONS.spirit}</div>
                    <div class="card-box-hud">${c.score}</div>
                  </div>
                `;
              } else {
                cardCellHtml = `
                  <div class="card-cell-hud">
                    <div class="card-box-hud">${c.score}</div>
                  </div>
                `;
              }
            } else {
              cardCellHtml = `<div class="card-cell-hud spacer"></div>`;
            }

            rowDiv.innerHTML = terrainCellHtml + cardCellHtml;
            detailGrid.appendChild(rowDiv);
          }

          playerDiv.appendChild(detailGrid);
        }

        listContainer.appendChild(playerDiv);
      });

      refreshDimensions(root);
    }
  };
}
