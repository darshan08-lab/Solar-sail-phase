import { clamp } from "../utils/math.js";

export const SAIL_MATERIALS = Object.freeze({
  kapton: {
    id: "kapton",
    name: "Kapton Film",
    description: "Reliable baseline polyimide sail with balanced thrust and resilience.",
    cost: 0,
    reflectivity: 0.88,
    efficiencyBonus: 1.0,
    maxDurability: 100,
    damageResistance: 1.0,
    responsiveness: 1.0,
    colors: {
      lit: "rgba(255, 240, 186, {a})",
      mid: "rgba(255, 196, 94, {a})",
      dark: "rgba(255, 140, 68, {a})",
      stroke: "rgba(255, 232, 178, 0.9)",
    },
  },
  mylar: {
    id: "mylar",
    name: "Aluminized Mylar",
    description: "Featherweight mirror membrane boosting solar capture and gimbal agility.",
    cost: 80,
    reflectivity: 0.94,
    efficiencyBonus: 1.14,
    maxDurability: 92,
    damageResistance: 0.92,
    responsiveness: 1.2,
    colors: {
      lit: "rgba(235, 250, 255, {a})",
      mid: "rgba(138, 218, 255, {a})",
      dark: "rgba(74, 156, 224, {a})",
      stroke: "rgba(214, 244, 255, 0.92)",
    },
  },
  graphene: {
    id: "graphene",
    name: "Carbon-Graphene Mesh",
    description: "Reinforced lattice engineered for high-impact asteroid zones.",
    cost: 130,
    reflectivity: 0.91,
    efficiencyBonus: 1.08,
    maxDurability: 155,
    damageResistance: 1.48,
    responsiveness: 1.08,
    colors: {
      lit: "rgba(246, 224, 168, {a})",
      mid: "rgba(174, 144, 255, {a})",
      dark: "rgba(92, 68, 158, {a})",
      stroke: "rgba(226, 206, 255, 0.92)",
    },
  },
  photonic: {
    id: "photonic",
    name: "Photonic Crystal Array",
    description: "Precision metamaterial achieving peak solar reflection and response.",
    cost: 210,
    reflectivity: 0.98,
    efficiencyBonus: 1.26,
    maxDurability: 135,
    damageResistance: 1.28,
    responsiveness: 1.34,
    colors: {
      lit: "rgba(218, 255, 238, {a})",
      mid: "rgba(104, 238, 186, {a})",
      dark: "rgba(255, 212, 118, {a})",
      stroke: "rgba(202, 255, 234, 0.95)",
    },
  },
});

export const MAX_UPGRADE_LEVEL = 4;

export const UPGRADE_DEFS = Object.freeze({
  strength: {
    key: "strengthLevel",
    label: "Sail Strength",
    description: "+25 Max Durability & +16% impact resistance per level.",
    baseCost: 45,
  },
  responsiveness: {
    key: "responsivenessLevel",
    label: "Gimbal Responsiveness",
    description: "+18% sail trim speed & +10% ship turn torque per level.",
    baseCost: 45,
  },
  efficiency: {
    key: "efficiencyLevel",
    label: "Solar Wind Efficiency",
    description: "+12% photon thrust & capture efficiency per level.",
    baseCost: 50,
  },
});

/**
 * Manages sail materials, durability, damage/repair, folding, and physics upgrades.
 */
export class SailSystem {
  /**
   * @param {object} [options]
   */
  constructor(options = {}) {
    this.reset(options);
  }

  /**
   * Reset sail configuration to default Kapton starter setup.
   * @param {object} [options]
   */
  reset(options = {}) {
    this.materialId = options.materialId ?? "kapton";
    if (!SAIL_MATERIALS[this.materialId]) {
      this.materialId = "kapton";
    }
    this.unlockedMaterials = new Set(options.unlockedMaterials ?? ["kapton"]);
    this.unlockedMaterials.add(this.materialId);

    this.strengthLevel = clamp(options.strengthLevel ?? 1, 1, MAX_UPGRADE_LEVEL);
    this.responsivenessLevel = clamp(
      options.responsivenessLevel ?? 1,
      1,
      MAX_UPGRADE_LEVEL
    );
    this.efficiencyLevel = clamp(
      options.efficiencyLevel ?? 1,
      1,
      MAX_UPGRADE_LEVEL
    );

    this.isDeployed = options.isDeployed ?? true;
    this.credits = Math.max(0, options.credits ?? 60);
    this.durability = clamp(
      options.durability ?? this.getMaxDurability(),
      0,
      this.getMaxDurability()
    );
  }

