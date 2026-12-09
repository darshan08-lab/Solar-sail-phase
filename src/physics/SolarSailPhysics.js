import { clamp } from "../utils/math.js";

/**
 * Compute solar radiation pressure force and acceleration acting on an angled solar sail.
 *
 * Uses specular photon reflection physics:
 * - Intercepted solar flux scales with cos(alpha), where alpha is the incidence angle
 *   between the solar wind vector and the sail surface normal.
 * - Reflected momentum transfer acts along the downwind sail normal proportional to cos^2(alpha),
 *   producing directional lateral thrust when the sail is angled relative to the wind.
 * - A small absorbed fraction acts directly along the solar wind vector proportional to cos(alpha).
 *
 * @param {object} params
 * @param {number} params.sailWorldAngle Sail normal angle in world space (radians).
 * @param {number} params.windStrength Normalized solar wind pressure (e.g. 0.6..1.8).
 * @param {number} params.windDirectionX Unit X component of solar wind travel direction.
 * @param {number} params.windDirectionY Unit Y component of solar wind travel direction.
 * @param {number} [params.baseForce=78] Maximum thrust force at 1.0 wind strength and 0 deg incidence.
 * @param {number} [params.reflectivity=0.9] Specular reflectivity factor [0..1].
 * @param {number} [params.efficiencyMultiplier=1] Material/upgrade/integrity capture multiplier.
 * @param {number} [params.mass=1.2] Spacecraft mass for F = m * a.
 * @param {number} [params.deployment=1] Sail deployment ratio [0..1.6] (0 = folded, 1 = full sail).
 * @returns {{
 *   forceX: number,
 *   forceY: number,
 *   accelX: number,
 *   accelY: number,
 *   forceMagnitude: number,
 *   pushNormalX: number,
 *   pushNormalY: number,
 *   cosAlpha: number,
 *   efficiency: number,
 *   incidenceDeg: number
 * }}
 */
export function computeSolarSailForce({
  sailWorldAngle,
  windStrength,
  windDirectionX,
  windDirectionY,
  baseForce = 78,
  reflectivity = 0.9,
  efficiencyMultiplier = 1,
  mass = 1.2,
  deployment = 1,
}) {
  const windLen = Math.hypot(windDirectionX, windDirectionY) || 1;
  const wx = windDirectionX / windLen;
  const wy = windDirectionY / windLen;

  const nx = Math.cos(sailWorldAngle);
  const ny = Math.sin(sailWorldAngle);

  // Double-sided reflective membrane always pushes into the downwind half-space.
  const rawDot = nx * wx + ny * wy;
  const sign = rawDot >= 0 ? 1 : -1;
  const pushNormalX = nx * sign;
  const pushNormalY = ny * sign;

  const cosAlpha = clamp(Math.abs(rawDot), 0, 1);
  const efficiency = cosAlpha * cosAlpha;
  const incidenceDeg = (Math.acos(cosAlpha) * 180) / Math.PI;

  const effectiveWind = Math.max(0, windStrength) * clamp(deployment, 0, 2);
  const maxAvailableForce =
    baseForce * effectiveWind * Math.max(0.1, efficiencyMultiplier);

  const specularForce = maxAvailableForce * reflectivity * efficiency;
  const absorbedForce = maxAvailableForce * (1 - reflectivity) * cosAlpha;

  const forceX = pushNormalX * specularForce + wx * absorbedForce;
  const forceY = pushNormalY * specularForce + wy * absorbedForce;
  const forceMagnitude = Math.hypot(forceX, forceY);

  const safeMass = Math.max(0.1, mass);
  return {
    forceX,
    forceY,
    accelX: forceX / safeMass,
    accelY: forceY / safeMass,
    forceMagnitude,
    pushNormalX,
    pushNormalY,
    cosAlpha,
    efficiency,
    incidenceDeg,
  };
}
