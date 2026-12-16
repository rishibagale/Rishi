import * as THREE from "three";
import { BOOK_CONTRACT } from "./book-contract.js";

function createRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  return { canvas, ctx };
}

/**
 * Generates paired Tangent-Space Normal, Roughness, and Metalness maps
 * from a scalar heightfield and metallic foil mask.
 */
function deriveMapsFromScalarFields(width, height, heightField, foilMask, baseRoughness, foilRoughness, normalStrength) {
  const normalData = new Uint8ClampedArray(width * height * 4);
  const roughData = new Uint8ClampedArray(width * height * 4);
  const metalData = new Uint8ClampedArray(width * height * 4);

  const sample = (x, y) => {
    const cx = Math.max(0, Math.min(width - 1, x));
    const cy = Math.max(0, Math.min(height - 1, y));
    return heightField[cy * width + cx];
  };

  for (let y = 0; y < height; y++) {
    // Write bottom-to-top rows so DataTexture (flipY=false) aligns pixel-for-pixel with CanvasTexture (flipY=true)
    const dstY = height - 1 - y;
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const p4 = (dstY * width + x) * 4;

      const hL = sample(x - 1, y);
      const hR = sample(x + 1, y);
      const hD = sample(x, y + 1);
      const hU = sample(x, y - 1);

      // OpenGL tangent space: U right (+X), V up (-canvasY). Normal = normalize(-dH/dU, -dH/dV, 1)
      const dx = (hL - hR) * normalStrength;
      const dy = (hD - hU) * normalStrength;
      const dz = 1.0;
      const invLen = 1.0 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      normalData[p4] = Math.round((dx * invLen * 0.5 + 0.5) * 255);
      normalData[p4 + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      normalData[p4 + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      normalData[p4 + 3] = 255;

      const foil = foilMask[idx];
      const r = baseRoughness * (1 - foil) + foilRoughness * foil;
      const rByte = Math.max(0, Math.min(255, Math.round(r * 255)));
      roughData[p4] = rByte;
      roughData[p4 + 1] = rByte;
      roughData[p4 + 2] = rByte;
      roughData[p4 + 3] = 255;

      const mByte = Math.max(0, Math.min(255, Math.round(foil * 0.94 * 255)));
      metalData[p4] = mByte;
      metalData[p4 + 1] = mByte;
      metalData[p4 + 2] = mByte;
      metalData[p4 + 3] = 255;
    }
  }

  const normalMap = new THREE.DataTexture(normalData, width, height, THREE.RGBAFormat);
  normalMap.colorSpace = THREE.NoColorSpace;
  normalMap.minFilter = THREE.LinearMipmapLinearFilter;
  normalMap.magFilter = THREE.LinearFilter;
  normalMap.generateMipmaps = true;
  normalMap.needsUpdate = true;

  const roughnessMap = new THREE.DataTexture(roughData, width, height, THREE.RGBAFormat);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.minFilter = THREE.LinearMipmapLinearFilter;
  roughnessMap.magFilter = THREE.LinearFilter;
  roughnessMap.generateMipmaps = true;
  roughnessMap.needsUpdate = true;

  const metalnessMap = new THREE.DataTexture(metalData, width, height, THREE.RGBAFormat);
  metalnessMap.colorSpace = THREE.NoColorSpace;
  metalnessMap.minFilter = THREE.LinearMipmapLinearFilter;
  metalnessMap.magFilter = THREE.LinearFilter;
  metalnessMap.generateMipmaps = true;
  metalnessMap.needsUpdate = true;

  return { normalMap, roughnessMap, metalnessMap };
}

function fillBuckramWeave(width, height, seed) {
  const rng = createRng(seed);
  const field = new Float32Array(width * height);
  // Subtle thread frequency suited for macro-to-arm's-length viewing
  for (let y = 0; y < height; y++) {
    const weftPhase = Math.sin((y / 3.2) * Math.PI * 2) * 0.5 + 0.5;
    const rowJitter = (rng() - 0.5) * 0.08;
    for (let x = 0; x < width; x++) {
      const warpPhase = Math.sin((x / 3.2) * Math.PI * 2) * 0.5 + 0.5;
      const checker = ((x >> 1) + (y >> 1)) & 1 ? warpPhase : weftPhase;
      const micro = (rng() - 0.5) * 0.12;
      field[y * width + x] = 0.5 + (checker - 0.5) * 0.28 + rowJitter + micro;
    }
  }
  return field;
}

function drawGeometricAxiomEmblem(ctx, cx, cy, radius) {
  ctx.save();
  ctx.translate(cx, cy);

  // Outer compass ring
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  // Inner concentric boundary
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.68, 0, Math.PI * 2);
  ctx.stroke();

  // Hexagonal lattice representing the 6 chapters of v1.0
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(a) * radius * 0.68;
    const py = Math.sin(a) * radius * 0.68;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();

  // Axis crosshairs extending slightly past outer ring
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-radius * 1.28, 0);
  ctx.lineTo(-radius * 0.3, 0);
  ctx.moveTo(radius * 0.3, 0);
  ctx.lineTo(radius * 1.28, 0);
  ctx.moveTo(0, -radius * 1.28);
  ctx.lineTo(0, -radius * 0.3);
  ctx.moveTo(0, radius * 0.3);
  ctx.lineTo(0, radius * 1.28);
  ctx.stroke();

  // Observer center iris dot
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.11, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function buildClothSurfaceBundle({ width, height, seed, paintArtwork }) {
  const weave = fillBuckramWeave(width, height, seed);
  const { canvas: artCanvas, ctx: artCtx } = makeCanvas(width, height);
  artCtx.clearRect(0, 0, width, height);

  const { canvas: blindCanvas, ctx: blindCtx } = makeCanvas(width, height);
  blindCtx.clearRect(0, 0, width, height);

  paintArtwork(artCtx, blindCtx, width, height);

  const artPixels = artCtx.getImageData(0, 0, width, height).data;
  const blindPixels = blindCtx.getImageData(0, 0, width, height).data;

  const { canvas: colorCanvas, ctx: colorCtx } = makeCanvas(width, height);
  const colorImg = colorCtx.createImageData(width, height);
  const colorData = colorImg.data;

  const foilMask = new Float32Array(width * height);
  const heightField = new Float32Array(width * height);

  const clothBase = new THREE.Color(BOOK_CONTRACT.palette.clothHex);
  const foilBase = new THREE.Color(BOOK_CONTRACT.palette.brassHex);

  const baseR = Math.round(clothBase.r * 255);
  const baseG = Math.round(clothBase.g * 255);
  const baseB = Math.round(clothBase.b * 255);
  const foilR = Math.round(foilBase.r * 255);
  const foilG = Math.round(foilBase.g * 255);
  const foilB = Math.round(foilBase.b * 255);

  for (let i = 0; i < width * height; i++) {
    const p4 = i * 4;
    const foil = artPixels[p4 + 3] / 255;
    const blind = blindPixels[p4 + 3] / 255;
    const grain = weave[i];

    foilMask[i] = foil;
    // Foil stamp and blind tooling both press inward into the cloth board
    heightField[i] = grain - foil * 0.65 - blind * 0.55;

    // Subtle fabric shading + slight darkening inside blind-debossed borders
    const clothShade = 0.86 + grain * 0.28 - blind * 0.16;
    const cr = Math.max(0, Math.min(255, baseR * clothShade));
    const cg = Math.max(0, Math.min(255, baseG * clothShade));
    const cb = Math.max(0, Math.min(255, baseB * clothShade));

    const foilShade = 0.94 + grain * 0.1;
    colorData[p4] = Math.round(cr * (1 - foil) + Math.min(255, foilR * foilShade) * foil);
    colorData[p4 + 1] = Math.round(cg * (1 - foil) + Math.min(255, foilG * foilShade) * foil);
    colorData[p4 + 2] = Math.round(cb * (1 - foil) + Math.min(255, foilB * foilShade) * foil);
    colorData[p4 + 3] = 255;
  }

  colorCtx.putImageData(colorImg, 0, 0);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.needsUpdate = true;

  const { normalMap, roughnessMap, metalnessMap } = deriveMapsFromScalarFields(
    width,
    height,
    heightField,
    foilMask,
    0.86,
    0.22,
    2.2,
  );
  normalMap.anisotropy = 8;
  roughnessMap.anisotropy = 8;
  metalnessMap.anisotropy = 8;

  return { map, normalMap, roughnessMap, metalnessMap };
}

