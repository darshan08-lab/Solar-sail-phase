import { lerp } from "../utils/math.js";

/**
 * Renders distant celestial bodies (host star corona, nebula glow, ringed giant, exoplanets).
 */
export class DistantPlanets {
  constructor() {
    this.time = 0;
    this.parallaxX = 0;
    this.parallaxY = 0;

    this.sunAnchor = { nx: 0.84, ny: 0.17 };
  }

  /**
   * Handle viewport changes cleanly; planet positions are computed proportionally.
   * @param {{ width: number, height: number }} _viewport
   */
  resize(_viewport) {
    // Proportional layout adapts dynamically inside render.
  }

  /**
   * Advance subtle orbital motion and pointer parallax.
   * @param {number} dt
   * @param {{ pointer?: { normalizedX: number, normalizedY: number, active: boolean } }} [input]
   */
  update(dt, input) {
    this.time += dt;

    const targetX = input?.pointer?.active ? -input.pointer.normalizedX : 0;
    const targetY = input?.pointer?.active ? -input.pointer.normalizedY : 0;
    const smoothing = Math.min(1, dt * 2.5);
    this.parallaxX = lerp(this.parallaxX, targetX, smoothing);
    this.parallaxY = lerp(this.parallaxY, targetY, smoothing);
  }

  /**
   * Render distant sun, nebula glow, and planetary bodies in depth order.
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ width: number, height: number }} viewport
   */
  render(ctx, viewport) {
    const { width, height } = viewport;
    const minDim = Math.min(width, height);

    const sunX = width * this.sunAnchor.nx + this.parallaxX * 4;
    const sunY = height * this.sunAnchor.ny + this.parallaxY * 4;

    this._renderNebulaWash(ctx, width, height, minDim);
    this._renderDistantSun(ctx, sunX, sunY, minDim);

    // Far sapphire ice world with an orbiting moonlet.
    const iceX = width * 0.22 + this.parallaxX * 8;
    const iceY = height * 0.24 + this.parallaxY * 8;
    const iceRadius = Math.max(18, minDim * 0.042);
    this._renderPlanetSphere(ctx, {
      x: iceX,
      y: iceY,
      radius: iceRadius,
      sunX,
      sunY,
      litColor: "#78c6ff",
      midColor: "#2e5f99",
      darkColor: "#0a1733",
      atmosphereColor: "rgba(122, 206, 255, 0.34)",
    });
    this._renderMoonlet(ctx, iceX, iceY, iceRadius, sunX, sunY);

    // Tiny far ochre crescent planet on the right mid-field.
    const farX = width * 0.72 + this.parallaxX * 6;
    const farY = height * 0.62 + this.parallaxY * 6;
    const farRadius = Math.max(11, minDim * 0.022);
    this._renderPlanetSphere(ctx, {
      x: farX,
      y: farY,
      radius: farRadius,
      sunX,
      sunY,
      litColor: "#e6b88a",
      midColor: "#7d5540",
      darkColor: "#14101c",
      atmosphereColor: "rgba(255, 198, 138, 0.22)",
    });

    // Foreground-distant ringed gas giant anchored in the lower-left quadrant.
    const giantX = width * 0.24 + this.parallaxX * 14;
    const giantY = height * 0.74 + this.parallaxY * 14;
    const giantRadius = Math.max(44, minDim * 0.115);
    this._renderRingedGiant(ctx, giantX, giantY, giantRadius, sunX, sunY);
  }

