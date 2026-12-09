import { clamp, lerp } from "../utils/math.js";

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
 * Controllable spacecraft equipped with an adjustable, animated solar sail.
 */
export class Spaceship {
  /**
   * @param {object} [options]
   * @param {number} [options.x=0]
   * @param {number} [options.y=0]
   * @param {number} [options.rotation=-0.45]
   * @param {number} [options.sailAngle=12]
   * @param {number} [options.energy=85]
   * @param {number} [options.collisionRadius=26]
   */
  constructor(options = {}) {
    this.x = options.x ?? 0;
    this.y = options.y ?? 0;
    this.vx = options.vx ?? 18;
    this.vy = options.vy ?? -6;
    this.rotation = options.rotation ?? -0.35;
    this.angularVelocity = 0;

    this.sailAngle = options.sailAngle ?? 12;
    this.visualSailAngle = this.sailAngle;
    this.sailBillow = 0.6;
    this.bankTilt = 0;

    this.energy = options.energy ?? 85;
    this.collisionRadius = options.collisionRadius ?? 26;
    this.maxSpeed = options.maxSpeed ?? 260;

    this.isBoosting = false;
    this.isBraking = false;
    this.isDraggingSail = false;
    this.hitFlashTimer = 0;
    this.invulnerableTimer = 0;
    this.solarCapture = 0.85;
    this._animTime = 0;
    this._exhaustParticles = [];
  }

