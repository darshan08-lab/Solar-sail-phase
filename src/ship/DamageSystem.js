import { clamp } from "../utils/math.js";

/**
 * Tracks spacecraft repair resources, subsystem failures, and performance degradation.
 */
export class DamageSystem {
  /**
   * @param {object} [options]
   * @param {number} [options.repairKits=1]
   */
  constructor(options = {}) {
    this.reset(options);
  }

  /**
   * Reset repair resources and diagnostic flags.
   * @param {object} [options]
   */
  reset(options = {}) {
    this.repairKits = Math.max(0, options.repairKits ?? 1);
    this.totalRepairsPerformed = 0;
  }

  /**
   * Add collected repair resource kits.
   * @param {number} [count=1]
   */
  addRepairKits(count = 1) {
    if (count > 0) {
      this.repairKits += Math.round(count);
    }
  }

  /**
   * Evaluate active subsystem failures from hull health and sail integrity ratios.
   * @param {number} hullRatio
   * @param {number} sailIntegrity
   * @returns {Array<{ id: string, label: string, severity: string }>}
   */
  getActiveFailures(hullRatio, sailIntegrity) {
    const failures = [];

    if (sailIntegrity < 0.45) {
      failures.push({
        id: "gimbal_tear",
        label: "Sail Gimbal Tear",
        severity: sailIntegrity < 0.2 ? "critical" : "warning",
      });
    }
    if (hullRatio < 0.65) {
      failures.push({
        id: "thruster_fault",
        label: "Thruster Control Fault",
        severity: hullRatio < 0.35 ? "critical" : "warning",
      });
    }
    if (hullRatio < 0.45) {
      failures.push({
        id: "capacitor_fault",
        label: "Capacitor Bus Fault",
        severity: hullRatio < 0.28 ? "critical" : "warning",
      });
    }
    if (hullRatio < 0.3) {
      failures.push({
        id: "sensor_fault",
        label: "Nav Sensor Interference",
        severity: "critical",
      });
    }

    return failures;
  }

  /**
   * Compute physics & handling performance modifiers caused by ship/sail damage.
   * @param {number} hull
   * @param {number} maxHull
   * @param {number} sailIntegrity
   * @returns {{
   *   hullRatio: number,
   *   sailIntegrity: number,
   *   turnMult: number,
   *   gimbalMult: number,
   *   maxSpeedMult: number,
   *   efficiencyMult: number,
   *   rechargeMult: number,
   *   boostLocked: boolean,
   *   sensorsOffline: boolean,
   *   failures: Array<object>
   * }}
   */
  getPerformanceModifiers(hull, maxHull, sailIntegrity) {
    const hullRatio = maxHull > 0 ? clamp(hull / maxHull, 0, 1) : 1;
    const safeSail = clamp(sailIntegrity, 0, 1);
    const failures = this.getActiveFailures(hullRatio, safeSail);

    const thrusterFault = hullRatio < 0.65;
    const capacitorFault = hullRatio < 0.45;
    const gimbalFault = safeSail < 0.45;

    return {
      hullRatio,
      sailIntegrity: safeSail,
      turnMult: thrusterFault ? 0.68 : 1.0,
      gimbalMult: gimbalFault ? 0.56 : 1.0,
      maxSpeedMult: thrusterFault ? 0.84 : 1.0,
      efficiencyMult: gimbalFault ? 0.84 : 1.0,
      rechargeMult: capacitorFault ? 0.52 : 1.0,
      boostLocked: hullRatio < 0.28,
      sensorsOffline: hullRatio < 0.3,
      failures,
    };
  }

  /**
   * Consume 1 repair resource kit to restore ship health and sail durability.
   * @param {import("../entities/Spaceship.js").Spaceship} ship
   * @returns {{ success: boolean, hullRestored: number, sailRestored: number }}
   */
  repairWithKit(ship) {
    const needsHull = ship.hull < ship.maxHull;
    const needsSail = ship.sail.durability < ship.sail.getMaxDurability();

    if (this.repairKits <= 0 || (!needsHull && !needsSail)) {
      return { success: false, hullRestored: 0, sailRestored: 0 };
    }

    this.repairKits -= 1;
    const prevHull = ship.hull;
    ship.hull = clamp(ship.hull + 35, 0, ship.maxHull);
    const hullRestored = Math.max(0, ship.hull - prevHull);
    const sailRestored = ship.sail.repair(35);
    this.totalRepairsPerformed += 1;

    return { success: true, hullRestored, sailRestored };
  }

  /**
   * Continuously repair ship health, sail durability, and energy while docked at a Repair Station.
   * @param {import("../entities/Spaceship.js").Spaceship} ship
   * @param {number} dt
   * @returns {{ repairedAny: boolean, hullRestored: number, sailRestored: number }}
   */
  repairAtStation(ship, dt) {
    let hullRestored = 0;
    let sailRestored = 0;

    if (ship.hull < ship.maxHull) {
      const prev = ship.hull;
      ship.hull = clamp(ship.hull + 20 * dt, 0, ship.maxHull);
      hullRestored = Math.max(0, ship.hull - prev);
    }

    if (ship.sail.durability < ship.sail.getMaxDurability()) {
      sailRestored = ship.sail.repair(24 * dt);
    }

    if (ship.energy < 100) {
      ship.energy = clamp(ship.energy + 22 * dt, 0, 100);
    }

    const repairedAny = hullRestored > 0 || sailRestored > 0;
    if (repairedAny) {
      this.totalRepairsPerformed += 1;
    }
    return { repairedAny, hullRestored, sailRestored };
  }

  /**
   * Serialize repair resources for Save / Continue persistence.
   * @returns {object}
   */
  toSnapshot() {
    return {
      repairKits: this.repairKits,
      totalRepairsPerformed: this.totalRepairsPerformed,
    };
  }

  /**
   * Restore repair resources from snapshot.
   * @param {object} snapshot
   */
  loadSnapshot(snapshot) {
    if (!snapshot) {
      return;
    }
    this.repairKits = Math.max(0, Number(snapshot.repairKits ?? 1));
    this.totalRepairsPerformed = Math.max(
      0,
      Number(snapshot.totalRepairsPerformed ?? 0)
    );
  }
}
