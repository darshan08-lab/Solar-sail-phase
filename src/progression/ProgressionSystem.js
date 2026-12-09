import { clamp } from "../utils/math.js";
import { MAX_UPGRADE_LEVEL } from "../sail/SailSystem.js";

export const PILOT_RANKS = Object.freeze([
  { name: "Solar Cadet", minXp: 0 },
  { name: "Star Navigator", minXp: 150 },
  { name: "Wind Captain", minXp: 380 },
  { name: "Deep Voyager", minXp: 700 },
  { name: "Helios Pioneer", minXp: 1150 },
]);

export const SHIP_IMPROVEMENT_DEFS = Object.freeze({
  hull: {
    key: "hullLevel",
    label: "Reinforced Hull Plating",
    description: "+25 Max Ship Health per level.",
    resourceKey: "metalFragments",
    resourceLabel: "Metal",
    baseCost: 10,
  },
  capacitor: {
    key: "capacitorLevel",
    label: "Ion Capacitor Core",
    description: "+16% Energy Recharge & -12% Boost Drain per level.",
    resourceKey: "researchData",
    resourceLabel: "Research",
    baseCost: 5,
  },
  thruster: {
    key: "thrusterLevel",
    label: "Gyroscopic Thrusters",
    description: "+14% Turn Rate & +8% Max Speed per level.",
    resourceKey: "navigationComponents",
    resourceLabel: "Nav",
    baseCost: 5,
  },
});

/**
 * Manages the 5 space resources, ship improvements, resource-backed repairs/upgrades,
 * and pilot progression tracking.
 */
export class ProgressionSystem {
  /**
   * @param {object} [options]
   */
  constructor(options = {}) {
    this.reset(options);
  }

  /**
   * Reset resource inventory, ship upgrade levels, XP, and expedition stats.
   * @param {object} [options]
   */
  reset(options = {}) {
    this.inventory = {
      solarEnergy: Math.max(0, options.solarEnergy ?? 85),
      metalFragments: Math.max(0, options.metalFragments ?? 12),
      researchData: Math.max(0, options.researchData ?? 4),
      repairMaterials: Math.max(0, options.repairMaterials ?? 4),
      navigationComponents: Math.max(0, options.navigationComponents ?? 4),
    };

    this.shipUpgrades = {
      hullLevel: clamp(options.hullLevel ?? 1, 1, MAX_UPGRADE_LEVEL),
      capacitorLevel: clamp(options.capacitorLevel ?? 1, 1, MAX_UPGRADE_LEVEL),
      thrusterLevel: clamp(options.thrusterLevel ?? 1, 1, MAX_UPGRADE_LEVEL),
    };

    this.xp = Math.max(0, options.xp ?? 0);
    this.stats = {
      beaconsReached: 0,
      debrisSalvaged: 0,
      probesScanned: 0,
      passagesCleared: 0,
      missionsCompleted: 0,
      upgradesPurchased: 0,
      ...(options.stats ?? {}),
    };
  }

  /**
   * Synchronize tracked solarEnergy inventory with ship capacitor energy.
   * @param {number} shipEnergy
   */
  syncSolarEnergy(shipEnergy) {
    this.inventory.solarEnergy = Math.round(clamp(shipEnergy, 0, 100));
  }

  /**
   * Add collected resources to inventory and grant progression XP.
   * @param {Partial<typeof this.inventory>} bundle
   * @param {number} [xpGain=0]
   */
  addResources(bundle = {}, xpGain = 0) {
    for (const [key, amount] of Object.entries(bundle)) {
      if (key in this.inventory && Number(amount) > 0) {
        this.inventory[key] += Number(amount);
      }
    }
    if (xpGain > 0) {
      this.xp += Math.round(xpGain);
    }
  }

  /**
   * Grant XP directly and return updated rank summary.
   * @param {number} amount
   * @returns {object}
   */
  addXp(amount) {
    if (amount > 0) {
      this.xp += Math.round(amount);
    }
    return this.getRankProgress();
  }

  /**
   * Compute current pilot rank and progress toward next rank.
   * @returns {{ rankName: string, nextRankName: string | null, xp: number, nextRankXp: number | null, progress: number }}
   */
  getRankProgress() {
    let current = PILOT_RANKS[0];
    let next = null;

    for (let i = 0; i < PILOT_RANKS.length; i += 1) {
      if (this.xp >= PILOT_RANKS[i].minXp) {
        current = PILOT_RANKS[i];
        next = PILOT_RANKS[i + 1] ?? null;
      }
    }

    const span = next ? Math.max(1, next.minXp - current.minXp) : 1;
    const progress = next
      ? clamp((this.xp - current.minXp) / span, 0, 1)
      : 1;

    return {
      rankName: current.name,
      nextRankName: next ? next.name : null,
      xp: this.xp,
      nextRankXp: next ? next.minXp : null,
      progress,
    };
  }

  /**
   * Compute physics & hull bonuses granted by Ship Improvements.
   * @returns {{ maxHullBonus: number, rechargeMult: number, boostCostMult: number, turnMult: number, maxSpeedMult: number }}
   */
  getShipModifiers() {
    const { hullLevel, capacitorLevel, thrusterLevel } = this.shipUpgrades;
    return {
      maxHullBonus: (hullLevel - 1) * 25,
      rechargeMult: 1 + (capacitorLevel - 1) * 0.16,
      boostCostMult: Math.max(0.55, 1 - (capacitorLevel - 1) * 0.12),
      turnMult: 1 + (thrusterLevel - 1) * 0.14,
      maxSpeedMult: 1 + (thrusterLevel - 1) * 0.08,
    };
  }

