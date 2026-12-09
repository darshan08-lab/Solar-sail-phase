import { MAX_UPGRADE_LEVEL } from "../sail/SailSystem.js";

const SHIP_UPGRADE_KEYS = ["hull", "capacitor", "thruster"];

/**
 * Controls the Resources, Ship Improvements, and Pilot Progression modal.
 */
export class ProgressionModalUI {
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

    this.modal = doc?.getElementById("inventory-modal") ?? null;
    this.closeBtn = doc?.getElementById("btn-close-inventory") ?? null;

    this.rankEl = doc?.getElementById("prog-rank") ?? null;
    this.xpEl = doc?.getElementById("prog-xp") ?? null;
    this.xpBarEl = doc?.getElementById("prog-xp-bar") ?? null;
    this.statsEl = doc?.getElementById("prog-stats-summary") ?? null;

    this.solarEl = doc?.getElementById("inv-solar-energy") ?? null;
    this.metalEl = doc?.getElementById("inv-metal") ?? null;
    this.researchEl = doc?.getElementById("inv-research") ?? null;
    this.repairMatEl = doc?.getElementById("inv-repair-mat") ?? null;
    this.navCompEl = doc?.getElementById("inv-nav-comp") ?? null;

    this.resourceRepairBtn = doc?.getElementById("btn-resource-repair") ?? null;
    this.craftKitBtn = doc?.getElementById("btn-craft-repair-kit") ?? null;
    this.sailResourceUpgradeBtn =
      doc?.getElementById("btn-resource-sail-upgrade") ?? null;
    this.sailResourceLevelEl =
      doc?.getElementById("resource-sail-level") ?? null;

    this.shipUpgradeBtns = new Map();
    this.shipUpgradeLevelEls = new Map();
    for (const key of SHIP_UPGRADE_KEYS) {
      this.shipUpgradeBtns.set(
        key,
        doc?.getElementById(`btn-ship-upgrade-${key}`) ?? null
      );
      this.shipUpgradeLevelEls.set(
        key,
        doc?.getElementById(`ship-${key}-level`) ?? null
      );
    }