  /**
   * Paint soft cosmic nebula clouds across the deep-space backdrop.
   */
  _renderNebulaWash(ctx, width, height, minDim) {
    ctx.save();

    const washA = ctx.createRadialGradient(
      width * 0.28 + this.parallaxX * 3,
      height * 0.36 + this.parallaxY * 3,
      minDim * 0.04,
      width * 0.28 + this.parallaxX * 3,
      height * 0.36 + this.parallaxY * 3,
      minDim * 0.62
    );
    washA.addColorStop(0, "rgba(42, 74, 152, 0.16)");
    washA.addColorStop(0.55, "rgba(25, 42, 96, 0.08)");
    washA.addColorStop(1, "rgba(6, 10, 24, 0)");

    ctx.fillStyle = washA;
    ctx.fillRect(0, 0, width, height);

    const washB = ctx.createRadialGradient(
      width * 0.74 + this.parallaxX * 2,
      height * 0.68 + this.parallaxY * 2,
      minDim * 0.03,
      width * 0.74 + this.parallaxX * 2,
      height * 0.68 + this.parallaxY * 2,
      minDim * 0.5
    );
    washB.addColorStop(0, "rgba(116, 62, 138, 0.12)");
    washB.addColorStop(0.6, "rgba(38, 28, 76, 0.05)");
    washB.addColorStop(1, "rgba(6, 10, 24, 0)");

    ctx.fillStyle = washB;
    ctx.fillRect(0, 0, width, height);

    ctx.restore();
  }

