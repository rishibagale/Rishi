import * as THREE from "three";
import { BOOK_CONTRACT } from "./book-contract.js";

function createRoundedBoardShape(width, height, radius, bevel) {
  const w = width - bevel * 2;
  const h = height - bevel * 2;
  const halfH = h / 2;
  const r = Math.min(radius, w * 0.25, halfH * 0.25);
  const hingeR = Math.min(0.008, r * 0.4);

  const shape = new THREE.Shape();
  shape.moveTo(bevel + hingeR, -halfH);
  shape.lineTo(bevel + w - r, -halfH);
  shape.quadraticCurveTo(bevel + w, -halfH, bevel + w, -halfH + r);
  shape.lineTo(bevel + w, halfH - r);
  shape.quadraticCurveTo(bevel + w, halfH, bevel + w - r, halfH);
  shape.lineTo(bevel + hingeR, halfH);
  shape.quadraticCurveTo(bevel, halfH, bevel, halfH - hingeR);
  shape.lineTo(bevel, -halfH + hingeR);
  shape.quadraticCurveTo(bevel, -halfH, bevel + hingeR, -halfH);
  return shape;
}

function normalizeBoardUVs(geometry, width, height, mirrorX) {
  const pos = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    let u = THREE.MathUtils.clamp(x / width, 0, 1);
    if (mirrorX) u = 1 - u;
    const v = THREE.MathUtils.clamp(1 - (z + height / 2) / height, 0, 1);
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
}

function createBoardMesh(dims, material, mirrorX) {
  const { coverWidth, coverHeight, boardThickness, boardBevel, boardCornerRadius } = dims;
  const shape = createRoundedBoardShape(coverWidth, coverHeight, boardCornerRadius, boardBevel);
  const coreDepth = Math.max(0.004, boardThickness - boardBevel * 2);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: coreDepth,
    bevelEnabled: true,
    bevelThickness: boardBevel,
    bevelSize: boardBevel,
    bevelSegments: 3,
    curveSegments: 8,
  });

  // Rotate shape XY -> XZ with extrude direction along +Y, sitting in Y = [0, boardThickness]
  geom.rotateX(-Math.PI / 2);
  geom.translate(0, boardBevel, 0);
  normalizeBoardUVs(geom, coverWidth, coverHeight, mirrorX);

  const mesh = new THREE.Mesh(geom, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createSpineAssembly(dims, spineMat, hubMat, headbandMat) {
  const { coverWidth, coverHeight, boardThickness, pageThickness, spineArcDepth } = dims;
  const totalT = boardThickness * 2 + pageThickness;
  const halfH = coverHeight / 2;
  const shellThickness = boardThickness * 0.72;
  const segments = 20;

  // Build C-arch spine cross-section in XY from back board (y=0) to front board (y=totalT)
  const outerPts = [];
  const innerPts = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const theta = t * Math.PI;
    const sinA = Math.sin(theta);
    const ox = -sinA * spineArcDepth;
    const oy = t * totalT;
    outerPts.push(new THREE.Vector2(ox, oy));

    const ix = -sinA * Math.max(0.02, spineArcDepth - shellThickness);
    const iy = THREE.MathUtils.clamp(t * (totalT - shellThickness * 0.35) + shellThickness * 0.175, 0.004, totalT - 0.004);
    innerPts.push(new THREE.Vector2(ix, iy));
  }

  const spineShape = new THREE.Shape();
  spineShape.moveTo(outerPts[0].x, outerPts[0].y);
  for (let i = 1; i < outerPts.length; i++) {
    spineShape.lineTo(outerPts[i].x, outerPts[i].y);
  }
  for (let i = innerPts.length - 1; i >= 0; i--) {
    spineShape.lineTo(innerPts[i].x, innerPts[i].y);
  }
  spineShape.closePath();

  const bevel = 0.004;
  const spineGeom = new THREE.ExtrudeGeometry(spineShape, {
    depth: coverHeight - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 12,
  });

  // Center along Z from -H/2 to +H/2, anchored at x = -coverWidth/2
  spineGeom.translate(-coverWidth / 2, 0, -(coverHeight - bevel * 2) / 2);
  spineGeom.computeVertexNormals();

  const pos = spineGeom.attributes.position;
  const uv = spineGeom.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const u = THREE.MathUtils.clamp(y / totalT, 0, 1);
    const v = THREE.MathUtils.clamp(1 - (z + halfH) / coverHeight, 0, 1);
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;

  const spineGroup = new THREE.Group();
  spineGroup.name = "SpineAssembly";

  const spineMesh = new THREE.Mesh(spineGeom, spineMat);
  spineMesh.name = "SpineShell";
  spineMesh.castShadow = true;
  spineMesh.receiveShadow = true;
  spineGroup.add(spineMesh);

  // 5 raised leather/cloth hub bands matching the spine texture band positions
  const bandFractions = [175 / 1470, 420 / 1470, 690 / 1470, 960 / 1470, 1210 / 1470];
  const bandPts = [];
  for (let i = 0; i <= 14; i++) {
    const t = 0.08 + (i / 14) * 0.84;
    const x = -coverWidth / 2 - Math.sin(t * Math.PI) * (spineArcDepth + 0.004);
    const y = t * totalT;
    bandPts.push(new THREE.Vector3(x, y, 0));
  }
  const bandCurve = new THREE.CatmullRomCurve3(bandPts);
  const bandGeom = new THREE.TubeGeometry(bandCurve, 16, 0.0085, 8, false);

  for (let b = 0; b < bandFractions.length; b++) {
    const zPos = (bandFractions[b] - 0.5) * coverHeight;
    const band = new THREE.Mesh(bandGeom, hubMat);
    band.position.z = zPos;
    band.name = `SpineHubBand_${b + 1}`;
    band.castShadow = true;
    spineGroup.add(band);
  }

  // Woven headband and tailband tucked between spine hollow and page block
  const hbCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-coverWidth / 2 + 0.006, boardThickness + 0.012, 0),
    new THREE.Vector3(-coverWidth / 2 - 0.024, boardThickness + pageThickness * 0.5, 0),
    new THREE.Vector3(-coverWidth / 2 + 0.006, boardThickness + pageThickness - 0.012, 0),
  ]);
  const hbGeom = new THREE.TubeGeometry(hbCurve, 10, 0.011, 8, false);
  const zOffset = coverHeight / 2 - dims.overhang - 0.008;

  const headBand = new THREE.Mesh(hbGeom, headbandMat);
  headBand.position.z = -zOffset;
  headBand.name = "Headband";

  const tailBand = new THREE.Mesh(hbGeom, headbandMat);
  tailBand.position.z = zOffset;
  tailBand.name = "Tailband";

  spineGroup.add(headBand, tailBand);
  return spineGroup;
}

