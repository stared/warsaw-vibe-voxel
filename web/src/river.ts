// Share the same phase between normal water and the moving flood surface.
// Oblique waves with a slower bend avoid the repeating square pattern.
export const RIPPLES = `
float riverRipples(vec2 cell, float t) {
  float bend = sin(dot(cell, vec2(0.13, 0.21)) + t * 0.35);
  float swell = sin(dot(cell, vec2(0.37, -0.23)) + bend + t * 0.7);
  float chop = sin(dot(cell, vec2(0.41, 1.33)) + 1.8 * swell - t * 1.4);
  return 0.5 + 0.18 * swell + 0.16 * chop;
}`;