  /**
   * Reset ship position, velocity, orientation, and sail state.
   */
  reset() {
    this.x = 0;
    this.y = 0;
    this.vx = 18;
    this.vy = -6;
    this.rotation = -0.35;
    this.angularVelocity = 0;
    this.sailAngle = 12;
    this.visualSailAngle = 12;
    this.sailBillow = 0.6;
    this.bankTilt = 0;
    this.energy = 85;
    this.isBoosting = false;
    this.isBraking = false;
    this.isDraggingSail = false;
    this.hitFlashTimer = 0;
    this.invulnerableTimer = 0;
    this._exhaustParticles = [];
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
   * Aim the solar sail toward a world or screen-relative target angle in radians.
   * Converts world/screen target direction into the sail's local [-80, 80] gimbal range.
   * @param {number} targetAngleRad
   */
  aimSailTowardAngle(targetAngleRad) {
    const relativeRad = normalizeAngle(targetAngleRad - this.rotation);
    const relativeDeg = (relativeRad * 180) / Math.PI;
    this.setSailAngle(clamp(relativeDeg, -80, 80));
  }

  /**
   * Return current scalar speed in game units/s.
   * @returns {number}
   */
  getSpeed() {
    return Math.hypot(this.vx, this.vy);
  }

  /**
   * Apply steering, thrust/brake, and sail-trim inputs, then advance 2D physics & animations.
   * @param {object} controls
   * @param {number} [controls.turn=0] -1 left, +1 right
   * @param {number} [controls.sailDelta=0] degrees/sec adjustment multiplier
   * @param {boolean} [controls.boost=false]
   * @param {boolean} [controls.brake=false]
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

    const turn = clamp(controls?.turn ?? 0, -1, 1);
    const sailDelta = clamp(controls?.sailDelta ?? 0, -1, 1);
    const boostRequested = Boolean(controls?.boost);
    const brakeRequested = Boolean(controls?.brake);

    // Smooth rotational acceleration and damping.
    const angularAccel = 5.4;
    const angularDamping = 4.2;
    this.angularVelocity += turn * angularAccel * dt;
    this.angularVelocity *= Math.exp(-angularDamping * dt);
    this.rotation = normalizeAngle(this.rotation + this.angularVelocity * dt);

    // Optional keyboard/button sail angle trim.
    if (sailDelta !== 0) {
      this.adjustSailAngle(sailDelta * 95 * dt);
    }

    // Smooth visual sail easing and banking animations.
    const sailFollow = reducedMotion ? 1 : Math.min(1, dt * 14);
    this.visualSailAngle = lerp(this.visualSailAngle, this.sailAngle, sailFollow);
    this.bankTilt = lerp(
      this.bankTilt,
      turn * 0.24,
      reducedMotion ? 1 : Math.min(1, dt * 9)
    );

    // Sail world orientation & solar photon thrust calculation.
    const sailWorldRad = this.rotation + (this.visualSailAngle * Math.PI) / 180;
    const sailNormalX = Math.cos(sailWorldRad);
    const sailNormalY = Math.sin(sailWorldRad);

    // Alignment between sail normal and incoming solar wind vector.
    const windDot =
      sailNormalX * solarWind.directionX + sailNormalY * solarWind.directionY;
    this.solarCapture = Math.max(0.12, Math.abs(windDot));

    const targetBillow = clamp(0.25 + this.solarCapture * 0.85, 0.2, 1.15);
    this.sailBillow = lerp(
      this.sailBillow,
      targetBillow,
      reducedMotion ? 1 : Math.min(1, dt * 7)
    );

    // Photon radiation force pushes along the ship heading & sail normal blend.
    const headingX = Math.cos(this.rotation);
    const headingY = Math.sin(this.rotation);
    const solarForce = solarWind.strength * this.solarCapture * 42;
    const thrustDirX = lerp(solarWind.directionX, headingX, 0.72);
    const thrustDirY = lerp(solarWind.directionY, headingY, 0.72);
    const thrustLen = Math.hypot(thrustDirX, thrustDirY) || 1;

    this.vx += (thrustDirX / thrustLen) * solarForce * dt;
    this.vy += (thrustDirY / thrustLen) * solarForce * dt;

    // Capacitor boost & retro-brake thrusters.
    this.isBoosting = boostRequested && this.energy > 1.5;
    this.isBraking = brakeRequested && !this.isBoosting;

    if (this.isBoosting) {
      const boostAccel = 145;
      this.vx += headingX * boostAccel * dt;
      this.vy += headingY * boostAccel * dt;
      this.energy = clamp(this.energy - 22 * dt, 0, 100);
      this._spawnExhaust(headingX, headingY);
    } else {
      const recharge = 3.2 + this.solarCapture * 5.8;
      this.energy = clamp(this.energy + recharge * dt, 0, 100);
    }

    if (this.isBraking) {
      const brakeFactor = Math.exp(-2.8 * dt);
      this.vx *= brakeFactor;
      this.vy *= brakeFactor;
    } else {
      // Subtle space drag so speed settles comfortably at cruise equilibrium.
      const cruiseDrag = Math.exp(-0.28 * dt);
      this.vx *= cruiseDrag;
      this.vy *= cruiseDrag;
    }

    // Clamp max velocity.
    const speed = this.getSpeed();
    if (speed > this.maxSpeed) {
      const ratio = this.maxSpeed / speed;
      this.vx *= ratio;
      this.vy *= ratio;
    }

    // Integrate world position.
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    this._updateExhaustParticles(dt);
  }

  /**
   * Resolve a circle-to-circle collision against an obstacle.
   * @param {{ x: number, y: number, radius: number }} obstacle
   * @param {number} normalX Unit normal from obstacle toward ship.
   * @param {number} normalY
   * @param {number} overlap Penetration depth in world units.
   * @returns {boolean} True if impact impulse/flash was triggered (outside invulnerability).
   */
  resolveCollision(obstacle, normalX, normalY, overlap) {
    this.x += normalX * overlap;
    this.y += normalY * overlap;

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

    this.angularVelocity += (normalX * this.vy - normalY * this.vx) * 0.015;
    this.hitFlashTimer = 0.28;
    this.invulnerableTimer = 0.55;
    return true;
  }

  /**
   * Render the spacecraft, animated solar sail, thruster plumes, and direction indicators.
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

    this._renderExhaustParticles(ctx, camera, viewport);

    ctx.save();
    ctx.translate(screenX, screenY);
    ctx.scale(scale, scale);

    // 1. Diegetic direction indicators (Velocity vector, Heading arrow, Sail drag arc).
    this._renderDirectionIndicators(ctx, solarWind);

    // 2. Ship orientation & banking transform.
    ctx.save();
    ctx.rotate(this.rotation);

    const bankScaleY = 1 - Math.abs(this.bankTilt) * 0.28;
    ctx.scale(1, bankScaleY);

    // Boost plasma cone behind stern.
    if (this.isBoosting) {
      const flicker = reducedMotion ? 1 : 0.88 + 0.18 * Math.sin(this._animTime * 42);
      const plume = ctx.createRadialGradient(-24, 0, 2, -46, 0, 40 * flicker);
      plume.addColorStop(0, "rgba(154, 234, 255, 0.95)");
      plume.addColorStop(0.45, "rgba(86, 174, 255, 0.45)");
      plume.addColorStop(1, "rgba(86, 174, 255, 0)");
      ctx.fillStyle = plume;
      ctx.beginPath();
      ctx.arc(-34, 0, 40 * flicker, 0, Math.PI * 2);
      ctx.fill();
    }

    // Retro-brake bow puffs when braking.
    if (this.isBraking) {
      ctx.strokeStyle = "rgba(148, 224, 255, 0.72)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(22, -6);
      ctx.lineTo(36, -15);
      ctx.moveTo(22, 6);
      ctx.lineTo(36, 15);
      ctx.stroke();
    }

    // 3. Large adjustable & animated parabolic Solar Sail.
    this._renderSolarSail(ctx, reducedMotion);

    // 4. Spacecraft hull & cockpit core.
    const isFlashing = this.hitFlashTimer > 0 && Math.floor(this.hitFlashTimer * 28) % 2 === 0;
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

    // Central spine & cockpit beacon.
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

  _renderSolarSail(ctx, reducedMotion) {
    const sailRad = (this.visualSailAngle * Math.PI) / 180;
    const flutter = reducedMotion ? 0 : Math.sin(this._animTime * 4.5) * 2.2;
    const billowDepth = 20 + this.sailBillow * 16 + flutter;
    const spanHalf = 66;

    ctx.save();
    ctx.rotate(sailRad);

    // Outer photon shimmer halo along sail membrane.
    const sheenAlpha = 0.25 + this.solarCapture * 0.55;
    const sailGrad = ctx.createLinearGradient(-billowDepth * 0.5, -spanHalf, 16, spanHalf);
    sailGrad.addColorStop(0, `rgba(255, 240, 186, ${sheenAlpha})`);
    sailGrad.addColorStop(0.5, `rgba(255, 196, 94, ${sheenAlpha * 0.85})`);
    sailGrad.addColorStop(1, `rgba(255, 140, 68, ${sheenAlpha * 0.65})`);

    ctx.fillStyle = sailGrad;
    ctx.strokeStyle = this.isDraggingSail
      ? "rgba(255, 246, 204, 0.98)"
      : "rgba(255, 232, 178, 0.88)";
    ctx.lineWidth = this.isDraggingSail ? 2.6 : 2;

    ctx.beginPath();
    ctx.moveTo(8, -spanHalf);
    ctx.quadraticCurveTo(-billowDepth, 0, 8, spanHalf);
    ctx.quadraticCurveTo(16 - billowDepth * 0.25, 0, 8, -spanHalf);
    ctx.fill();
    ctx.stroke();

    // Structural carbon spars & center boom.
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
    // Ship forward heading guide + chevron.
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

    // Velocity drift vector chevron when ship has speed.
    const speed = this.getSpeed();
    if (speed > 4) {
      const velAngle = Math.atan2(this.vy, this.vx);
      const vectorDist = clamp(42 + speed * 0.16, 44, 72);
      ctx.save();
      ctx.rotate(velAngle);
      ctx.strokeStyle = "rgba(94, 227, 161, 0.58)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(32, 0);
      ctx.lineTo(vectorDist, 0);
      ctx.stroke();

      ctx.fillStyle = "rgba(94, 227, 161, 0.88)";
      ctx.beginPath();
      ctx.arc(vectorDist + 3, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Sail angle arc + drag indicator ring.
    const sailWorldRad = this.rotation + (this.visualSailAngle * Math.PI) / 180;
    ctx.save();
    ctx.strokeStyle = this.isDraggingSail
      ? "rgba(255, 212, 121, 0.55)"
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

    // Sail normal pointer tick on the arc.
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

    // Solar wind flow indicator arrow orbiting outside the arc.
    const windAngle = Math.atan2(solarWind.directionY, solarWind.directionX);
    ctx.rotate(windAngle);
    ctx.fillStyle = "rgba(255, 198, 108, 0.75)";
    ctx.beginPath();
    ctx.moveTo(-70, 0);
    ctx.lineTo(-80, -4);
    ctx.lineTo(-78, 0);
    ctx.lineTo(-80, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _spawnExhaust(headingX, headingY) {
    if (this._exhaustParticles.length >= 28) {
      return;
    }
    this._exhaustParticles.push({
      x: this.x - headingX * 26,
      y: this.y - headingY * 26,
      vx: this.vx - headingX * 95 + (Math.random() - 0.5) * 28,
      vy: this.vy - headingY * 95 + (Math.random() - 0.5) * 28,
      life: 0.35,
      maxLife: 0.35,
      size: 2.8,
    });
  }

  _updateExhaustParticles(dt) {
    for (let i = this._exhaustParticles.length - 1; i >= 0; i -= 1) {
      const p = this._exhaustParticles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this._exhaustParticles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  _renderExhaustParticles(ctx, camera, viewport) {
    ctx.save();
    for (const p of this._exhaustParticles) {
      const sx = viewport.width * 0.5 + (p.x - camera.x);
      const sy = viewport.height * 0.5 + (p.y - camera.y);
      const alpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.globalAlpha = alpha * 0.7;
      ctx.fillStyle = "#7be2ff";
      ctx.beginPath();
      ctx.arc(sx, sy, p.size * alpha, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