function createPageBlock(dims, pageEdgeMat, prefacePageMat, innerPaperMat) {
  const { coverWidth, coverHeight, boardThickness, pageThickness, overhang } = dims;
  const pageW = coverWidth - overhang - 0.018;
  const pageH = coverHeight - overhang * 2;
  const geom = new THREE.BoxGeometry(pageW, pageThickness, pageH, 1, 1, 1);

  // Rotate side UVs so paper-sheet striations always run parallel to the book boards
  const normalAttr = geom.attributes.normal;
  const uvAttr = geom.attributes.uv;
  for (let i = 0; i < normalAttr.count; i++) {
    const nx = Math.abs(normalAttr.getX(i));
    const nz = Math.abs(normalAttr.getZ(i));
    if (nx > 0.5 || nz > 0.5) {
      const u = uvAttr.getX(i);
      const v = uvAttr.getY(i);
      uvAttr.setXY(i, v, u);
    }
  }
  uvAttr.needsUpdate = true;

  // BoxGeometry material groups: +X, -X, +Y, -Y, +Z, -Z
  const materials = [
    pageEdgeMat,
    innerPaperMat,
    prefacePageMat,
    innerPaperMat,
    pageEdgeMat,
    pageEdgeMat,
  ];

  const mesh = new THREE.Mesh(geom, materials);
  mesh.name = "PageBlock";
  mesh.position.set(
    -coverWidth / 2 + 0.018 + pageW / 2,
    boardThickness + pageThickness / 2,
    0,
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createTurningLeaf(dims, titlePageMat) {
  const { coverWidth, coverHeight, boardThickness, pageThickness, overhang } = dims;
  const pageW = coverWidth - overhang - 0.022;
  const pageH = coverHeight - overhang * 2;

  const geom = new THREE.PlaneGeometry(pageW, pageH, 24, 16);
  geom.rotateX(-Math.PI / 2);
  // Anchor leaf left edge at x = 0 (spine gutter)
  geom.translate(pageW / 2, 0, 0);

  const restPositions = new Float32Array(geom.attributes.position.array);
  const mesh = new THREE.Mesh(geom, titlePageMat);
  mesh.name = "TurningHalfTitleLeaf";
  mesh.position.set(
    -coverWidth / 2 + 0.022,
    boardThickness + pageThickness + 0.004,
    0,
  );
  mesh.visible = false;
  mesh.castShadow = false;
  mesh.receiveShadow = true;

  const updateLeafCurl = (curlProgress) => {
    const clampedCurl = Math.max(0, curlProgress);
    if (clampedCurl <= 0.01) {
      mesh.visible = false;
      return;
    }
    mesh.visible = true;
    const pos = geom.attributes.position;
    const liftAngle = clampedCurl * Math.PI * 0.86;
    const archAmp = Math.sin(clampedCurl * Math.PI) * 0.16;

    for (let i = 0; i < pos.count; i++) {
      const rx = Math.max(0, restPositions[i * 3]);
      const rz = restPositions[i * 3 + 2];
      const normX = THREE.MathUtils.clamp(rx / pageW, 0, 1);

      // Progressive bend along page width + subtle diagonal page-corner lift
      const cornerBias = 1 + (rz / (pageH * 0.5)) * 0.12;
      const localAngle = Math.min(Math.PI * 0.96, liftAngle * Math.pow(normX, 0.72) * cornerBias);
      const nx = Math.cos(localAngle) * rx;
      const ny = Math.sin(localAngle) * rx + Math.sin(normX * Math.PI) * archAmp;

      pos.setXYZ(i, nx, ny, rz);
    }
    pos.needsUpdate = true;
    geom.computeVertexNormals();
    geom.computeBoundingBox();
    geom.computeBoundingSphere();
  };

  return { mesh, updateLeafCurl };
}

function createSilkRibbon(dims, ribbonMat) {
  const { coverWidth, coverHeight, boardThickness, pageThickness, overhang } = dims;
  const footZ = coverHeight / 2 - overhang;
  const spineX = -coverWidth / 2 + 0.08;

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(spineX + 0.05, boardThickness + pageThickness * 0.42, footZ - 0.14),
    new THREE.Vector3(spineX + 0.11, boardThickness + pageThickness * 0.36, footZ + 0.03),
    new THREE.Vector3(spineX + 0.2, 0.04, footZ + 0.14),
    new THREE.Vector3(spineX + 0.34, 0.008, footZ + 0.29),
    new THREE.Vector3(spineX + 0.54, 0.006, footZ + 0.46),
  ]);

  // Flat ribbon cross-section swept along curve
  const ribbonShape = new THREE.Shape();
  const rw = 0.022;
  const rt = 0.0025;
  ribbonShape.moveTo(-rw, -rt);
  ribbonShape.lineTo(rw, -rt);
  ribbonShape.lineTo(rw, rt);
  ribbonShape.lineTo(-rw, rt);
  ribbonShape.closePath();

  const geom = new THREE.ExtrudeGeometry(ribbonShape, {
    steps: 28,
    bevelEnabled: false,
    extrudePath: curve,
  });

  const mesh = new THREE.Mesh(geom, ribbonMat);
  mesh.name = "SilkBookmarkRibbon";
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Assembles the multi-part articulated hardcover book from BOOK_CONTRACT.
 */
export function buildHardcoverBook(textures) {
  const dims = BOOK_CONTRACT.dimensions;
  const { coverWidth, coverHeight, boardThickness, pageThickness } = dims;

  const frontCoverMat = new THREE.MeshPhysicalMaterial({
    map: textures.frontCover.map,
    normalMap: textures.frontCover.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: textures.frontCover.roughnessMap,
    metalnessMap: textures.frontCover.metalnessMap,
    roughness: 1.0,
    metalness: 1.0,
    clearcoat: 0.06,
    clearcoatRoughness: 0.65,
  });

  const spineMat = new THREE.MeshPhysicalMaterial({
    map: textures.spine.map,
    normalMap: textures.spine.normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: textures.spine.roughnessMap,
    metalnessMap: textures.spine.metalnessMap,
    roughness: 1.0,
    metalness: 1.0,
    clearcoat: 0.06,
    clearcoatRoughness: 0.65,
  });

  const backCoverMat = new THREE.MeshPhysicalMaterial({
    map: textures.backCover.map,
    normalMap: textures.backCover.normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: textures.backCover.roughnessMap,
    metalnessMap: textures.backCover.metalnessMap,
    roughness: 1.0,
    metalness: 1.0,
    clearcoat: 0.06,
    clearcoatRoughness: 0.65,
  });

  const hubBandMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(BOOK_CONTRACT.palette.clothHex),
    roughness: 0.82,
    metalness: 0.05,
  });

  const headbandMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(BOOK_CONTRACT.palette.oxbloodHex),
    roughness: 0.72,
    metalness: 0.05,
  });

  const pageEdgeMat = new THREE.MeshStandardMaterial({
    map: textures.pageEdge.map,
    normalMap: textures.pageEdge.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: textures.pageEdge.roughnessMap,
    roughness: 1.0,
    metalness: 0.0,
  });

  const titlePageMat = new THREE.MeshStandardMaterial({
    map: textures.titlePage,
    roughness: 0.9,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const prefacePageMat = new THREE.MeshStandardMaterial({
    map: textures.prefacePage,
    roughness: 0.9,
    metalness: 0.0,
  });

  const innerPaperMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(BOOK_CONTRACT.palette.paperHex),
    roughness: 0.92,
    metalness: 0.0,
  });

  const endpaperMat = new THREE.MeshStandardMaterial({
    map: textures.endpaper,
    roughness: 0.88,
    metalness: 0.0,
  });

  const ribbonMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(BOOK_CONTRACT.palette.oxbloodHex),
    roughness: 0.42,
    metalness: 0.05,
    sheen: 0.75,
    sheenRoughness: 0.35,
    sheenColor: new THREE.Color(0xb6545e),
  });

  const root = new THREE.Group();
  root.name = "RishisMindBook";

  // Back Board anchored cleanly on Y = 0
  const backBoard = createBoardMesh(dims, backCoverMat, true);
  backBoard.name = "BackBoard";
  backBoard.position.set(-coverWidth / 2, 0, 0);
  root.add(backBoard);

  // Spine + Raised Bands + Woven Headbands
  root.add(createSpineAssembly(dims, spineMat, hubBandMat, headbandMat));

  // Recessed Page Block (top face reveals Opening Preface page beneath turning title leaf)
  const pageBlock = createPageBlock(dims, pageEdgeMat, prefacePageMat, innerPaperMat);
  root.add(pageBlock);

  // Hinged Front Cover Assembly pivoted along the spine hinge crease
  const frontPivot = new THREE.Group();
  frontPivot.name = "FrontCoverPivot";
  frontPivot.position.set(-coverWidth / 2, boardThickness + pageThickness + 0.002, 0);

  const frontBoard = createBoardMesh(dims, frontCoverMat, false);
  frontBoard.name = "FrontBoard";
  frontPivot.add(frontBoard);

  // Inset pasted-down endpaper framed by cloth turn-in border
  const endpaperW = coverWidth - 0.09;
  const endpaperH = coverHeight - 0.09;
  const endpaperGeom = new THREE.PlaneGeometry(endpaperW, endpaperH);
  endpaperGeom.rotateX(Math.PI / 2); // Faces -Y when cover is closed, +Y when swung open
  const endpaperMesh = new THREE.Mesh(endpaperGeom, endpaperMat);
  endpaperMesh.name = "FrontEndpaper";
  // Flip both U and V so Ex Libris reads upright and left-to-right when cover opens
  const epUv = endpaperGeom.attributes.uv;
  for (let i = 0; i < epUv.count; i++) {
    epUv.setXY(i, 1 - epUv.getX(i), 1 - epUv.getY(i));
  }
  epUv.needsUpdate = true;
  endpaperMesh.position.set(coverWidth / 2 + 0.01, -0.001, 0);
  endpaperMesh.receiveShadow = true;
  frontPivot.add(endpaperMesh);

  root.add(frontPivot);

  // Turning Half-Title Leaf
  const { mesh: turningLeaf, updateLeafCurl } = createTurningLeaf(dims, titlePageMat);
  root.add(turningLeaf);

  // Silk Bookmark Ribbon
  root.add(createSilkRibbon(dims, ribbonMat));

  // Desk Surface Plane (receives contact shadows)
  const deskGeom = new THREE.PlaneGeometry(24, 24);
  deskGeom.rotateX(-Math.PI / 2);
  const deskMat = new THREE.MeshStandardMaterial({
    map: textures.desk,
    roughness: 0.88,
    metalness: 0.02,
  });
  const desk = new THREE.Mesh(deskGeom, deskMat);
  desk.name = "DeskSurface";
  desk.position.y = -0.001;
  desk.receiveShadow = true;

  // Clay / Wireframe debug override materials (threejs-skill-router Acceptance Gate)
  const clayMat = new THREE.MeshStandardMaterial({
    color: 0xbcb6ad,
    roughness: 0.78,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  return {
    root,
    desk,
    frontPivot,
    frontBoard,
    pageBlock,
    turningLeaf,
    updateLeafCurl,
    clayMat,
  };
}
