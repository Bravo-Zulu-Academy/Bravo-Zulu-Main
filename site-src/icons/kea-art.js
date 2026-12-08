// The Kea Flight School mascot (from the app's keaSVG), with the light-theme colours written in,
// drawn on a square sign-yellow tile for the home-screen icon.
const C = { bg: "#FFC915", body: "#55662A", head: "#6E8030", orange: "#E8641B", line: "#3C4A18", beak: "#3A3F46", beak2: "#727985", eye: "#16110C", glint: "#FFFFFF", set: "#1E232B" };
function bird() {
  return `<path fill="${C.body}" d="M9 64 C9 47 17 34 30 31 C45 28 55 39 56 53 L57 64 Z"/>
  <path fill="${C.orange}" d="M11 64 C13 55 18 48 25 46 C24 52 22 58 21 64 Z"/>
  <path fill="none" stroke="${C.line}" stroke-width="1.6" stroke-linecap="round" d="M25 42 q4 3 8 0 M33 46 q4 3 8 0 M41 42 q4 3 8 0 M28 53 q4 3 8 0 M38 55 q4 3 8 0"/>
  <ellipse fill="${C.head}" cx="33" cy="25" rx="15" ry="14"/>
  <path fill="none" stroke="${C.line}" stroke-width="1.6" stroke-linecap="round" d="M25 23 q3 2 6 0 M29 16 q3 2 6 0"/>
  <path fill="${C.beak}" d="M43 18 C54 17 60 26 56.5 38 C55 33.5 51 30.5 46 30 Z"/>
  <path fill="${C.beak2}" d="M45 29 C49 30 51 32.5 51 35.5 C48 34.5 46 33 44 32 Z"/>
  <circle fill="${C.eye}" cx="38" cy="21" r="3.4"/><circle fill="${C.glint}" cx="39.2" cy="19.8" r="1.1"/>
  <path fill="none" stroke="${C.set}" stroke-width="3" stroke-linecap="round" d="M21 19 C22 7 41 4 47 12"/>
  <rect fill="${C.set}" x="16" y="18" width="8" height="12" rx="3.5"/>
  <path fill="none" stroke="${C.set}" stroke-width="1.8" stroke-linecap="round" d="M20 30 C20 36 25 39 30 39"/>
  <circle fill="${C.set}" cx="31" cy="39" r="2.2"/>`;
}
// scale < 1 shrinks the bird towards the bottom centre (it stands on the bottom edge).
function iconSVG(scale = 0.9) {
  const tx = 32 - 33.5 * scale, ty = 64 - 64 * scale;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${C.bg}"/><g transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${scale})">${bird()}</g></svg>`;
}
module.exports = { iconSVG, bird, C };
