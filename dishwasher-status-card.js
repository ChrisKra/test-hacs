/**
 * Dishwasher Status Card
 * A custom Lovelace card for Home Assistant showing an appliance's
 * running status, current program, completion badge and a progress bar.
 *
 * Originally built as a `custom:button-card` template, ported to a
 * standalone, dependency-free custom card so it can be distributed
 * and installed via HACS.
 *
 * Repo layout expected by HACS:
 *   dishwasher-status-card.js   <- this file
 *   hacs.json
 *   README.md
 */

const CARD_VERSION = "1.0.0";

console.info(
  `%c DISHWASHER-STATUS-CARD %c v${CARD_VERSION} `,
  "color: white; background: #44739e; font-weight: 700;",
  "color: #44739e; background: white; font-weight: 700;"
);

class DishwasherStatusCard extends HTMLElement {
  // ---------------------------------------------------------------------
  // Lifecycle
  // ---------------------------------------------------------------------
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._hass = null;
    this._config = null;
    this._built = false;
  }

  setConfig(config) {
    if (!config || !config.entity) {
      throw new Error("dishwasher-status-card: you must define an `entity`");
    }

    this._config = {
      name: "Dishwasher",
      icon: "mdi:dishwasher",
      // Optional related entities. Leave unset to hide that piece of info.
      program_entity: null,
      done_at_entity: null,
      progress_entity: null,
      remaining_entity: null,
      // Entity used to detect a Home Assistant restart, so a device that
      // was already "off" before HA restarted isn't shown as "just done".
      uptime_entity: null,
      // How long after turning off the card still shows the "Done" badge.
      done_window_minutes: 60,
      // Colors (defaults match the original button-card design).
      color_running: "#44739e",
      color_done: "#4caf50",
      color_idle: "#9e9e9e",
      // Open the more-info dialog on tap.
      tap_action: true,
      ...config,
    };

    this._built = false;
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._built) {
      this._render();
    }
    this._update();
  }

  getCardSize() {
    return 3;
  }

  static getConfigElement() {
    return null;
  }

  static getStubConfig(hass) {
    const entities = hass ? Object.keys(hass.states) : [];
    const guess = entities.find(
      (e) => e.startsWith("binary_sensor.") && /dish|geschirr/i.test(e)
    );
    return {
      entity: guess || "binary_sensor.dishwasher_running",
      name: "Dishwasher",
      icon: "mdi:dishwasher",
    };
  }

  // ---------------------------------------------------------------------
  // Static shell (built once per config change)
  // ---------------------------------------------------------------------
  _render() {
    const cfg = this._config;

    const style = document.createElement("style");
    style.textContent = `
      :host {
        display: block;
      }
      ha-card {
        padding: 9px;
        cursor: ${cfg.tap_action ? "pointer" : "default"};
        transition: padding 0.2s ease;
      }
      ha-card.is-on {
        padding: 14px 9px 12px 9px;
      }
      .grid {
        display: grid;
        grid-template-areas:
          "icon name"
          "icon secondary"
          "bar bar";
        grid-template-columns: 40px 1fr;
        grid-template-rows: 36px auto auto;
        align-items: center;
      }
      .icon-cell {
        grid-area: icon;
        justify-self: start;
        align-self: start;
        width: 36px;
        height: 36px;
        position: relative;
      }
      .icon-circle {
        width: 36px;
        height: 36px;
        border-radius: 18px;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: background 0.2s ease;
      }
      .icon-circle ha-icon {
        --mdc-icon-size: 24px;
        width: 24px;
        height: 24px;
      }
      .badge {
        position: absolute;
        top: 0px;
        right: 0px;
        width: 14px;
        height: 14px;
        border-radius: 50%;
        background: var(--dsc-color-done);
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 0 0 2px var(--card-background-color, white);
      }
      .badge svg {
        width: 9px;
        height: 9px;
        display: block;
      }
      .name {
        grid-area: name;
        justify-self: start;
        font-size: 14px;
        font-weight: 500;
        padding-bottom: 5px;
        margin-left: 6px;
        color: var(--primary-text-color);
      }
      .secondary {
        grid-area: secondary;
        justify-self: start;
        align-self: start;
        font-size: 12px;
        margin-left: 6px;
        margin-top: -6px;
        color: var(--secondary-text-color);
      }
      .bar-wrap {
        grid-area: bar;
        justify-self: start;
        margin-top: 14px;
        width: 100%;
        border-radius: 12px;
        background-color: var(--dsc-bar-bg);
        height: 42px;
        overflow: hidden;
        display: none;
      }
      .bar-wrap.show {
        display: block;
      }
      .bar-outer {
        position: relative;
        width: 100%;
        height: 42px;
      }
      .bar-time-track {
        position: absolute;
        z-index: 1;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: flex-end;
        padding-right: 14px;
        box-sizing: border-box;
        color: var(--dsc-color-running-fade);
        font-weight: 500;
        font-size: 14px;
      }
      .bar-fill {
        position: absolute;
        z-index: 2;
        left: 0;
        top: 0;
        height: 42px;
        background: var(--dsc-color-running);
        border-radius: 12px;
        overflow: hidden;
        transition: width 0.6s ease;
      }
      .bar-fill-inner {
        height: 42px;
        display: flex;
        align-items: center;
        justify-content: flex-end;
        padding-right: 14px;
        box-sizing: border-box;
        color: white;
        font-weight: 500;
        font-size: 14px;
      }
      .bar-fill-inner ha-icon,
      .bar-time-track ha-icon {
        width: 16px;
        height: 16px;
        margin-right: 3px;
        display: inline-block;
        position: relative;
        top: -1px;
        vertical-align: middle;
      }
    `;

    const card = document.createElement("ha-card");
    card.innerHTML = `
      <div class="grid">
        <div class="icon-cell">
          <div class="icon-circle">
            <ha-icon icon="${cfg.icon}"></ha-icon>
          </div>
        </div>
        <div class="name">${cfg.name}</div>
        <div class="secondary"></div>
        <div class="bar-wrap">
          <div class="bar-outer">
            <div class="bar-time-track"></div>
            <div class="bar-fill">
              <div class="bar-fill-inner"></div>
            </div>
          </div>
        </div>
      </div>
    `;

    if (cfg.tap_action) {
      card.addEventListener("click", () => {
        if (!this._hass) return;
        const ev = new Event("hass-more-info", {
          bubbles: true,
          composed: true,
        });
        ev.detail = { entityId: cfg.entity };
        this.shadowRoot.dispatchEvent(ev);
      });
    }

    this.shadowRoot.innerHTML = "";
    this.shadowRoot.appendChild(style);
    this.shadowRoot.appendChild(card);

    this._els = {
      card,
      iconCircle: card.querySelector(".icon-circle"),
      icon: card.querySelector(".icon-circle ha-icon"),
      iconCell: card.querySelector(".icon-cell"),
      name: card.querySelector(".name"),
      secondary: card.querySelector(".secondary"),
      barWrap: card.querySelector(".bar-wrap"),
      barTimeTrack: card.querySelector(".bar-time-track"),
      barFill: card.querySelector(".bar-fill"),
      barFillInner: card.querySelector(".bar-fill-inner"),
    };

    this._built = true;
  }

  // ---------------------------------------------------------------------
  // Dynamic update (runs on every hass change)
  // ---------------------------------------------------------------------
  _update() {
    if (!this._hass || !this._built) return;
    const hass = this._hass;
    const cfg = this._config;
    const els = this._els;

    const stateObj = hass.states[cfg.entity];
    if (!stateObj) {
      els.secondary.textContent = "Entity not found";
      return;
    }

    const isOn = stateObj.state === "on";

    // --- "just finished" detection ---------------------------------
    const lastChanged = new Date(stateObj.last_changed);
    const offMinutes = (Date.now() - lastChanged.getTime()) / 60000;

    let haJustStarted = false;
    if (cfg.uptime_entity && hass.states[cfg.uptime_entity]) {
      const uptimeState = hass.states[cfg.uptime_entity].state;
      const uptimeDate = new Date(uptimeState);
      if (!isNaN(uptimeDate.getTime())) {
        haJustStarted =
          (Date.now() - uptimeDate.getTime()) / 60000 < 60;
      }
    }

    const done =
      !isOn && offMinutes < cfg.done_window_minutes && !haJustStarted;

    // --- colors -------------------------------------------------------
    const iconColor = isOn
      ? cfg.color_running
      : done
      ? cfg.color_done
      : cfg.color_idle;
    const bgColor = isOn
      ? this._rgba(cfg.color_running, 0.2)
      : done
      ? this._rgba(cfg.color_done, 0.2)
      : this._rgba(cfg.color_idle, 0.2);

    this.shadowRoot.host.style.setProperty(
      "--dsc-color-running",
      cfg.color_running
    );
    this.shadowRoot.host.style.setProperty(
      "--dsc-color-running-fade",
      this._rgba(cfg.color_running, 0.7)
    );
    this.shadowRoot.host.style.setProperty("--dsc-color-done", cfg.color_done);
    this.shadowRoot.host.style.setProperty(
      "--dsc-bar-bg",
      this._rgba(cfg.color_running, 0.2)
    );

    els.card.classList.toggle("is-on", isOn);
    els.iconCircle.style.background = bgColor;
    els.icon.style.color = iconColor;

    // badge (checkmark) on the icon when just finished
    let badge = els.iconCell.querySelector(".badge");
    if (done) {
      if (!badge) {
        badge = document.createElement("div");
        badge.className = "badge";
        badge.innerHTML = `
          <svg viewBox="0 0 24 24">
            <polyline points="4,13 9,18 20,6" fill="none" stroke="white" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>`;
        els.iconCell.appendChild(badge);
      }
    } else if (badge) {
      badge.remove();
    }

    // --- secondary line -------------------------------------------------
    if (isOn) {
      const parts = [];
      const program = cfg.program_entity && hass.states[cfg.program_entity];
      const doneAt = cfg.done_at_entity && hass.states[cfg.done_at_entity];
      if (program && this._valid(program.state)) parts.push(program.state);
      if (doneAt && this._valid(doneAt.state))
        parts.push(`Done at ${doneAt.state}`);
      els.secondary.textContent = parts.join("  ·  ");
    } else {
      els.secondary.textContent = done ? "Off · Done" : "Off";
    }

    // --- progress bar -----------------------------------------------
    if (isOn && cfg.progress_entity) {
      els.barWrap.classList.add("show");

      const progressState = hass.states[cfg.progress_entity];
      const percent = progressState ? parseInt(progressState.state) || 0 : 0;
      const clamped = Math.max(0, Math.min(100, percent));

      const remainingState =
        cfg.remaining_entity && hass.states[cfg.remaining_entity];
      const timeValid =
        remainingState && this._valid(remainingState.state);

      const timeHtml = timeValid
        ? `<ha-icon icon="mdi:timer-outline"></ha-icon><span>${remainingState.state}</span>`
        : "";

      els.barTimeTrack.innerHTML = timeHtml;
      els.barFillInner.innerHTML = timeHtml;
      els.barFill.style.width = `${clamped}%`;

      // Keep the time label visually centered within the filled portion
      // by inverse-scaling the inner width, matching the original card.
      const innerWidth = clamped > 0 ? 10000 / clamped : 10000;
      els.barFillInner.style.width = `${innerWidth}%`;
    } else {
      els.barWrap.classList.remove("show");
    }
  }

  // ---------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------
  _valid(v) {
    return v !== undefined && v !== null && v !== "unavailable" && v !== "unknown" && v !== "";
  }

  _rgba(hex, alpha) {
    const h = hex.replace("#", "");
    const bigint = parseInt(
      h.length === 3
        ? h
            .split("")
            .map((c) => c + c)
            .join("")
        : h,
      16
    );
    const r = (bigint >> 16) & 255;
    const g = (bigint >> 8) & 255;
    const b = bigint & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
}

customElements.define("dishwasher-status-card", DishwasherStatusCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "dishwasher-status-card",
  name: "Dishwasher Status Card",
  description:
    "Shows an appliance's running status, current program, remaining time and a 'just finished' badge.",
  preview: false,
});
