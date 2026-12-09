/**
 * Controls the Missions Log modal showing active, completed, and upcoming missions.
 */
export class MissionsModalUI {
  /**
   * @param {object} options
   * @param {Document} [options.doc]
   * @param {import("../scenes/GameplayScene.js").GameplayScene} options.gameplayScene
   * @param {() => void} options.onClose
   */
  constructor(options) {
    const doc = options.doc ?? (typeof document !== "undefined" ? document : null);
    this.doc = doc;
    this.gameplayScene = options.gameplayScene;
    this.callbacks = options;

    this.modal = doc?.getElementById("missions-modal") ?? null;
    this.closeBtn = doc?.getElementById("btn-close-missions") ?? null;
    this.listEl = doc?.getElementById("missions-list") ?? null;
    this.summaryEl = doc?.getElementById("missions-completed-summary") ?? null;

    this._cleanups = [];
  }

  /**
   * Bind modal close handlers.
   */
  init() {
    this._bindEvent(this.closeBtn, "click", () => this.close());
    this._bindEvent(this.modal, "click", (e) => {
      if (e.target === this.modal) {
        this.close();
      }
    });
  }

  /**
   * Open the Missions modal and render current mission states.
   */
  open() {
    this.sync();
    if (this.modal) {
      this.modal.hidden = false;
    }
  }

  /**
   * Close the Missions modal.
   * @param {boolean} [notify=true]
   */
  close(notify = true) {
    if (this.modal) {
      this.modal.hidden = true;
    }
    if (notify) {
      this.callbacks.onClose?.();
    }
  }

  /**
   * Check whether the Missions modal is currently open.
   * @returns {boolean}
   */
  isOpen() {
    return Boolean(this.modal && !this.modal.hidden);
  }

  /**
   * Synchronize mission list items and completion counts.
   */
  sync() {
    const summaries = this.gameplayScene.missions.getMissionSummaries();
    const completedCount = summaries.filter((m) => m.status === "completed").length;

    if (this.summaryEl) {
      this.summaryEl.textContent = `${completedCount} / ${summaries.length} Completed`;
    }

    if (this.listEl && this.doc?.createElement) {
      this.listEl.innerHTML = "";
      for (let i = 0; i < summaries.length; i += 1) {
        const m = summaries[i];
        const card = this.doc.createElement("article");
        card.className = "mission-list-item";
        card.dataset.status = m.status;

        const badgeLabel =
          m.status === "completed"
            ? "Completed"
            : m.status === "active"
              ? "Active"
              : "Pending";

        card.innerHTML = `
          <div class="mission-item-top">
            <strong>${i + 1}. ${m.title}</strong>
            <span class="mission-status-badge" data-status="${m.status}">${badgeLabel}</span>
          </div>
          <p>${m.description}</p>
          <small>Reward: ${m.rewardSummary}</small>
        `;
        this.listEl.appendChild(card);
      }
    }
  }

  /**
   * Release bound listeners.
   */
  destroy() {
    for (const off of this._cleanups) {
      off();
    }
    this._cleanups = [];
  }

  _bindEvent(el, type, handler) {
    if (!el || typeof el.addEventListener !== "function") {
      return;
    }
    el.addEventListener(type, handler);
    this._cleanups.push(() => el.removeEventListener?.(type, handler));
  }
}