  /**
   * Return the active sail material descriptor.
   * @returns {object}
   */
  getMaterial() {
    return SAIL_MATERIALS[this.materialId] ?? SAIL_MATERIALS.kapton;
  }

  /**
   * Compute maximum sail durability including Sail Strength upgrades.
   * @returns {number}
   */
  getMaxDurability() {
    const mat = this.getMaterial();
    return Math.round(mat.maxDurability + (this.strengthLevel - 1) * 25);
  }

  /**
   * Return current durability ratio in [0, 1].
   * @returns {number}
   */
  getIntegrityRatio() {
    const max = this.getMaxDurability();
    return max > 0 ? clamp(this.durability / max, 0, 1) : 1;
  }

  /**
   * Compute physics multipliers derived from material, upgrades, and integrity.
   * @returns {{
   *   reflectivity: number,
   *   efficiencyMultiplier: number,
   *   responsivenessMultiplier: number,
   *   turnMultiplier: number,
   *   damageResistance: number,
   *   integrityFactor: number
   * }}
   */
  getPhysicsProfile() {
    const mat = this.getMaterial();
    const integrity = this.getIntegrityRatio();
    // Damaged sail loses up to 65% thrust efficiency while preserving emergency limp thrust.
    const integrityFactor = 0.35 + 0.65 * integrity;

    const upgradeEfficiency = 1 + (this.efficiencyLevel - 1) * 0.12;
    const upgradeResponsiveness = 1 + (this.responsivenessLevel - 1) * 0.18;
    const upgradeTurn = 1 + (this.responsivenessLevel - 1) * 0.1;
    const upgradeResistance = 1 + (this.strengthLevel - 1) * 0.16;

    return {
      reflectivity: mat.reflectivity,
      efficiencyMultiplier:
        mat.efficiencyBonus * upgradeEfficiency * integrityFactor,
      responsivenessMultiplier: mat.responsiveness * upgradeResponsiveness,
      turnMultiplier: 1 + (mat.responsiveness - 1) * 0.45 + (upgradeTurn - 1),
      damageResistance: mat.damageResistance * upgradeResistance,
      integrityFactor,
    };
  }

  /**
   * Toggle or explicitly set sail deployment state (deployed vs folded).
   * @param {boolean} [deployed]
   * @returns {boolean} New deployment state.
   */
  setDeployed(deployed) {
    this.isDeployed =
      typeof deployed === "boolean" ? deployed : !this.isDeployed;
    return this.isDeployed;
  }

  /**
   * Apply impact or environmental wear damage to the sail.
   * Folded sails take 65% less collision damage.
   * @param {number} rawDamage
   * @returns {number} Actual durability lost.
   */
  applyDamage(rawDamage) {
    if (rawDamage <= 0) {
      return 0;
    }
    const { damageResistance } = this.getPhysicsProfile();
    const foldMitigation = this.isDeployed ? 1 : 0.35;
    const actualDamage = (rawDamage * foldMitigation) / damageResistance;
    const prev = this.durability;
    this.durability = clamp(this.durability - actualDamage, 0, this.getMaxDurability());
    return Math.max(0, prev - this.durability);
  }

  /**
   * Repair sail durability directly (e.g., field energy patch or hangar repair).
   * @param {number} amount
   * @returns {number} Actual durability restored.
   */
  repair(amount) {
    if (amount <= 0) {
      return 0;
    }
    const max = this.getMaxDurability();
    const prev = this.durability;
    this.durability = clamp(this.durability + amount, 0, max);
    return Math.max(0, this.durability - prev);
  }

