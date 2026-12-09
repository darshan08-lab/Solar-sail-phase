import { MAX_UPGRADE_LEVEL, SAIL_MATERIALS } from "../sail/SailSystem.js";

const MATERIAL_IDS = Object.keys(SAIL_MATERIALS);
const UPGRADE_KEYS = ["strength", "responsiveness", "efficiency"];

/**
 * Controls the Sail Management & Upgrades Hangar modal.
 */
export class SailManagerUI {
  /**
   * @param {object} options
   * @param {Document} [options.doc]
   * @param {import("../scenes/GameplayScene.js").GameplayScene} options.gameplayScene
   * @param {() => void} options.onClose
   * @param {() => void} options.onChanged
   */
  constructor(options) {
    const doc = options.doc ?? (typeof document !== "undefined" ? document : null);
    this.doc = doc;
    this.gameplayScene = options.gameplayScene;
    this.callbacks = options;

    this.modal = doc?.getElementById("sail-hangar-modal") ?? null;
    this.closeBtn = doc?.getElementById("btn-close-hangar") ?? null;
    this.creditsEl = doc?.getElementById("hangar-credits") ?? null;
    this.materialNameEl = doc?.getElementById("hangar-material-name") ?? null;
    this.durabilityEl = doc?.getElementById("hangar-durability") ?? null;
    this.durabilityBarEl = doc?.getElementById("hangar-durability-bar") ?? null;

    this.foldBtn = doc?.getElementById("btn-hangar-fold") ?? null;
    this.repairBtn = doc?.getElementById("btn-hangar-repair") ?? null;
    this.useKitBtn = doc?.getElementById("btn-hangar-use-kit") ?? null;
    this.systemStatusEl = doc?.getElementById("hangar-system-status") ?? null;
    this.angleSlider = doc?.getElementById("hangar-sail-angle") ?? null;
    this.angleValueEl = doc?.getElementById("hangar-sail-angle-value") ?? null;

    this.materialButtons = new Map();
    for (const id of MATERIAL_IDS) {
      this.materialButtons.set(
        id,
        doc?.getElementById(`btn-material-${id}`) ?? null
      );
    }

    this.upgradeButtons = new Map();
    this.upgradeLevelEls = new Map();
    for (const key of UPGRADE_KEYS) {
      this.upgradeButtons.set(
        key,
        doc?.getElementById(`btn-upgrade-${key}`) ?? null
      );
      this.upgradeLevelEls.set(
        key,
        doc?.getElementById(`upgrade-${key}-level`) ?? null
      );
    }

    this._cleanups = [];
  }

  /**
   * Bind click/input handlers for materials, upgrades, repair, folding, and angle trim.
   */
  init() {
    this._bindEvent(this.closeBtn, "click", () => this.close());
    this._bindEvent(this.modal, "click", (e) => {
      if (e.target === this.modal) {
        this.close();
      }
    });

    this._bindEvent(this.foldBtn, "click", () => {
      this.gameplayScene.toggleSailDeployment();
      this.sync();
      this.callbacks.onChanged?.();
    });

    this._bindEvent(this.repairBtn, "click", () => {
      const res = this.gameplayScene.ship.sail.repairInHangar();
      if (res.success) {
        this.sync();
        this.callbacks.onChanged?.();
      }
    });

    this._bindEvent(this.useKitBtn, "click", () => {
      const res = this.gameplayScene.useRepairKit();
      if (res.success) {
        this.sync();
        this.callbacks.onChanged?.();
      }
    });

    this._bindEvent(this.angleSlider, "input", () => {
      const deg = Number(this.angleSlider.value);
      this.gameplayScene.ship.setSailAngle(deg);
      this.gameplayScene.ship.visualSailAngle = deg;
      this.sync();
      this.callbacks.onChanged?.();
    });

    for (const id of MATERIAL_IDS) {
      const btn = this.materialButtons.get(id);
      this._bindEvent(btn, "click", () => {
        const res = this.gameplayScene.ship.sail.selectMaterial(id);
        if (res.success) {
          this.sync();
          this.callbacks.onChanged?.();
        }
      });
    }

    for (const key of UPGRADE_KEYS) {
      const btn = this.upgradeButtons.get(key);
      this._bindEvent(btn, "click", () => {
        const res = this.gameplayScene.ship.sail.purchaseUpgrade(key);
        if (res.success) {
          this.sync();
          this.callbacks.onChanged?.();
        }
      });
    }
  }

