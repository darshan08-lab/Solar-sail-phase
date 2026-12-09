import { clamp, lerp } from "../utils/math.js";
import { computeSolarSailForce } from "../physics/SolarSailPhysics.js";
import { SailSystem } from "../sail/SailSystem.js";
import { DamageSystem } from "../ship/DamageSystem.js";
import { ProgressionSystem } from "../progression/ProgressionSystem.js";

/**
 * Normalize an angle in radians into [-PI, PI].
 * @param {number} angle
 * @returns {number}
 */
export function normalizeAngle(angle) {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Controllable spacecraft propelled by solar radiation pressure on its adjustable sail.
 */
export class Spaceship {
  /**
   * @param {object} [options]
   * @param {number} [options.x=0]
   * @param {number} [options.y=0]
   * @param {number} [options.vx=12]
   * @param {number} [options.vy=4]
   * @param {number} [options.rotation=-0.35]
   * @param {number} [options.sailAngle=12]
   * @param {number} [options.mass=1.2]
   * @param {number} [options.energy=85]
   * @param {number} [options.collisionRadius=26]
   * @param {SailSystem} [options.sailSystem]
   * @param {DamageSystem} [options.damageSystem]
   * @param {ProgressionSystem} [options.progressionSystem]
   */
  constructor(options = {}) {
    this.sail = options.sailSystem ?? new SailSystem(options.sailOptions);
    this.damage = options.damageSystem ?? new DamageSystem(options.damageOptions);
    this.progression =
      options.progressionSystem ?? new ProgressionSystem(options.progressionOptions);

    this.x = options.x ?? 0;
    this.y = options.y ?? 0;
    this.vx = options.vx ?? 12;
    this.vy = options.vy ?? 4;
    this.mass = options.mass ?? 1.2;
    this.rotation = options.rotation ?? -0.35;
    this.angularVelocity = 0;

    this.sailAngle = options.sailAngle ?? 12;
    this.visualSailAngle = this.sailAngle;
    this.sailBillow = 0.6;
    this.sailDeployment = this.sail.isDeployed ? 1 : 0;
    this.bankTilt = 0;

    this.energy = options.energy ?? 85;
    this.baseMaxHull = options.maxHull ?? 100;
    this.maxHull =
      this.baseMaxHull + this.progression.getShipModifiers().maxHullBonus;
    this.hull = clamp(options.hull ?? this.maxHull, 0, this.maxHull);
    this.recoveryCount = 0;
    this.maxRecoveries = options.maxRecoveries ?? 2;
    this.collisionRadius = options.collisionRadius ?? 26;
    this.maxSpeed = options.maxSpeed ?? 290;

    this.isBoosting = false;
    this.isBraking = false;
    this.isDraggingSail = false;
    this.isInHazard = false;
    this.activeHazardName = null;
    this.hitFlashTimer = 0;
    this.invulnerableTimer = 0;
    this.recoveryFlashTimer = 0;

    this.solarCapture = 0.85;
    this.sailEfficiency = 0.72;
    this.recommendedSailAngleDeg = null;
    this.activeFailures = [];
    this.sensorsOffline = false;
    this.lastForce = {
      forceX: 0,
      forceY: 0,
      accelX: 0,
      accelY: 0,
      forceMagnitude: 0,
      pushNormalX: 1,
      pushNormalY: 0,
      cosAlpha: 0.85,
      efficiency: 0.72,
      incidenceDeg: 30,
    };

    this._animTime = 0;
    this._photonSparks = [];
    this._impactSparks = [];
    this._wakeTrail = [];
    this._shockwaves = [];
    this._trailAccum = 0;
  }

  /**
   * Reset ship position, momentum, orientation, hull, and sail configuration.
   */
  reset() {
    this.sail.reset();
    this.damage.reset();
    this.progression.reset();
    this.x = 0;
    this.y = 0;
    this.vx = 12;
    this.vy = 4;
    this.rotation = -0.35;
    this.angularVelocity = 0;
    this.sailAngle = 12;
    this.visualSailAngle = 12;
    this.sailBillow = 0.6;
    this.sailDeployment = 1;
    this.bankTilt = 0;
    this.energy = 85;
    this.maxHull = this.baseMaxHull;
    this.hull = this.maxHull;
    this.recoveryCount = 0;
    this.isBoosting = false;
    this.isBraking = false;
    this.isDraggingSail = false;
    this.isInHazard = false;
    this.activeHazardName = null;
    this.hitFlashTimer = 0;
    this.invulnerableTimer = 0;
    this.recoveryFlashTimer = 0;
    this.activeFailures = [];
    this.sensorsOffline = false;
    this._photonSparks = [];
    this._impactSparks = [];
    this._wakeTrail = [];
    this._shockwaves = [];
    this._trailAccum = 0;
  }

  /**
   * Set target sail angle clamped to gimbal limits [-80, 80] degrees.
   * @param {number} degrees
   */
  setSailAngle(degrees) {
    this.sailAngle = clamp(degrees, -80, 80);
  }

  /**
   * Adjust target sail angle by a relative delta in degrees.
   * @param {number} deltaDegrees
   */
  adjustSailAngle(deltaDegrees) {
    this.setSailAngle(this.sailAngle + deltaDegrees);
  }

  /**
   * Aim the solar sail normal toward a target world angle in radians.
   * @param {number} targetAngleRad
   */
  aimSailTowardAngle(targetAngleRad) {
    let relativeRad = normalizeAngle(targetAngleRad - this.rotation);
    if (relativeRad > Math.PI * 0.5) {
      relativeRad -= Math.PI;
    } else if (relativeRad < -Math.PI * 0.5) {
      relativeRad += Math.PI;
    }
    const relativeDeg = (relativeRad * 180) / Math.PI;
    this.setSailAngle(clamp(relativeDeg, -80, 80));
  }

  /**
   * Toggle or set whether the solar sail is deployed or folded.
   * @param {boolean} [deployed]
   * @returns {boolean}
   */
  setSailDeployed(deployed) {
    return this.sail.setDeployed(deployed);
  }

  /**
   * Perform an emergency field repair spending 20 capacitor energy to patch sail & hull.
   * @returns {{ repaired: number, hullRepaired: number, energySpent: number }}
   */
  repairSailWithEnergy() {
    const energyCost = 20;
    const needsSail = this.sail.durability < this.sail.getMaxDurability();
    const needsHull = this.hull < this.maxHull;
    if (this.energy < energyCost || (!needsSail && !needsHull)) {
      return { repaired: 0, hullRepaired: 0, energySpent: 0 };
    }
    const repaired = this.sail.repair(22);
    const prevHull = this.hull;
    this.hull = clamp(this.hull + 12, 0, this.maxHull);
    const hullRepaired = Math.max(0, this.hull - prevHull);

    if (repaired > 0 || hullRepaired > 0) {
      this.energy = clamp(this.energy - energyCost, 0, 100);
      return { repaired, hullRepaired, energySpent: energyCost };
    }
    return { repaired: 0, hullRepaired: 0, energySpent: 0 };
  }

  /**
   * Consume 1 collected Repair Kit resource to restore +35 hull and +35 sail durability.
   * @returns {{ success: boolean, hullRestored: number, sailRestored: number }}
   */
  useRepairKit() {
    return this.damage.repairWithKit(this);
  }

  /**
   * Apply direct hull damage from collisions or environmental hazards.
   * @param {number} amount
   * @returns {number} Actual hull lost.
   */
  applyHullDamage(amount) {
    if (amount <= 0) {
      return 0;
    }
    const prev = this.hull;
    this.hull = clamp(this.hull - amount, 0, this.maxHull);
    return Math.max(0, prev - this.hull);
  }

  /**
   * Recover spacecraft after critical hull failure into safe coordinates with shield grace.
   * @param {number} [safeX=0]
   * @param {number} [safeY=0]
   */
  triggerEmergencyRecovery(safeX = 0, safeY = 0) {
    this.x = safeX;
    this.y = safeY;
    this.vx = 10;
    this.vy = 0;
    this.angularVelocity = 0;
    this.hull = Math.round(this.maxHull * 0.55);
    const minSail = this.sail.getMaxDurability() * 0.45;
    if (this.sail.durability < minSail) {
      this.sail.durability = Math.round(minSail);
    }
    this.energy = Math.max(this.energy, 45);
    this.invulnerableTimer = 2.2;
    this.recoveryFlashTimer = 2.2;
    this.isInHazard = false;
    this.activeHazardName = null;
    this.recoveryCount += 1;
  }

  /**
   * Return current scalar speed in world units/s.
   * @returns {number}
   */
  getSpeed() {
    return Math.hypot(this.vx, this.vy);
  }

  /**
   * Return current linear momentum vector p = m * v.
   * @returns {{ px: number, py: number, magnitude: number }}
   */
  getMomentum() {
    const px = this.mass * this.vx;
    const py = this.mass * this.vy;
    return {
      px,
      py,
      magnitude: Math.hypot(px, py),
    };
  }

  /**
   * Return sail normal angle in world space (radians).
   * @returns {number}
   */
  getSailWorldAngle() {
    return normalizeAngle(this.rotation + (this.visualSailAngle * Math.PI) / 180);
  }

  /**
   * Apply rotational controls, sail material/upgrade physics, deployment folding,
   * solar wind force, momentum, inertia, and wear.
   *
   * @param {object} controls
   * @param {number} [controls.turn=0] -1 left, +1 right
   * @param {number} [controls.sailDelta=0] -1..+1 sail trim rate
   * @param {boolean} [controls.boost=false] Solar concentrator overdrive
   * @param {boolean} [controls.brake=false] Furls sail and engages magnetic eddy brake
   * @param {number} dt
   * @param {object} solarWind
   * @param {number} solarWind.strength
   * @param {number} solarWind.directionX
   * @param {number} solarWind.directionY
   * @param {boolean} [reducedMotion=false]
   */
  update(controls, dt, solarWind, reducedMotion = false) {
    this._animTime += dt;
    this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
    this.invulnerableTimer = Math.max(0, this.invulnerableTimer - dt);
    this.recoveryFlashTimer = Math.max(0, this.recoveryFlashTimer - dt);

    const profile = this.sail.getPhysicsProfile();
    const shipMods = this.progression.getShipModifiers();
    this.maxHull = this.baseMaxHull + shipMods.maxHullBonus;
    const perf = this.damage.getPerformanceModifiers(
      this.hull,
      this.maxHull,
      this.sail.getIntegrityRatio()
    );
    this.activeFailures = perf.failures;
    this.sensorsOffline = perf.sensorsOffline;

    const turn = clamp(controls?.turn ?? 0, -1, 1);
    const sailDelta = clamp(controls?.sailDelta ?? 0, -1, 1);
    const boostRequested = Boolean(controls?.boost);
    const brakeRequested = Boolean(controls?.brake);

    // Spacecraft rotational torque scales with Sail Responsiveness, Ship Thrusters, and thruster health.
    const angularAccel =
      5.4 * profile.turnMultiplier * shipMods.turnMult * perf.turnMult;
    const angularDamping = 4.2;
    this.angularVelocity += turn * angularAccel * dt;
    this.angularVelocity *= Math.exp(-angularDamping * dt);
    this.rotation = normalizeAngle(this.rotation + this.angularVelocity * dt);

    // Sail angle trim responsiveness scales with Sail Material, Upgrades, and Gimbal health.
    if (sailDelta !== 0) {
      this.adjustSailAngle(
        sailDelta * 95 * profile.responsivenessMultiplier * perf.gimbalMult * dt
      );
    }

    const sailFollow = reducedMotion
      ? 1
      : Math.min(1, dt * 14 * profile.responsivenessMultiplier * perf.gimbalMult);
    this.visualSailAngle = lerp(this.visualSailAngle, this.sailAngle, sailFollow);
    this.bankTilt = lerp(
      this.bankTilt,
      turn * 0.24,
      reducedMotion ? 1 : Math.min(1, dt * 9)
    );

    // Deployment & folding state (capacitor fault locks boost below 28% hull).
    this.isBoosting =
      this.sail.isDeployed &&
      !perf.boostLocked &&
      boostRequested &&
      this.energy > 1.5;
    this.isBraking = brakeRequested && !this.isBoosting;

    let targetDeployment = 0;
    if (this.sail.isDeployed) {
      targetDeployment = this.isBraking ? 0.22 : this.isBoosting ? 1.55 : 1.0;
    }

    this.sailDeployment = lerp(
      this.sailDeployment,
      targetDeployment,
      reducedMotion ? 1 : Math.min(1, dt * 9 * profile.responsivenessMultiplier)
    );

    const effectiveDeployment =
      !this.sail.isDeployed && this.sailDeployment < 0.05
        ? 0
        : this.sailDeployment;

    // Pure solar radiation pressure coupled to sail material, upgrades, integrity, and faults.
    const sailWorldAngle = this.getSailWorldAngle();
    const force = computeSolarSailForce({
      sailWorldAngle,
      windStrength: solarWind.strength,
      windDirectionX: solarWind.directionX,
      windDirectionY: solarWind.directionY,
      baseForce: 84,
      reflectivity: profile.reflectivity,
      efficiencyMultiplier: profile.efficiencyMultiplier * perf.efficiencyMult,
      mass: this.mass,
      deployment: effectiveDeployment,
    });

    this.lastForce = force;
    this.solarCapture = this.sail.isDeployed ? force.cosAlpha : 0;
    this.sailEfficiency = this.sail.isDeployed ? force.efficiency : 0;

    this.vx += force.accelX * dt;
    this.vy += force.accelY * dt;

    // Solar gale thermal wear on deployed unreinforced sails.
    if (this.sail.isDeployed && solarWind.strength > 1.58) {
      const galeWear = (solarWind.strength - 1.58) * 1.4 * dt;
      this.sail.applyDamage(galeWear);
    }

    if (this.isBoosting) {
      this.energy = clamp(this.energy - 20 * shipMods.boostCostMult * dt, 0, 100);
      if (force.efficiency > 0.1) {
        this._spawnPhotonSpark(force.pushNormalX, force.pushNormalY);
      }
    } else {
      const recharge = this.sail.isDeployed
        ? (2.8 + force.cosAlpha * 6.4 * Math.min(1.3, profile.efficiencyMultiplier)) *
          shipMods.rechargeMult *
          perf.rechargeMult
        : 0.9 * shipMods.rechargeMult * perf.rechargeMult;
      this.energy = clamp(this.energy + recharge * dt, 0, 100);
    }
    this.progression.syncSolarEnergy(this.energy);

    const targetBillow = this.sail.isDeployed
      ? clamp(
          0.15 + force.efficiency * 0.95 * Math.min(1.25, this.sailDeployment),
          0.1,
          1.25
        )
      : 0.05;
    this.sailBillow = lerp(
      this.sailBillow,
      targetBillow,
      reducedMotion ? 1 : Math.min(1, dt * 8)
    );

    const dragCoeff = this.isBraking ? 2.4 : 0.08;
    const dragFactor = Math.exp(-dragCoeff * dt);
    this.vx *= dragFactor;
    this.vy *= dragFactor;

    const effectiveMaxSpeed =
      this.maxSpeed * shipMods.maxSpeedMult * perf.maxSpeedMult;
    const speed = this.getSpeed();
    if (speed > effectiveMaxSpeed) {
      const ratio = effectiveMaxSpeed / speed;
      this.vx *= ratio;
      this.vy *= ratio;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Gentle safe-space hull recovery trickle when hull is intact (> 0), capacitor is healthy, and outside hazards.
    if (!this.isInHazard && this.invulnerableTimer <= 0 && this.hull > 0 && this.hull < this.maxHull && this.energy > 65) {
      this.hull = clamp(this.hull + 1.2 * dt, 0, this.maxHull);
    }

    this._updatePhotonSparks(dt);
    this._updateImpactSparks(dt);
    this._updateWakeTrail(dt, reducedMotion);
    this._updateShockwaves(dt);
  }

  /**
   * Resolve a circle-to-circle collision and apply impact damage to the sail.
   * @param {{ x: number, y: number, radius: number }} obstacle
   * @param {number} normalX Unit normal from obstacle toward ship.
   * @param {number} normalY
   * @param {number} overlap Penetration depth in world units.
   * @returns {boolean} True if impact impulse/flash/damage was triggered.
   */
  resolveCollision(obstacle, normalX, normalY, overlap) {
    this.x += normalX * overlap;
    this.y += normalY * overlap;

    const impactSpeed = Math.max(0, -(this.vx * normalX + this.vy * normalY));
    const vn = this.vx * normalX + this.vy * normalY;
    if (vn < 0) {
      const restitution = 0.55;
      this.vx -= (1 + restitution) * vn * normalX;
      this.vy -= (1 + restitution) * vn * normalY;
      this.vx *= 0.86;
      this.vy *= 0.86;
    }

    if (this.invulnerableTimer > 0) {
      return false;
    }

    // Apply impact damage proportional to collision speed to both hull and sail.
    const rawDamage = clamp(8 + impactSpeed * 0.16, 8, 28);
    this.sail.applyDamage(rawDamage);
    const hullDamage = clamp(5 + impactSpeed * 0.12, 5, 22);
    this.applyHullDamage(hullDamage);
    this._spawnImpactSparks(normalX, normalY);
    this._shockwaves.push({
      x: this.x - normalX * this.collisionRadius * 0.5,
      y: this.y - normalY * this.collisionRadius * 0.5,
      radius: 16,
      maxRadius: 72,
      life: 0.38,
      maxLife: 0.38,
    });

    this.angularVelocity += (normalX * this.vy - normalY * this.vx) * 0.015;
    this.hitFlashTimer = 0.28;
    this.invulnerableTimer = 0.55;
    return true;
  }

  /**
   * Render the spacecraft, animated solar sail, force vectors, and direction indicators.
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ x: number, y: number }} camera
   * @param {{ width: number, height: number }} viewport
   * @param {object} solarWind
   * @param {boolean} [reducedMotion=false]
   */
  render(ctx, camera, viewport, solarWind, reducedMotion = false) {
    const screenX = viewport.width * 0.5 + (this.x - camera.x);
    const screenY = viewport.height * 0.5 + (this.y - camera.y);
    const minDim = Math.min(viewport.width, viewport.height);
    const scale = clamp(minDim / 720, 0.78, 1.2);

    this._renderWakeTrail(ctx, camera, viewport);
    this._renderPhotonSparks(ctx, camera, viewport);
    this._renderImpactSparks(ctx, camera, viewport);
    this._renderShockwaves(ctx, camera, viewport);

    ctx.save();
    ctx.translate(screenX, screenY);
    ctx.scale(scale, scale);

    if (this.invulnerableTimer > 0) {
      ctx.strokeStyle =
        this.recoveryFlashTimer > 0
          ? "rgba(92, 225, 255, 0.72)"
          : "rgba(255, 212, 121, 0.55)";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, this.collisionRadius + 10, 0, Math.PI * 2);
      ctx.stroke();
    }

    this._renderDirectionIndicators(ctx, solarWind);

    ctx.save();
    ctx.rotate(this.rotation);

    const bankScaleY = 1 - Math.abs(this.bankTilt) * 0.28;
    ctx.scale(1, bankScaleY);

    if (this.isBoosting) {
      const flicker = reducedMotion ? 1 : 0.9 + 0.14 * Math.sin(this._animTime * 36);
      const aura = ctx.createRadialGradient(0, 0, 8, 0, 0, 56 * flicker);
      aura.addColorStop(0, "rgba(120, 232, 255, 0.28)");
      aura.addColorStop(0.55, "rgba(255, 214, 118, 0.18)");
      aura.addColorStop(1, "rgba(86, 174, 255, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 56 * flicker, 0, Math.PI * 2);
      ctx.fill();
    }

    if (this.isBraking) {
      ctx.strokeStyle = "rgba(148, 224, 255, 0.55)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.stroke();
    }

    this._renderSolarSail(ctx, reducedMotion);
    this._renderSolarPressureWave(ctx, solarWind, reducedMotion);

    const isFlashing =
      this.hitFlashTimer > 0 && Math.floor(this.hitFlashTimer * 28) % 2 === 0;
    ctx.fillStyle = isFlashing ? "#ff9898" : "#dcebff";
    ctx.beginPath();
    ctx.moveTo(28, 0);
    ctx.lineTo(6, -8);
    ctx.lineTo(-22, -10);
    ctx.lineTo(-26, 0);
    ctx.lineTo(-22, 10);
    ctx.lineTo(6, 8);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "#8ab4e8";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-20, 0);
    ctx.lineTo(22, 0);
    ctx.stroke();

    ctx.fillStyle = isFlashing ? "#ff5e5e" : "#5ce1ff";
    ctx.beginPath();
    ctx.arc(7, 0, 3.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    ctx.restore();
  }

  _renderSolarPressureWave(ctx, solarWind, reducedMotion) {
    if (!this.sail.isDeployed || this.sailEfficiency < 0.08) {
      return;
    }

    const sailRad = (this.visualSailAngle * Math.PI) / 180;
    const pressureIntensity = clamp(
      solarWind.strength * this.sailEfficiency * 0.65,
      0.1,
      1
    );
    const wavePhase = reducedMotion ? 0.5 : (this._animTime * 1.8) % 1;

    ctx.save();
    ctx.rotate(sailRad);

    for (let i = 0; i < 2; i += 1) {
      const t = (wavePhase + i * 0.5) % 1;
      const offsetX = -26 + t * 22;
      const span = (48 - t * 14) * clamp(this.sailDeployment, 0.2, 1.15);
      ctx.strokeStyle = `rgba(255, 224, 148, ${(1 - t) * pressureIntensity * 0.65})`;
      ctx.lineWidth = 1.6 + pressureIntensity * 1.4;
      ctx.beginPath();
      ctx.moveTo(offsetX, -span);
      ctx.quadraticCurveTo(offsetX - 12, 0, offsetX, span);
      ctx.stroke();
    }

    ctx.restore();
  }

  _renderSolarSail(ctx, reducedMotion) {
    const sailRad = (this.visualSailAngle * Math.PI) / 180;
    const mat = this.sail.getMaterial();
    const integrity = this.sail.getIntegrityRatio();
    const spanScale = clamp(this.sailDeployment, 0.1, 1.15);
    const spanHalf = 66 * spanScale;
    const flutter = reducedMotion
      ? 0
      : Math.sin(this._animTime * 4.5) * 2.0 * this.sailEfficiency;
    const billowDepth = (10 + this.sailBillow * 18 + flutter) * spanScale;

    ctx.save();
    ctx.rotate(sailRad);

    const sheenAlpha = clamp(
      (0.2 + this.sailEfficiency * 0.6) * (0.55 + 0.45 * integrity),
      0.15,
      0.92
    );

    const sailGrad = ctx.createLinearGradient(
      -billowDepth * 0.5,
      -spanHalf,
      16,
      spanHalf
    );
    sailGrad.addColorStop(0, mat.colors.lit.replace("{a}", sheenAlpha.toFixed(2)));
    sailGrad.addColorStop(
      0.5,
      mat.colors.mid.replace("{a}", (sheenAlpha * 0.85).toFixed(2))
    );
    sailGrad.addColorStop(
      1,
      mat.colors.dark.replace("{a}", (sheenAlpha * 0.65).toFixed(2))
    );

    ctx.fillStyle = sailGrad;
    ctx.strokeStyle =
      integrity < 0.35
        ? "rgba(255, 130, 118, 0.9)"
        : this.isDraggingSail
          ? "rgba(255, 246, 204, 0.98)"
          : mat.colors.stroke;
    ctx.lineWidth = this.isDraggingSail ? 2.6 : 2;

    ctx.beginPath();
    ctx.moveTo(8, -spanHalf);
    ctx.quadraticCurveTo(-billowDepth, 0, 8, spanHalf);
    ctx.quadraticCurveTo(16 - billowDepth * 0.25, 0, 8, -spanHalf);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = "rgba(196, 222, 255, 0.68)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(8, -spanHalf);
    ctx.moveTo(-6, 0);
    ctx.lineTo(8, spanHalf);
    ctx.moveTo(-6, 0);
    ctx.lineTo(-billowDepth * 0.58, 0);
    ctx.stroke();

    ctx.restore();
  }

  _renderDirectionIndicators(ctx, solarWind) {
    ctx.save();
    ctx.rotate(this.rotation);
    ctx.strokeStyle = "rgba(92, 225, 255, 0.42)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.moveTo(34, 0);
    ctx.lineTo(66, 0);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "rgba(92, 225, 255, 0.82)";
    ctx.beginPath();
    ctx.moveTo(74, 0);
    ctx.lineTo(63, -5);
    ctx.lineTo(66, 0);
    ctx.lineTo(63, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const speed = this.getSpeed();
    if (speed > 2) {
      const velAngle = Math.atan2(this.vy, this.vx);
      const vectorDist = clamp(40 + speed * 0.18, 42, 76);
      ctx.save();
      ctx.rotate(velAngle);
      ctx.strokeStyle = "rgba(94, 227, 161, 0.65)";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(30, 0);
      ctx.lineTo(vectorDist, 0);
      ctx.stroke();

      ctx.fillStyle = "rgba(94, 227, 161, 0.92)";
      ctx.beginPath();
      ctx.arc(vectorDist + 3, 0, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (this.lastForce.forceMagnitude > 2) {
      const thrustAngle = Math.atan2(this.lastForce.forceY, this.lastForce.forceX);
      const thrustLen = clamp(32 + this.lastForce.efficiency * 34, 32, 68);
      ctx.save();
      ctx.rotate(thrustAngle);
      ctx.strokeStyle = "rgba(255, 212, 121, 0.82)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(28, 0);
      ctx.lineTo(thrustLen, 0);
      ctx.stroke();

      ctx.fillStyle = "#ffd479";
      ctx.beginPath();
      ctx.moveTo(thrustLen + 7, 0);
      ctx.lineTo(thrustLen - 2, -4);
      ctx.lineTo(thrustLen - 2, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    const sailWorldRad = this.getSailWorldAngle();
    ctx.save();
    ctx.strokeStyle = this.isDraggingSail
      ? "rgba(255, 212, 121, 0.58)"
      : "rgba(255, 212, 121, 0.22)";
    ctx.lineWidth = this.isDraggingSail ? 2 : 1.2;
    ctx.beginPath();
    ctx.arc(
      0,
      0,
      54,
      this.rotation - (80 * Math.PI) / 180,
      this.rotation + (80 * Math.PI) / 180
    );
    ctx.stroke();

    ctx.fillStyle = "#ffd479";
    ctx.beginPath();
    ctx.arc(
      Math.cos(sailWorldRad) * 54,
      Math.sin(sailWorldRad) * 54,
      this.isDraggingSail ? 4.2 : 3,
      0,
      Math.PI * 2
    );
    ctx.fill();

    if (typeof this.recommendedSailAngleDeg === "number") {
      const optRad =
        this.rotation + (this.recommendedSailAngleDeg * Math.PI) / 180;
      ctx.strokeStyle = "rgba(92, 225, 255, 0.85)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(Math.cos(optRad) * 54, Math.sin(optRad) * 54, 5.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    const windAngle = Math.atan2(solarWind.directionY, solarWind.directionX);
    ctx.rotate(windAngle);
    ctx.strokeStyle = "rgba(255, 178, 88, 0.68)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-92, 0);
    ctx.lineTo(-74, 0);
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 198, 108, 0.9)";
    ctx.beginPath();
    ctx.moveTo(-69, 0);
    ctx.lineTo(-78, -4.5);
    ctx.lineTo(-76, 0);
    ctx.lineTo(-78, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _spawnPhotonSpark(pushX, pushY) {
    if (this._photonSparks.length >= 24) {
      return;
    }
    this._photonSparks.push({
      x: this.x - pushX * 14 + (Math.random() - 0.5) * 28,
      y: this.y - pushY * 14 + (Math.random() - 0.5) * 28,
      vx: this.vx + pushX * 70 + (Math.random() - 0.5) * 24,
      vy: this.vy + pushY * 70 + (Math.random() - 0.5) * 24,
      life: 0.36,
      maxLife: 0.36,
      size: 2.6,
    });
  }

  _updatePhotonSparks(dt) {
    for (let i = this._photonSparks.length - 1; i >= 0; i -= 1) {
      const p = this._photonSparks[i];
      p.life -= dt;
      if (p.life <= 0) {
        this._photonSparks.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  _renderPhotonSparks(ctx, camera, viewport) {
    ctx.save();
    for (const p of this._photonSparks) {
      const sx = viewport.width * 0.5 + (p.x - camera.x);
      const sy = viewport.height * 0.5 + (p.y - camera.y);
      const alpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.globalAlpha = alpha * 0.75;
      ctx.fillStyle = "#ffe39a";
      ctx.beginPath();
      ctx.arc(sx, sy, p.size * alpha, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _spawnImpactSparks(normalX, normalY) {
    for (let i = 0; i < 10; i += 1) {
      if (this._impactSparks.length >= 32) {
        break;
      }
      const spread = (i / 10 - 0.5) * 2.2;
      const angle = Math.atan2(-normalY, -normalX) + spread;
      const speed = 55 + (i % 4) * 28;
      this._impactSparks.push({
        x: this.x - normalX * this.collisionRadius * 0.7,
        y: this.y - normalY * this.collisionRadius * 0.7,
        vx: this.vx + Math.cos(angle) * speed,
        vy: this.vy + Math.sin(angle) * speed,
        life: 0.42,
        maxLife: 0.42,
        size: 3.2,
      });
    }
  }

  _updateImpactSparks(dt) {
    for (let i = this._impactSparks.length - 1; i >= 0; i -= 1) {
      const p = this._impactSparks[i];
      p.life -= dt;
      if (p.life <= 0) {
        this._impactSparks.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  _renderImpactSparks(ctx, camera, viewport) {
    ctx.save();
    for (const p of this._impactSparks) {
      const sx = viewport.width * 0.5 + (p.x - camera.x);
      const sy = viewport.height * 0.5 + (p.y - camera.y);
      const alpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.globalAlpha = alpha * 0.9;
      ctx.fillStyle = "#ff9470";
      ctx.beginPath();
      ctx.arc(sx, sy, p.size * alpha, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _updateWakeTrail(dt, reducedMotion) {
    if (reducedMotion) {
      this._wakeTrail = [];
      return;
    }
    const speed = this.getSpeed();
    this._trailAccum += dt;
    if (speed > 8 && this._trailAccum >= 0.035) {
      this._trailAccum = 0;
      const hx = Math.cos(this.rotation);
      const hy = Math.sin(this.rotation);
      this._wakeTrail.push({
        x: this.x - hx * 24,
        y: this.y - hy * 24,
        life: 0.55,
        maxLife: 0.55,
        boosting: this.isBoosting,
      });
      if (this._wakeTrail.length > 22) {
        this._wakeTrail.shift();
      }
    }
    for (let i = this._wakeTrail.length - 1; i >= 0; i -= 1) {
      this._wakeTrail[i].life -= dt;
      if (this._wakeTrail[i].life <= 0) {
        this._wakeTrail.splice(i, 1);
      }
    }
  }

  _renderWakeTrail(ctx, camera, viewport) {
    if (this._wakeTrail.length < 2) {
      return;
    }
    const halfW = viewport.width * 0.5;
    const halfH = viewport.height * 0.5;
    ctx.save();
    for (let i = 1; i < this._wakeTrail.length; i += 1) {
      const prev = this._wakeTrail[i - 1];
      const curr = this._wakeTrail[i];
      const t = clamp(curr.life / curr.maxLife, 0, 1);
      ctx.strokeStyle = curr.boosting
        ? `rgba(116, 224, 255, ${(t * 0.55).toFixed(2)})`
        : `rgba(255, 214, 134, ${(t * 0.35).toFixed(2)})`;
      ctx.lineWidth = 1.2 + t * 2.6;
      ctx.beginPath();
      ctx.moveTo(halfW + (prev.x - camera.x), halfH + (prev.y - camera.y));
      ctx.lineTo(halfW + (curr.x - camera.x), halfH + (curr.y - camera.y));
      ctx.stroke();
    }
    ctx.restore();
  }

  _updateShockwaves(dt) {
    for (let i = this._shockwaves.length - 1; i >= 0; i -= 1) {
      const s = this._shockwaves[i];
      s.life -= dt;
      if (s.life <= 0) {
        this._shockwaves.splice(i, 1);
        continue;
      }
      const progress = 1 - s.life / s.maxLife;
      s.radius = lerp(16, s.maxRadius, progress);
    }
  }

  _renderShockwaves(ctx, camera, viewport) {
    if (this._shockwaves.length === 0) {
      return;
    }
    const halfW = viewport.width * 0.5;
    const halfH = viewport.height * 0.5;
    ctx.save();
    for (const s of this._shockwaves) {
      const alpha = clamp(s.life / s.maxLife, 0, 1);
      ctx.strokeStyle = `rgba(255, 162, 112, ${(alpha * 0.72).toFixed(2)})`;
      ctx.lineWidth = 2.4 * alpha;
      ctx.beginPath();
      ctx.arc(halfW + (s.x - camera.x), halfH + (s.y - camera.y), s.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}
