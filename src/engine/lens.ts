// At the plane through the pivot, image scale is proportional to focal length / radius.
// Offer only whole-millimetre settings reachable without crossing either travel stop.
export function lensLimits(
  lens: number,
  radius: number,
  near: number,
  far: number,
  fitted: number,
): [number, number] {
  const scale = lens / radius;
  const minimum = near * scale,
    maximum = far * scale;
  const home = Math.round(fitted);
  // The home tick represents the exact authored lens, which can be fractional.
  const lower = Math.ceil(minimum - 1e-7);
  const upper = Math.floor(maximum + 1e-7);
  return [
    Math.max(
      Math.min(12, home),
      fitted >= minimum - 1e-7
        ? Math.min(home, lower)
        : Math.max(home + 1, lower),
    ),
    Math.min(
      Math.max(120, home),
      fitted <= maximum + 1e-7
        ? Math.max(home, upper)
        : Math.min(home - 1, upper),
    ),
  ];
}