  /**
   * Compute credit cost to fully repair the sail in hangar.
   * @returns {number}
   */
  getHangarRepairCost() {
    const missing = Math.max(0, this.getMaxDurability() - this.durability);
    if (missing < 0.5) {
      return 0;
    }
    return Math.max(10, Math.ceil(missing * 0.4));
  }

  /**
   * Fully repair the sail using credits in hangar.
   * @returns {{ success: boolean, cost: number, repaired: number }}
   */
  repairInHangar() {
    const cost = this.getHangarRepairCost();
    if (cost === 0) {
      return { success: false, cost: 0, repaired: 0 };
    }
    if (this.credits < cost) {
      return { success: false, cost, repaired: 0 };
    }
    this.credits -= cost;
    const repaired = this.repair(this.getMaxDurability());
    return { success: true, cost, repaired };
  }

  /**
   * Return the credit cost for upgrading a category, or null if maxed.
   * @param {"strength" | "responsiveness" | "efficiency"} category
   * @returns {number | null}
   */
  getUpgradeCost(category) {
    const def = UPGRADE_DEFS[category];
    if (!def) {
      return null;
    }
    const level = this[def.key];
    if (level >= MAX_UPGRADE_LEVEL) {
      return null;
    }
    return def.baseCost * level;
  }

  /**
   * Purchase an upgrade level if affordable and below max level.
   * @param {"strength" | "responsiveness" | "efficiency"} category
   * @returns {{ success: boolean, level: number, cost: number | null }}
   */
  purchaseUpgrade(category) {
    const def = UPGRADE_DEFS[category];
    if (!def) {
      return { success: false, level: 1, cost: null };
    }
    const cost = this.getUpgradeCost(category);
    if (cost === null || this.credits < cost) {
      return { success: false, level: this[def.key], cost };
    }
    const prevMax = this.getMaxDurability();
    this.credits -= cost;
    this[def.key] += 1;

    // Preserve integrity + grant newly added max durability capacity on strength upgrade.
    const nextMax = this.getMaxDurability();
    if (nextMax > prevMax) {
      this.durability = clamp(
        this.durability + (nextMax - prevMax),
        0,
        nextMax
      );
    }

    return { success: true, level: this[def.key], cost };
  }

  /**
   * Unlock (if needed) and equip a sail material.
   * @param {string} materialId
   * @returns {{ success: boolean, reason?: string }}
   */
  selectMaterial(materialId) {
    const mat = SAIL_MATERIALS[materialId];
    if (!mat) {
      return { success: false, reason: "Unknown material" };
    }

    if (!this.unlockedMaterials.has(materialId)) {
      if (this.credits < mat.cost) {
        return { success: false, reason: "Insufficient credits" };
      }
      this.credits -= mat.cost;
      this.unlockedMaterials.add(materialId);
    }

    const prevRatio = this.getIntegrityRatio();
    this.materialId = materialId;
    this.durability = Math.round(this.getMaxDurability() * prevRatio);
    return { success: true };
  }

  /**
   * Add salvage/mission credits.
   * @param {number} amount
   */
  addCredits(amount) {
    if (amount > 0) {
      this.credits += Math.round(amount);
    }
  }

  /**
   * Serialize sail state for Save / Continue persistence.
   * @returns {object}
   */
  toSnapshot() {
    return {
      materialId: this.materialId,
      unlockedMaterials: [...this.unlockedMaterials],
      strengthLevel: this.strengthLevel,
      responsivenessLevel: this.responsivenessLevel,
      efficiencyLevel: this.efficiencyLevel,
      isDeployed: this.isDeployed,
      durability: Number(this.durability.toFixed(1)),
      credits: this.credits,
    };
  }

  /**
   * Restore sail state from a persisted snapshot.
   * @param {object} snapshot
   */
  loadSnapshot(snapshot) {
    if (!snapshot) {
      return;
    }
    this.reset({
      materialId: snapshot.materialId,
      unlockedMaterials: snapshot.unlockedMaterials,
      strengthLevel: snapshot.strengthLevel,
      responsivenessLevel: snapshot.responsivenessLevel,
      efficiencyLevel: snapshot.efficiencyLevel,
      isDeployed: snapshot.isDeployed,
      durability: snapshot.durability,
      credits: snapshot.credits,
    });
  }
}