  /**
   * Return the resource cost for a ship improvement, or null if maxed.
   * @param {"hull" | "capacitor" | "thruster"} category
   * @returns {{ resourceKey: string, resourceLabel: string, amount: number } | null}
   */
  getShipUpgradeCost(category) {
    const def = SHIP_IMPROVEMENT_DEFS[category];
    if (!def) {
      return null;
    }
    const level = this.shipUpgrades[def.key];
    if (level >= MAX_UPGRADE_LEVEL) {
      return null;
    }
    return {
      resourceKey: def.resourceKey,
      resourceLabel: def.resourceLabel,
      amount: def.baseCost * level,
    };
  }

  /**
   * Purchase a Ship Improvement using collected space resources.
   * @param {"hull" | "capacitor" | "thruster"} category
   * @param {import("../entities/Spaceship.js").Spaceship} [ship]
   * @returns {{ success: boolean, level: number, cost: object | null }}
   */
  purchaseShipUpgrade(category, ship = null) {
    const def = SHIP_IMPROVEMENT_DEFS[category];
    if (!def) {
      return { success: false, level: 1, cost: null };
    }
    const cost = this.getShipUpgradeCost(category);
    if (!cost || this.inventory[cost.resourceKey] < cost.amount) {
      return { success: false, level: this.shipUpgrades[def.key], cost };
    }

    this.inventory[cost.resourceKey] -= cost.amount;
    this.shipUpgrades[def.key] += 1;
    this.stats.upgradesPurchased += 1;
    this.xp += 35;

    if (ship && category === "hull") {
      ship.maxHull = 100 + this.getShipModifiers().maxHullBonus;
      ship.hull = clamp(ship.hull + 25, 0, ship.maxHull);
    }

    return { success: true, level: this.shipUpgrades[def.key], cost };
  }

  /**
   * Upgrade Sail Wind Efficiency directly using collected space resources (instead of credits).
   * @param {import("../sail/SailSystem.js").SailSystem} sail
   * @returns {{ success: boolean, level: number }}
   */
  purchaseSailUpgradeWithResources(sail) {
    if (!sail || sail.efficiencyLevel >= MAX_UPGRADE_LEVEL) {
      return { success: false, level: sail?.efficiencyLevel ?? 1 };
    }
    const reqMetal = 6 * sail.efficiencyLevel;
    const reqResearch = 3 * sail.efficiencyLevel;
    const reqNav = 2 * sail.efficiencyLevel;

    if (
      this.inventory.metalFragments < reqMetal ||
      this.inventory.researchData < reqResearch ||
      this.inventory.navigationComponents < reqNav
    ) {
      return { success: false, level: sail.efficiencyLevel };
    }

    this.inventory.metalFragments -= reqMetal;
    this.inventory.researchData -= reqResearch;
    this.inventory.navigationComponents -= reqNav;
    sail.efficiencyLevel += 1;
    this.stats.upgradesPurchased += 1;
    this.xp += 40;

    return { success: true, level: sail.efficiencyLevel };
  }

  /**
   * Craft 1 Repair Kit from 4 Metal Fragments + 3 Repair Materials.
   * @param {import("../ship/DamageSystem.js").DamageSystem} damageSystem
   * @returns {boolean}
   */
  craftRepairKit(damageSystem) {
    if (
      this.inventory.metalFragments < 4 ||
      this.inventory.repairMaterials < 3
    ) {
      return false;
    }
    this.inventory.metalFragments -= 4;
    this.inventory.repairMaterials -= 3;
    damageSystem.addRepairKits(1);
    this.xp += 15;
    return true;
  }

  /**
   * Repair ship health and sail durability directly using 3 Repair Materials.
   * @param {import("../entities/Spaceship.js").Spaceship} ship
   * @returns {{ success: boolean, hullRestored: number, sailRestored: number }}
   */
  repairWithResources(ship) {
    const needsHull = ship.hull < ship.maxHull;
    const needsSail = ship.sail.durability < ship.sail.getMaxDurability();

    if (this.inventory.repairMaterials < 3 || (!needsHull && !needsSail)) {
      return { success: false, hullRestored: 0, sailRestored: 0 };
    }

    this.inventory.repairMaterials -= 3;
    const prevHull = ship.hull;
    ship.hull = clamp(ship.hull + 30, 0, ship.maxHull);
    const hullRestored = Math.max(0, ship.hull - prevHull);
    const sailRestored = ship.sail.repair(30);
    this.xp += 10;

    return { success: true, hullRestored, sailRestored };
  }

  /**
   * Serialize inventory, ship improvements, XP, and stats.
   * @returns {object}
   */
  toSnapshot() {
    return {
      inventory: { ...this.inventory },
      shipUpgrades: { ...this.shipUpgrades },
      xp: this.xp,
      stats: { ...this.stats },
    };
  }

  /**
   * Restore progression state from a saved snapshot.
   * @param {object} snapshot
   */
  loadSnapshot(snapshot) {
    if (!snapshot) {
      return;
    }
    this.reset({
      ...(snapshot.inventory ?? {}),
      ...(snapshot.shipUpgrades ?? {}),
      xp: snapshot.xp ?? 0,
      stats: snapshot.stats ?? {},
    });
  }
}