    this._cleanups = [];
  }

  /**
   * Bind modal close, resource crafting/repair, and ship upgrade listeners.
   */
  init() {
    this._bindEvent(this.closeBtn, "click", () => this.close());
    this._bindEvent(this.modal, "click", (e) => {
      if (e.target === this.modal) {
        this.close();
      }
    });

    this._bindEvent(this.resourceRepairBtn, "click", () => {
      const res = this.gameplayScene.ship.progression.repairWithResources(
        this.gameplayScene.ship
      );
      if (res.success) {
        this.sync();
        this.callbacks.onChanged?.();
      }
    });

    this._bindEvent(this.craftKitBtn, "click", () => {
      const ok = this.gameplayScene.ship.progression.craftRepairKit(
        this.gameplayScene.ship.damage
      );
      if (ok) {
        this.sync();
        this.callbacks.onChanged?.();
      }
    });

    this._bindEvent(this.sailResourceUpgradeBtn, "click", () => {
      const res =
        this.gameplayScene.ship.progression.purchaseSailUpgradeWithResources(
          this.gameplayScene.ship.sail
        );
      if (res.success) {
        this.sync();
        this.callbacks.onChanged?.();
      }
    });

    for (const key of SHIP_UPGRADE_KEYS) {
      this._bindEvent(this.shipUpgradeBtns.get(key), "click", () => {
        const res = this.gameplayScene.ship.progression.purchaseShipUpgrade(
          key,
          this.gameplayScene.ship
        );
        if (res.success) {
          this.sync();
          this.callbacks.onChanged?.();
        }
      });
    }
  }

  /**
   * Open the Resources & Progression modal and refresh values.
   */
  open() {
    this.sync();
    if (this.modal) {
      this.modal.hidden = false;
    }
  }

  /**
   * Close the Resources & Progression modal.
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
   * Check whether the modal is currently open.
   * @returns {boolean}
   */
  isOpen() {
    return Boolean(this.modal && !this.modal.hidden);
  }

  /**
   * Synchronize rank, inventory counts, repair buttons, and ship improvements.
   */
  sync() {
    const ship = this.gameplayScene.ship;
    const prog = ship.progression;
    prog.syncSolarEnergy(ship.energy);

    const rank = prog.getRankProgress();
    if (this.rankEl) {
      this.rankEl.textContent = rank.rankName;
    }
    if (this.xpEl) {
      this.xpEl.textContent = rank.nextRankXp
        ? `${rank.xp} / ${rank.nextRankXp} XP`
        : `${rank.xp} XP (Max Rank)`;
    }
    if (this.xpBarEl) {
      this.xpBarEl.style.width = `${Math.round(rank.progress * 100)}%`;
    }
    if (this.statsEl) {
      this.statsEl.textContent = `Missions: ${prog.stats.missionsCompleted} · Beacons: ${prog.stats.beaconsReached} · Salvage: ${prog.stats.debrisSalvaged} · Upgrades: ${prog.stats.upgradesPurchased}`;
    }

    const inv = prog.inventory;
    if (this.solarEl) this.solarEl.textContent = `${inv.solarEnergy}%`;
    if (this.metalEl) this.metalEl.textContent = String(inv.metalFragments);
    if (this.researchEl) this.researchEl.textContent = String(inv.researchData);
    if (this.repairMatEl) this.repairMatEl.textContent = String(inv.repairMaterials);
    if (this.navCompEl) this.navCompEl.textContent = String(inv.navigationComponents);

    const needsRepair =
      ship.hull < ship.maxHull ||
      ship.sail.durability < ship.sail.getMaxDurability();
    if (this.resourceRepairBtn) {
      this.resourceRepairBtn.disabled =
        inv.repairMaterials < 3 || !needsRepair;
    }
    if (this.craftKitBtn) {
      this.craftKitBtn.disabled =
        inv.metalFragments < 4 || inv.repairMaterials < 3;
    }

    const levelMap = {
      hull: prog.shipUpgrades.hullLevel,
      capacitor: prog.shipUpgrades.capacitorLevel,
      thruster: prog.shipUpgrades.thrusterLevel,
    };

    for (const key of SHIP_UPGRADE_KEYS) {
      const lv = levelMap[key];
      const lvEl = this.shipUpgradeLevelEls.get(key);
      if (lvEl) {
        lvEl.textContent = `Lv ${lv}/${MAX_UPGRADE_LEVEL}`;
      }
      const btn = this.shipUpgradeBtns.get(key);
      if (!btn) continue;
      const cost = prog.getShipUpgradeCost(key);
      if (!cost) {
        btn.textContent = "Maxed";
        btn.disabled = true;
      } else {
        btn.textContent = `Upgrade (${cost.amount} ${cost.resourceLabel})`;
        btn.disabled = inv[cost.resourceKey] < cost.amount;
      }
    }

    const effLv = ship.sail.efficiencyLevel;
    if (this.sailResourceLevelEl) {
      this.sailResourceLevelEl.textContent = `Lv ${effLv}/${MAX_UPGRADE_LEVEL}`;
    }
    if (this.sailResourceUpgradeBtn) {
      if (effLv >= MAX_UPGRADE_LEVEL) {
        this.sailResourceUpgradeBtn.textContent = "Maxed";
        this.sailResourceUpgradeBtn.disabled = true;
      } else {
        const m = 6 * effLv;
        const r = 3 * effLv;
        const n = 2 * effLv;
        this.sailResourceUpgradeBtn.textContent = `Upgrade (${m}M ${r}R ${n}N)`;
        this.sailResourceUpgradeBtn.disabled =
          inv.metalFragments < m ||
          inv.researchData < r ||
          inv.navigationComponents < n;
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