  /**
   * Render the distant host star and soft solar corona.
   */
  _renderDistantSun(ctx, sunX, sunY, minDim) {
    const pulse = 1 + 0.025 * Math.sin(this.time * 1.1);
    const coreRadius = Math.max(12, minDim * 0.026) * pulse;
    const coronaRadius = coreRadius * 7.2;

    ctx.save();
    const corona = ctx.createRadialGradient(
      sunX,
      sunY,
      coreRadius * 0.3,
      sunX,
      sunY,
      coronaRadius
    );
    corona.addColorStop(0, "rgba(255, 248, 224, 0.96)");
    corona.addColorStop(0.14, "rgba(255, 214, 130, 0.55)");
    corona.addColorStop(0.38, "rgba(255, 166, 84, 0.18)");
    corona.addColorStop(1, "rgba(255, 132, 64, 0)");

    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(sunX, sunY, coronaRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fff9e6";
    ctx.beginPath();
    ctx.arc(sunX, sunY, coreRadius, 0, Math.PI * 2);
    ctx.fill();

    // Subtle animated solar prominence arc on menu host star.
    const flareAngle = this.time * 0.22 + 1.1;
    const x1 = sunX + Math.cos(flareAngle - 0.3) * coreRadius * 0.92;
    const y1 = sunY + Math.sin(flareAngle - 0.3) * coreRadius * 0.92;
    const x2 = sunX + Math.cos(flareAngle + 0.3) * coreRadius * 0.92;
    const y2 = sunY + Math.sin(flareAngle + 0.3) * coreRadius * 0.92;
    const cx = sunX + Math.cos(flareAngle) * coreRadius * 1.75;
    const cy = sunY + Math.sin(flareAngle) * coreRadius * 1.75;
    ctx.strokeStyle = "rgba(255, 224, 150, 0.55)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Render a shaded sphere with directional solar illumination and rim atmosphere.
   */
  _renderPlanetSphere(ctx, config) {
    const {
      x,
      y,
      radius,
      sunX,
      sunY,
      litColor,
      midColor,
      darkColor,
      atmosphereColor,
    } = config;

    const angleToSun = Math.atan2(sunY - y, sunX - x);
    const highlightX = x + Math.cos(angleToSun) * radius * 0.42;
    const highlightY = y + Math.sin(angleToSun) * radius * 0.42;

    ctx.save();

    // Soft atmospheric halo around planet limb.
    const halo = ctx.createRadialGradient(
      x,
      y,
      radius * 0.88,
      x,
      y,
      radius * 1.24
    );
    halo.addColorStop(0, atmosphereColor);
    halo.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, radius * 1.24, 0, Math.PI * 2);
    ctx.fill();

    // Directional planet body gradient.
    const bodyGradient = ctx.createRadialGradient(
      highlightX,
      highlightY,
      radius * 0.1,
      x,
      y,
      radius * 1.1
    );
    bodyGradient.addColorStop(0, litColor);
    bodyGradient.addColorStop(0.5, midColor);
    bodyGradient.addColorStop(1, darkColor);

    ctx.fillStyle = bodyGradient;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /**
   * Render a tiny moonlet orbiting the sapphire ice world.
   */
  _renderMoonlet(ctx, parentX, parentY, parentRadius, sunX, sunY) {
    const orbitAngle = this.time * 0.18 + 0.8;
    const orbitRx = parentRadius * 2.05;
    const orbitRy = parentRadius * 0.65;
    const moonX = parentX + Math.cos(orbitAngle) * orbitRx;
    const moonY = parentY + Math.sin(orbitAngle) * orbitRy;
    const moonRadius = Math.max(2.6, parentRadius * 0.18);

    this._renderPlanetSphere(ctx, {
      x: moonX,
      y: moonY,
      radius: moonRadius,
      sunX,
      sunY,
      litColor: "#dce6f5",
      midColor: "#6d7d96",
      darkColor: "#141c2b",
      atmosphereColor: "rgba(210, 225, 255, 0.15)",
    });
  }

  /**
   * Render a tilted ringed gas giant split cleanly into back ring, body, and front ring.
   */
  _renderRingedGiant(ctx, x, y, radius, sunX, sunY) {
    const ringTilt = -0.34;
    const outerRx = radius * 2.15;
    const outerRy = radius * 0.56;

    // Back half of the planetary rings.
    this._renderRingArc(ctx, x, y, outerRx, outerRy, ringTilt, Math.PI, Math.PI * 2, 0.48);

    // Gas giant sphere + subtle atmospheric bands clipped to the sphere.
    this._renderPlanetSphere(ctx, {
      x,
      y,
      radius,
      sunX,
      sunY,
      litColor: "#f0c99d",
      midColor: "#8f6556",
      darkColor: "#141020",
      atmosphereColor: "rgba(244, 198, 146, 0.24)",
    });

    this._renderPlanetBands(ctx, x, y, radius, ringTilt);

    // Front half of the planetary rings crossing in front of the sphere.
    this._renderRingArc(ctx, x, y, outerRx, outerRy, ringTilt, 0, Math.PI, 0.82);
  }

  /**
   * Draw subtle cloud bands clipped inside the gas giant's silhouette.
   */
  _renderPlanetBands(ctx, x, y, radius, tilt) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.clip();

    ctx.translate(x, y);
    ctx.rotate(tilt);

    const bands = [
      { y: -0.45, h: 0.14, color: "rgba(255, 228, 196, 0.12)" },
      { y: -0.15, h: 0.18, color: "rgba(74, 46, 48, 0.16)" },
      { y: 0.18, h: 0.12, color: "rgba(245, 206, 166, 0.11)" },
      { y: 0.44, h: 0.16, color: "rgba(46, 30, 44, 0.18)" },
    ];

    for (const band of bands) {
      ctx.fillStyle = band.color;
      ctx.fillRect(-radius * 1.2, band.y * radius, radius * 2.4, band.h * radius);
    }
    ctx.restore();
  }

  /**
   * Render either the back or front arc of a tilted planetary ring system.
   */
  _renderRingArc(ctx, x, y, rx, ry, tilt, startAngle, endAngle, alphaScale) {
    const ringBands = [
      { scale: 1.0, width: rx * 0.085, color: `rgba(222, 194, 164, ${0.26 * alphaScale})` },
      { scale: 0.86, width: rx * 0.065, color: `rgba(246, 224, 194, ${0.38 * alphaScale})` },
      { scale: 0.74, width: rx * 0.035, color: `rgba(176, 152, 134, ${0.22 * alphaScale})` },
    ];

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);

    for (const band of ringBands) {
      ctx.strokeStyle = band.color;
      ctx.lineWidth = band.width;
      ctx.beginPath();
      ctx.ellipse(
        0,
        0,
        rx * band.scale,
        ry * band.scale,
        0,
        startAngle,
        endAngle
      );
      ctx.stroke();
    }

    ctx.restore();
  }
}