  /**
   * Open the Sail Hangar modal and synchronize controls.
   */
  open() {
    this.sync();
    if (this.modal) {
      this.modal.hidden = false;
    }
  }

  /**
   * Close the Sail Hangar modal.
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
   * Check whether the Sail Hangar modal is currently open.
   * @returns {boolean}
   */
  isOpen() {
    return Boolean(this.modal && !this.modal.hidden);
  }

  /**
   * Refresh all status readouts, material buttons, and upgrade buttons from SailSystem.
   */
  sync() {
    const ship = this.gameplayScene.ship;
    const sail = ship.sail;
    const mat = sail.getMaterial();
    const maxDur = sail.getMaxDurability();
    const integrityPct = Math.round(sail.getIntegrityRatio() * 100);

    if (this.creditsEl) {
      this.creditsEl.textContent = `${sail.credits} Cr`;
    }
    if (this.materialNameEl) {
      this.materialNameEl.textContent = mat.name;
    }
    if (this.durabilityEl) {
      this.durabilityEl.textContent = `${Math.round(sail.durability)} / ${maxDur} (${integrityPct}%)`;
    }
    if (this.durabilityBarEl) {
      this.durabilityBarEl.style.width = `${integrityPct}%`;
      this.durabilityBarEl.dataset.low = String(integrityPct < 35);
    }

    if (this.foldBtn) {
      this.foldBtn.textContent = sail.isDeployed
        ? "Fold Sail (Deployed)"
        : "Deploy Sail (Folded)";
      this.foldBtn.setAttribute("aria-pressed", String(!sail.isDeployed));
    }

    const repairCost = sail.getHangarRepairCost();
    if (this.repairBtn) {
      if (repairCost === 0) {
        this.repairBtn.textContent = "Integrity 100%";
        this.repairBtn.disabled = true;
      } else {
        this.repairBtn.textContent = `Repair Sail (${repairCost} Cr)`;
        this.repairBtn.disabled = sail.credits < repairCost;
      }
    }

    const kits = ship.damage.repairKits;
    const needsAnyRepair =
      ship.hull < ship.maxHull || sail.durability < maxDur;
    if (this.useKitBtn) {
      this.useKitBtn.textContent = `Use Repair Kit (${kits})`;
      this.useKitBtn.disabled = kits <= 0 || !needsAnyRepair;
    }

    if (this.systemStatusEl) {
      const failures = ship.damage.getActiveFailures(
        ship.hull / ship.maxHull,
        sail.getIntegrityRatio()
      );
      this.systemStatusEl.textContent =
        failures.length > 0
          ? `Faults: ${failures.map((f) => f.label).join(", ")}`
          : `All Systems Nominal · Hull ${Math.round(ship.hull)}%`;
    }

    if (this.angleSlider) {
      this.angleSlider.value = String(Math.round(ship.sailAngle));
    }
    if (this.angleValueEl) {
      const sign = ship.sailAngle > 0.5 ? "+" : "";
      this.angleValueEl.textContent = `${sign}${Math.round(ship.sailAngle)}°`;
    }

    for (const id of MATERIAL_IDS) {
      const btn = this.materialButtons.get(id);
      if (!btn) {
        continue;
      }
      const m = SAIL_MATERIALS[id];
      const unlocked = sail.unlockedMaterials.has(id);
      const equipped = sail.materialId === id;

      if (equipped) {
        btn.textContent = "Equipped";
        btn.disabled = true;
      } else if (unlocked) {
        btn.textContent = "Equip";
        btn.disabled = false;
      } else {
        btn.textContent = `Unlock (${m.cost} Cr)`;
        btn.disabled = sail.credits < m.cost;
      }
    }

    const levelMap = {
      strength: sail.strengthLevel,
      responsiveness: sail.responsivenessLevel,
      efficiency: sail.efficiencyLevel,
    };

    for (const key of UPGRADE_KEYS) {
      const level = levelMap[key];
      const levelEl = this.upgradeLevelEls.get(key);
      if (levelEl) {
        levelEl.textContent = `Lv ${level}/${MAX_UPGRADE_LEVEL}`;
      }

      const btn = this.upgradeButtons.get(key);
      if (!btn) {
        continue;
      }
      const cost = sail.getUpgradeCost(key);
      if (cost === null) {
        btn.textContent = "Maxed";
        btn.disabled = true;
      } else {
        btn.textContent = `Upgrade (${cost} Cr)`;
        btn.disabled = sail.credits < cost;
      }
    }
  }

  /**
   * Release DOM listeners.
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