/**
 * Creates all procedural PBR texture bundles for the hardcover edition.
 */
export function createBookTextureBundles() {
  const displayFont = '"Cormorant Garamond", "Palatino Linotype", Georgia, serif';
  const bodyFont = '"Newsreader", Georgia, serif';

  const frontCover = buildClothSurfaceBundle({
    width: 1024,
    height: 1470,
    seed: BOOK_CONTRACT.seed,
    paintArtwork: (foil, blind, w, h) => {
      // Blind-debossed double frame inset from board edge
      blind.strokeStyle = "#ffffff";
      blind.lineWidth = 4;
      blind.strokeRect(58, 64, w - 116, h - 128);
      blind.lineWidth = 2;
      blind.strokeRect(72, 78, w - 144, h - 156);

      // Subtle brass corner ornaments
      foil.strokeStyle = "#ffffff";
      foil.fillStyle = "#ffffff";
      foil.lineWidth = 2.4;
      const m = 72;
      const arm = 38;
      [
        [m, m, 1, 1],
        [w - m, m, -1, 1],
        [m, h - m, 1, -1],
        [w - m, h - m, -1, -1],
      ].forEach(([cx, cy, sx, sy]) => {
        foil.beginPath();
        foil.moveTo(cx, cy + sy * arm);
        foil.lineTo(cx, cy);
        foil.lineTo(cx + sx * arm, cy);
        foil.stroke();
      });

      // Top subtitle in small-caps style tracking
      foil.textAlign = "center";
      foil.textBaseline = "middle";
      foil.font = `600 24px ${displayFont}`;
      foil.fillText("A  L I V I N G  I N V E S T I G A T I O N", w / 2, 220);

      // Divider hairline
      foil.lineWidth = 1.6;
      foil.beginPath();
      foil.moveTo(w / 2 - 120, 260);
      foil.lineTo(w / 2 + 120, 260);
      foil.stroke();

      // Main stamped serif title
      foil.font = `600 132px ${displayFont}`;
      foil.fillText(BOOK_CONTRACT.title, w / 2, 425);
      foil.font = `italic 500 124px ${displayFont}`;
      foil.fillText(BOOK_CONTRACT.titleLine2, w / 2, 545);

      // Geometric epistemological reticle emblem
      drawGeometricAxiomEmblem(foil, w / 2, 825, 118);

      // Lower colophon / author
      foil.font = `500 21px ${displayFont}`;
      foil.fillText("S I X   C H A P T E R S   O N   K N O W I N G", w / 2, 1110);

      foil.lineWidth = 1.5;
      foil.beginPath();
      foil.moveTo(w / 2 - 70, 1215);
      foil.lineTo(w / 2 + 70, 1215);
      foil.stroke();

      foil.font = `600 32px ${displayFont}`;
      foil.fillText("R I S H I   B A G A L E", w / 2, 1272);

      foil.font = `500 18px ${bodyFont}`;
      foil.fillText("V 1 . 0", w / 2, 1328);
    },
  });

  const spine = buildClothSurfaceBundle({
    width: 384,
    height: 1470,
    seed: BOOK_CONTRACT.seed + 17,
    paintArtwork: (foil, blind, w, h) => {
      foil.strokeStyle = "#ffffff";
      foil.fillStyle = "#ffffff";
      blind.strokeStyle = "#ffffff";

      // Brass band lines flanking the 5 raised spine hubs
      const bandYs = [175, 420, 690, 960, 1210];
      for (const y of bandYs) {
        foil.lineWidth = 3;
        foil.beginPath();
        foil.moveTo(28, y - 16);
        foil.lineTo(w - 28, y - 16);
        foil.moveTo(28, y + 16);
        foil.lineTo(w - 28, y + 16);
        foil.stroke();
      }

      // Rotated spine title
      foil.save();
      foil.translate(w / 2, 690);
      foil.rotate(-Math.PI / 2);
      foil.textAlign = "center";
      foil.textBaseline = "middle";
      foil.font = `600 44px ${displayFont}`;
      foil.fillText("R I S H I ’ S   M I N D", 0, 0);
      foil.restore();

      // Author at spine foot
      foil.textAlign = "center";
      foil.textBaseline = "middle";
      foil.font = `600 22px ${displayFont}`;
      foil.fillText("BAGALE", w / 2, 1345);

      // Small emblem near top
      drawGeometricAxiomEmblem(foil, w / 2, 298, 28);
    },
  });

  const backCover = buildClothSurfaceBundle({
    width: 1024,
    height: 1470,
    seed: BOOK_CONTRACT.seed + 31,
    paintArtwork: (foil, blind, w, h) => {
      blind.strokeStyle = "#ffffff";
      blind.lineWidth = 4;
      blind.strokeRect(58, 64, w - 116, h - 128);
      blind.lineWidth = 2;
      blind.strokeRect(72, 78, w - 144, h - 156);

      foil.strokeStyle = "#ffffff";
      foil.fillStyle = "#ffffff";
      drawGeometricAxiomEmblem(foil, w / 2, 540, 56);

      foil.textAlign = "center";
      foil.textBaseline = "middle";
      foil.font = `italic 400 26px ${bodyFont}`;
      foil.fillText("A living investigation in six chapters.", w / 2, 665);
      foil.font = `500 20px ${displayFont}`;
      foil.fillText("F O U N D A T I O N S  ·  C O G N I T I O N  ·  S O C I E T Y", w / 2, 735);
      foil.fillText("C U R I O S I T Y  ·  P E R C E P T I O N  ·  O B S E R V E R", w / 2, 775);
      foil.font = `500 18px ${displayFont}`;
      foil.fillText("R I S H I   B A G A L E", w / 2, 1290);
    },
  });

  // Layered paper-edge texture for the trimmed page block
  const pageEdge = (() => {
    const w = 512;
    const h = 512;
    const rng = createRng(BOOK_CONTRACT.seed + 99);
    const { canvas, ctx } = makeCanvas(w, h);
    const img = ctx.createImageData(w, h);
    const heightField = new Float32Array(w * h);
    const zeroFoil = new Float32Array(w * h);
    const basePaper = new THREE.Color(BOOK_CONTRACT.palette.paperEdgeHex);

    for (let x = 0; x < w; x++) {
      // Sheets run along thickness axis (U)
      const sheetPulse = Math.sin(x * 1.45) * 0.5 + 0.5;
      const sheetTint = 0.92 + sheetPulse * 0.08 + (rng() - 0.5) * 0.05;
      for (let y = 0; y < h; y++) {
        const idx = y * w + x;
        const p4 = idx * 4;
        const fiber = (rng() - 0.5) * 0.04;
        heightField[idx] = sheetPulse * 0.65 + fiber;
        img.data[p4] = Math.max(0, Math.min(255, Math.round(basePaper.r * 255 * (sheetTint + fiber))));
        img.data[p4 + 1] = Math.max(0, Math.min(255, Math.round(basePaper.g * 255 * (sheetTint + fiber))));
        img.data[p4 + 2] = Math.max(0, Math.min(255, Math.round(basePaper.b * 255 * (sheetTint + fiber))));
        img.data[p4 + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 8;

    const { normalMap, roughnessMap } = deriveMapsFromScalarFields(w, h, heightField, zeroFoil, 0.9, 0.9, 1.8);
    normalMap.wrapS = THREE.RepeatWrapping;
    normalMap.wrapT = THREE.RepeatWrapping;
    roughnessMap.wrapS = THREE.RepeatWrapping;
    roughnessMap.wrapT = THREE.RepeatWrapping;

    return { map, normalMap, roughnessMap };
  })();

  // Endpaper inside front cover (deep warm cream with muted indigo geometric border & ex-libris)
  const endpaper = (() => {
    const w = 1024;
    const h = 1470;
    const rng = createRng(BOOK_CONTRACT.seed + 55);
    const { canvas, ctx } = makeCanvas(w, h);

    ctx.fillStyle = "#EFE8DA";
    ctx.fillRect(0, 0, w, h);

    // Subtle paper grain
    ctx.fillStyle = "rgba(30, 25, 22, 0.025)";
    for (let i = 0; i < 6000; i++) {
      ctx.fillRect(rng() * w, rng() * h, 2, 2);
    }

    // Subtle geometric lattice
    ctx.strokeStyle = "rgba(27, 38, 56, 0.12)";
    ctx.lineWidth = 1.5;
    const step = 96;
    for (let y = 0; y <= h; y += step) {
      for (let x = 0; x <= w; x += step) {
        ctx.beginPath();
        ctx.arc(x, y, 22, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Bookplate card in upper center
    ctx.fillStyle = "#FBF8F1";
    ctx.strokeStyle = "#8B672B";
    ctx.lineWidth = 2;
    ctx.fillRect(280, 470, 464, 510);
    ctx.strokeRect(280, 470, 464, 510);
    ctx.strokeRect(294, 484, 436, 482);

    ctx.fillStyle = "#1D1916";
    ctx.strokeStyle = "#1D1916";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `600 20px ${displayFont}`;
    ctx.fillText("E X   L I B R I S", w / 2, 548);
    drawGeometricAxiomEmblem(ctx, w / 2, 650, 48);
    ctx.font = `600 44px ${displayFont}`;
    ctx.fillText("Rishi’s mind", w / 2, 765);
    ctx.font = `italic 400 24px ${bodyFont}`;
    ctx.fillStyle = "#6B6258";
    ctx.fillText("Living Edition · v1.0", w / 2, 825);
    ctx.font = `500 18px ${displayFont}`;
    ctx.fillText("R I S H I   B A G A L E", w / 2, 912);

    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    return map;
  })();

  // Printed title leaf (exposed inside the book when opened)
  const titlePage = (() => {
    const w = 1024;
    const h = 1470;
    const rng = createRng(BOOK_CONTRACT.seed + 77);
    const { canvas, ctx } = makeCanvas(w, h);

    ctx.fillStyle = "#FAF6EC";
    ctx.fillRect(0, 0, w, h);

    // Subtle paper cotton grain
    ctx.fillStyle = "rgba(30, 25, 22, 0.022)";
    for (let i = 0; i < 6000; i++) {
      ctx.fillRect(rng() * w, rng() * h, 2, 2);
    }

    // Gutter shadow along left binding edge
    const gutter = ctx.createLinearGradient(0, 0, 120, 0);
    gutter.addColorStop(0, "rgba(25, 20, 16, 0.2)");
    gutter.addColorStop(1, "rgba(25, 20, 16, 0)");
    ctx.fillStyle = gutter;
    ctx.fillRect(0, 0, 120, h);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.fillStyle = "#74242C";
    ctx.font = `600 22px ${displayFont}`;
    ctx.fillText("L I V I N G   M O N O G R A P H", w / 2 + 12, 240);

    ctx.fillStyle = "#1D1916";
    ctx.font = `600 110px ${displayFont}`;
    ctx.fillText("Rishi’s", w / 2 + 12, 370);
    ctx.font = `italic 500 104px ${displayFont}`;
    ctx.fillText("mind", w / 2 + 12, 470);

    ctx.strokeStyle = "#8B672B";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 140, 550);
    ctx.lineTo(w / 2 + 164, 550);
    ctx.stroke();

    ctx.fillStyle = "#50473E";
    ctx.font = `italic 400 28px ${bodyFont}`;
    ctx.fillText("An inquiry into foundations, cognition,", w / 2 + 12, 625);
    ctx.fillText("invisible structures, and the observer.", w / 2 + 12, 668);

    // Printed chapter index
    ctx.textAlign = "left";
    ctx.font = `500 22px ${bodyFont}`;
    const chapters = [
      "Preface — Living Investigation",
      "I.   The Foundations",
      "II.  Human Cognition",
      "III. Society’s Invisible Structures",
      "IV.  Curiosity & Civilization",
      "V.   Reality & Perception",
      "VI.  The Observer Becomes the Observed",
    ];
    let cy = 805;
    for (const line of chapters) {
      ctx.fillStyle = "#1D1916";
      ctx.fillText(line, 235, cy);
      cy += 48;
    }

    ctx.textAlign = "center";
    ctx.fillStyle = "#74242C";
    ctx.font = `600 22px ${displayFont}`;
    ctx.fillText("C L I C K   T O   B E G I N   R E A D I N G  →", w / 2 + 12, 1265);

    ctx.fillStyle = "#6B6258";
    ctx.font = `500 20px ${displayFont}`;
    ctx.fillText("R I S H I   B A G A L E  ·  V 1 . 0", w / 2 + 12, 1345);

    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    return map;
  })();

  // Opening Preface page visible beneath the lifted title leaf
  const prefacePage = (() => {
    const w = 1024;
    const h = 1470;
    const rng = createRng(BOOK_CONTRACT.seed + 83);
    const { canvas, ctx } = makeCanvas(w, h);

    ctx.fillStyle = "#FAF6EC";
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "rgba(30, 25, 22, 0.022)";
    for (let i = 0; i < 5000; i++) {
      ctx.fillRect(rng() * w, rng() * h, 2, 2);
    }

    const gutter = ctx.createLinearGradient(0, 0, 120, 0);
    gutter.addColorStop(0, "rgba(25, 20, 16, 0.2)");
    gutter.addColorStop(1, "rgba(25, 20, 16, 0)");
    ctx.fillStyle = gutter;
    ctx.fillRect(0, 0, 120, h);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#74242C";
    ctx.font = `600 20px ${displayFont}`;
    ctx.fillText("P R E L U D E", w / 2 + 12, 220);

    ctx.fillStyle = "#1D1916";
    ctx.font = `600 56px ${displayFont}`;
    ctx.fillText("Living Investigation", w / 2 + 12, 290);

    ctx.strokeStyle = "#8B672B";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 100, 345);
    ctx.lineTo(w / 2 + 124, 345);
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#2E2722";
    ctx.font = `400 26px ${bodyFont}`;
    const lines = [
      "Why this book exists as a versioned",
      "investigation rather than a closed doctrine.",
      "",
      "Every nontrivial claim separates:",
      "  • [Fact / Literature] — empirical record",
      "  • [Formal Analogy] — math & systems models",
      "  • [Author Hypothesis] — open conjectures",
    ];
    let ly = 445;
    for (const line of lines) {
      ctx.fillText(line, 185, ly);
      ly += 54;
    }

    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    return map;
  })();

  // Matte desk surface texture
  const desk = (() => {
    const w = 512;
    const h = 512;
    const rng = createRng(BOOK_CONTRACT.seed + 111);
    const { canvas, ctx } = makeCanvas(w, h);
    ctx.fillStyle = BOOK_CONTRACT.palette.deskHex;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = "rgba(255, 240, 220, 0.025)";
    for (let y = 0; y < h; y += 2) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(w * 0.33, y + (rng() - 0.5) * 4, w * 0.66, y + (rng() - 0.5) * 4, w, y);
      ctx.stroke();
    }

    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(6, 6);
    return map;
  })();

  return { frontCover, spine, backCover, pageEdge, endpaper, titlePage, prefacePage, desk };
}
