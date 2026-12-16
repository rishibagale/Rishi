/**
 * Shared physical dimensions, material response ranges, and camera framing
 * contract for the hardcover edition of "Rishi's mind".
 */
export const BOOK_CONTRACT = {
  seed: 20261216,
  units: "metre",
  title: "Rishi’s",
  titleLine2: "mind",
  subtitle: "A LIVING INVESTIGATION",
  edition: "FIRST LIVING EDITION · V1.0",
  author: "RISHI BAGALE",

  dimensions: {
    coverWidth: 1.56,
    coverHeight: 2.24,
    boardThickness: 0.036,
    boardBevel: 0.007,
    boardCornerRadius: 0.026,
    overhang: 0.048,
    pageThickness: 0.256,
    spineArcDepth: 0.145,
    hingeGap: 0.014,
  },

  palette: {
    // Deep Prussian buckram cloth, burnished brass foil, oxblood silk, cotton rag
    clothHex: "#1B2638",
    clothShadowHex: "#121A28",
    brassHex: "#D2AC5E",
    brassBrightHex: "#EAD08E",
    oxbloodHex: "#74242C",
    paperHex: "#F5EFE3",
    paperEdgeHex: "#EBE2D0",
    inkHex: "#1D1916",
    deskHex: "#181512",
  },

  camera: {
    fovDeg: 36,
    near: 0.1,
    far: 40,
    closedPosition: [1.55, 2.58, 3.05],
    closedTarget: [-0.08, 0.18, 0.04],
    openPosition: [-0.68, 3.95, 3.25],
    openTarget: [-0.72, 0.16, 0.04],
  },

  lightingPresets: {
    lamp: {
      label: "Desk Lamp",
      background: 0x100f0e,
      keyColor: 0xffe4be,
      keyIntensity: 2.85,
      keyPosition: [2.8, 4.6, 2.3],
      skyColor: 0x8ea8cc,
      groundColor: 0x261d15,
      hemiIntensity: 0.44,
      rimColor: 0xc2d4ed,
      rimIntensity: 0.65,
      envIntensity: 0.34,
    },
    daylight: {
      label: "Daylight Study",
      background: 0x1c2026,
      keyColor: 0xfff8ee,
      keyIntensity: 2.65,
      keyPosition: [2.4, 5.2, 2.9],
      skyColor: 0xd6e3f5,
      groundColor: 0x3b332b,
      hemiIntensity: 0.62,
      rimColor: 0xffffff,
      rimIntensity: 0.55,
      envIntensity: 0.48,
    },
  },
};

export const CHAPTER_SUMMARIES = [
  "0. Preface — Living Investigation",
  "I. The Foundations",
  "II. Human Cognition",
  "III. Society’s Invisible Structures",
  "IV. Curiosity & Civilization",
  "V. Reality & Perception",
  "VI. The Observer Becomes the Observed",
];
