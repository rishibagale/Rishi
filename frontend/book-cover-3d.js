import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { BOOK_CONTRACT, CHAPTER_SUMMARIES } from "./book-contract.js";
import { createBookTextureBundles } from "./book-textures.js";
import { buildHardcoverBook } from "./book-geometry.js";

function isFrontispieceRoute() {
  const path = window.location.pathname;
  const isHome =
    path === "/" ||
    path.endsWith("/index.html") ||
    path.endsWith("/Rishi/") ||
    path.endsWith("/Rishi");
  const params = new URLSearchParams(window.location.search);
  if (params.get("view") === "cover") return true;
  if (params.get("view") === "read" || window.location.hash === "#read") return false;
  return isHome;
}

function getBaseRootPath() {
  if (typeof window.path_to_root === "string") return window.path_to_root;
  return "./";
}

function buildFrontispieceDOM() {
  const rootPath = getBaseRootPath();
  const overlay = document.createElement("section");
  overlay.id = "book-frontispiece";
  overlay.setAttribute("aria-label", "Book cover showcase");

  const chapterItems = [
    { href: `${rootPath}00-preface.html`, label: CHAPTER_SUMMARIES[0] },
    { href: `${rootPath}01-foundations.html`, label: CHAPTER_SUMMARIES[1] },
    { href: `${rootPath}02-cognition.html`, label: CHAPTER_SUMMARIES[2] },
    { href: `${rootPath}03-society.html`, label: CHAPTER_SUMMARIES[3] },
    { href: `${rootPath}04-curiosity.html`, label: CHAPTER_SUMMARIES[4] },
    { href: `${rootPath}05-perception.html`, label: CHAPTER_SUMMARIES[5] },
    { href: `${rootPath}06-observer.html`, label: CHAPTER_SUMMARIES[6] },
  ]
    .map(
      (c) =>
        `<li><a href="${c.href}" class="bf-toc-link">${c.label}</a></li>`,
    )
    .join("");

  overlay.innerHTML = `
    <div class="bf-stage">
      <div class="bf-canvas-wrap" id="bf-canvas-wrap">
        <div class="bf-fallback-plate" id="bf-fallback-plate" aria-hidden="true">
          <div class="bf-plate-inner">
            <span class="bf-plate-kicker">A LIVING INVESTIGATION</span>
            <strong class="bf-plate-title">Rishi’s <em>mind</em></strong>
            <span class="bf-plate-author">RISHI BAGALE · V1.0</span>
          </div>
        </div>
        <div class="bf-canvas-hint">Drag to inspect binding · Click book to open</div>
        <div class="bf-studio-bar" role="toolbar" aria-label="3D book controls">
          <button type="button" class="bf-pill" id="bf-toggle-cover">Open Cover</button>
          <button type="button" class="bf-pill" id="bf-toggle-light">Daylight</button>
          <button type="button" class="bf-pill" id="bf-reset-cam">Reset View</button>
          <button type="button" class="bf-pill bf-debug-only" id="bf-cycle-debug">Shading: PBR</button>
        </div>
      </div>

      <aside class="bf-colophon">
        <p class="bf-eyebrow">Living Monograph · v1.0</p>
        <h1 class="bf-title">Rishi’s <em>mind</em></h1>
        <p class="bf-author">by Rishi bagale</p>
        <p class="bf-blurb">
          A cross-disciplinary inquiry collapsing forty raw questions into six
          tight chapters—testing definitions, human cognition, social incentives,
          and the limits of self-observation.
        </p>

        <div class="bf-actions">
          <button type="button" class="bf-primary-btn" id="bf-enter-book">
            Open the Book <span aria-hidden="true">→</span>
          </button>
          <a class="bf-secondary-link" href="${rootPath}01-foundations.html">
            Jump to Chapter I
          </a>
        </div>

        <nav class="bf-toc" aria-label="Book chapters">
          <h2 class="bf-toc-heading">Contents</h2>
          <ol class="bf-toc-list">${chapterItems}</ol>
        </nav>
      </aside>
    </div>
  `;

  document.body.appendChild(overlay);
  return overlay;
}

function createStageController(overlay) {
  const wrap = overlay.querySelector("#bf-canvas-wrap");
  const fallbackPlate = overlay.querySelector("#bf-fallback-plate");
  const toggleCoverBtn = overlay.querySelector("#bf-toggle-cover");
  const toggleLightBtn = overlay.querySelector("#bf-toggle-light");
  const resetCamBtn = overlay.querySelector("#bf-reset-cam");
  const cycleDebugBtn = overlay.querySelector("#bf-cycle-debug");
  const enterBookBtn = overlay.querySelector("#bf-enter-book");

  const params = new URLSearchParams(window.location.search);
  const debugEnabled = params.get("debug") === "1";
  if (debugEnabled) {
    cycleDebugBtn.style.display = "inline-flex";
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
  } catch {
    fallbackPlate.classList.add("is-visible");
    return {
      pause: () => {},
      resume: () => {},
      dispose: () => {},
    };
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  wrap.insertBefore(renderer.domElement, wrap.firstChild);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmrem.fromScene(roomEnv, 0.04);
  scene.environment = envTarget.texture;
  roomEnv.dispose();
  pmrem.dispose();

  const camCfg = BOOK_CONTRACT.camera;
  const camera = new THREE.PerspectiveCamera(camCfg.fovDeg, 1, camCfg.near, camCfg.far);
  camera.position.set(...camCfg.closedPosition);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.minDistance = 2.0;
  controls.maxDistance = 5.4;
  controls.minPolarAngle = 0.22;
  controls.maxPolarAngle = Math.PI * 0.47;
  controls.target.set(...camCfg.closedTarget);
  controls.update();

  // Single authoritative key light + cool fill + rim highlight
  const keyLight = new THREE.DirectionalLight(0xffffff, 2.8);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 14;
  keyLight.shadow.camera.left = -2.6;
  keyLight.shadow.camera.right = 2.6;
  keyLight.shadow.camera.top = 2.6;
  keyLight.shadow.camera.bottom = -2.6;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.025;
  scene.add(keyLight);

  const hemiLight = new THREE.HemisphereLight(0x9bb3d6, 0x261d15, 0.45);
  scene.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(0xc2d4ed, 0.65);
  rimLight.position.set(-3.2, 2.1, -2.6);
  scene.add(rimLight);

  let currentPreset = "lamp";
  function applyLightingPreset(name) {
    currentPreset = name;
    const p = BOOK_CONTRACT.lightingPresets[name];
    scene.background = new THREE.Color(p.background);
    scene.environmentIntensity = p.envIntensity;
    keyLight.color.setHex(p.keyColor);
    keyLight.intensity = p.keyIntensity;
    keyLight.position.set(...p.keyPosition);
    hemiLight.color.setHex(p.skyColor);
    hemiLight.groundColor.setHex(p.groundColor);
    hemiLight.intensity = p.hemiIntensity;
    rimLight.color.setHex(p.rimColor);
    rimLight.intensity = p.rimIntensity;
    toggleLightBtn.textContent = name === "lamp" ? "Daylight" : "Desk Lamp";
  }
  applyLightingPreset("lamp");

  const textures = createBookTextureBundles();
  const book = buildHardcoverBook(textures);
  scene.add(book.desk);
  scene.add(book.root);

  // Store original material map for debug shading toggle
  const originalMaterials = new Map();
  book.root.traverse((obj) => {
    if (obj.isMesh) {
      originalMaterials.set(obj, obj.material);
    }
  });

  const debugModes = ["pbr", "clay", "wireframe"];
  let debugIndex = 0;
  function cycleDebugMode() {
    debugIndex = (debugIndex + 1) % debugModes.length;
    const mode = debugModes[debugIndex];
    book.root.traverse((obj) => {
      if (!obj.isMesh) return;
      const orig = originalMaterials.get(obj);
      if (mode === "pbr") {
        obj.material = orig;
        if (Array.isArray(orig)) orig.forEach((m) => (m.wireframe = false));
        else orig.wireframe = false;
      } else if (mode === "clay") {
        book.clayMat.wireframe = false;
        obj.material = book.clayMat;
      } else {
        book.clayMat.wireframe = true;
        obj.material = book.clayMat;
      }
    });
    cycleDebugBtn.textContent = `Shading: ${mode.toUpperCase()}`;
  }

  let isCoverOpen = false;
  let coverProgress = 0;
  let coverTarget = 0;
  let hoverProgress = 0;
  let isHoveringBook = false;
  let camBlendActive = false;
  let camTargetPos = new THREE.Vector3(...camCfg.closedPosition);
  let camTargetLook = new THREE.Vector3(...camCfg.closedTarget);

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2(-99, -99);
  let pointerDownPos = { x: 0, y: 0 };

  function setCoverOpen(open, glideCamera = true) {
    isCoverOpen = open;
    coverTarget = open ? 1 : 0;
    toggleCoverBtn.textContent = open ? "Close Cover" : "Open Cover";
    if (glideCamera) {
      camBlendActive = true;
      camTargetPos.set(...(open ? camCfg.openPosition : camCfg.closedPosition));
      camTargetLook.set(...(open ? camCfg.openTarget : camCfg.closedTarget));
    }
  }

  function enterReadingMode() {
    const startRead = () => {
      document.documentElement.classList.remove("bf-cover-active");
      overlay.classList.add("is-hidden");
      pause();
      if (window.location.hash !== "#read") {
        history.replaceState(null, "", "#read");
      }
      window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
    };

    if (reducedMotion || isCoverOpen) {
      setCoverOpen(true, true);
      startRead();
      return;
    }

    setCoverOpen(true, true);
    window.setTimeout(startRead, 950);
  }

  function updateSize() {
    const rect = wrap.getBoundingClientRect();
    const w = Math.max(240, Math.floor(rect.width));
    const h = Math.max(240, Math.floor(rect.height));
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }

  const resizeObserver = new ResizeObserver(updateSize);
  resizeObserver.observe(wrap);
  updateSize();

  function updatePointer(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
  }

  const onPointerMove = (event) => {
    updatePointer(event);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects([book.frontBoard, book.pageBlock, book.turningLeaf], false);
    isHoveringBook = hits.length > 0;
    renderer.domElement.style.cursor = isHoveringBook ? "pointer" : "grab";
  };

  const onPointerDown = (event) => {
    pointerDownPos = { x: event.clientX, y: event.clientY };
    camBlendActive = false; // User orbit always takes ownership cleanly
  };

  const onPointerUp = (event) => {
    const dx = event.clientX - pointerDownPos.x;
    const dy = event.clientY - pointerDownPos.y;
    if (Math.hypot(dx, dy) > 6) return;

    updatePointer(event);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects([book.frontBoard, book.pageBlock, book.turningLeaf], false);
    if (hits.length > 0) {
      if (!isCoverOpen) {
        setCoverOpen(true, true);
      } else if (hits[0].object === book.pageBlock || hits[0].object === book.turningLeaf) {
        enterReadingMode();
      } else {
        setCoverOpen(false, true);
      }
    }
  };

  renderer.domElement.addEventListener("pointermove", onPointerMove);
  renderer.domElement.addEventListener("pointerdown", onPointerDown);
  renderer.domElement.addEventListener("pointerup", onPointerUp);

  toggleCoverBtn.addEventListener("click", () => setCoverOpen(!isCoverOpen, true));
  toggleLightBtn.addEventListener("click", () =>
    applyLightingPreset(currentPreset === "lamp" ? "daylight" : "lamp"),
  );
  resetCamBtn.addEventListener("click", () => {
    setCoverOpen(false, true);
  });
  cycleDebugBtn.addEventListener("click", cycleDebugMode);
  enterBookBtn.addEventListener("click", enterReadingMode);

  const timer = new THREE.Timer();
  timer.connect(document);

  let active = false;
  function animate(now) {
    if (!active) return;
    timer.update(now);
    const dt = Math.min(timer.getDelta(), 0.05);

    const speed = reducedMotion ? 1 : 4.2;
    coverProgress = THREE.MathUtils.damp(coverProgress, coverTarget, speed, dt);
    hoverProgress = THREE.MathUtils.damp(hoverProgress, isHoveringBook && !isCoverOpen ? 1 : 0, 8, dt);

    // Hinge swings open from 0 to ~158 deg (+2.76 rad around +Z)
    const peekAngle = hoverProgress * 0.09;
    const openAngle = coverProgress * 2.76;
    book.frontPivot.rotation.z = openAngle + peekAngle;

    // Half-title leaf lifts subtly once cover opens past initial clearance
    const leafStage = THREE.MathUtils.clamp((coverProgress - 0.28) / 0.72, 0, 1);
    const subtleBreath = reducedMotion ? 0 : Math.sin(performance.now() * 0.0014) * 0.03 * leafStage;
    book.updateLeafCurl(leafStage * 0.16 + subtleBreath);

    // Subtle idle float/tilt only when resting closed and not hovered
    if (!reducedMotion) {
      const t = performance.now() * 0.00055;
      book.root.rotation.y = Math.sin(t) * 0.025 * (1 - coverProgress);
    }

    if (camBlendActive) {
      camera.position.lerp(camTargetPos, 1 - Math.exp(-4.5 * dt));
      controls.target.lerp(camTargetLook, 1 - Math.exp(-4.5 * dt));
      if (camera.position.distanceTo(camTargetPos) < 0.015) {
        camBlendActive = false;
      }
    }

    controls.update(dt);
    renderer.render(scene, camera);
  }

  function resume() {
    if (active) return;
    active = true;
    renderer.setAnimationLoop(animate);
  }

  function pause() {
    active = false;
    renderer.setAnimationLoop(null);
  }

  resume();

  // Re-bake cover textures once Google Fonts finish loading so serif typography is crisp
  if (document.fonts && document.fonts.ready) {
    Promise.race([
      document.fonts.ready,
      new Promise((res) => window.setTimeout(res, 1500)),
    ]).then(() => {
      const fresh = createBookTextureBundles();
      const swap = (mat, oldBundle, newBundle) => {
        mat.map = newBundle.map;
        mat.normalMap = newBundle.normalMap;
        mat.roughnessMap = newBundle.roughnessMap;
        mat.metalnessMap = newBundle.metalnessMap;
        mat.needsUpdate = true;
        oldBundle.map.dispose();
        oldBundle.normalMap.dispose();
        oldBundle.roughnessMap.dispose();
        oldBundle.metalnessMap.dispose();
      };
      const frontMat = originalMaterials.get(book.frontBoard);
      if (frontMat) swap(frontMat, textures.frontCover, fresh.frontCover);
      const backMesh = book.root.getObjectByName("BackBoard");
      const backMat = backMesh ? originalMaterials.get(backMesh) : null;
      if (backMat) swap(backMat, textures.backCover, fresh.backCover);
      const spineMesh = book.root.getObjectByName("SpineShell");
      const spineMat = spineMesh ? originalMaterials.get(spineMesh) : null;
      if (spineMat) swap(spineMat, textures.spine, fresh.spine);

      const topPageMat = Array.isArray(book.pageBlock.material)
        ? book.pageBlock.material[2]
        : null;
      if (topPageMat) {
        topPageMat.map = fresh.prefacePage;
        topPageMat.needsUpdate = true;
      }
      if (book.turningLeaf && book.turningLeaf.material) {
        book.turningLeaf.material.map = fresh.titlePage;
        book.turningLeaf.material.needsUpdate = true;
      }
      const endpaperMesh = book.root.getObjectByName("FrontEndpaper");
      const endpaperMat = endpaperMesh ? originalMaterials.get(endpaperMesh) : null;
      if (endpaperMat) {
        endpaperMat.map = fresh.endpaper;
        endpaperMat.needsUpdate = true;
      }
      textures.titlePage.dispose();
      textures.prefacePage.dispose();
      textures.endpaper.dispose();
      fresh.pageEdge.map.dispose();
      fresh.pageEdge.normalMap.dispose();
      fresh.pageEdge.roughnessMap.dispose();
      fresh.desk.dispose();
      textures.frontCover = fresh.frontCover;
      textures.backCover = fresh.backCover;
      textures.spine = fresh.spine;
      textures.titlePage = fresh.titlePage;
      textures.prefacePage = fresh.prefacePage;
      textures.endpaper = fresh.endpaper;
    });
  }

  window.__BOOK_STAGE__ = {
    seed: BOOK_CONTRACT.seed,
    setCoverOpen,
    applyLightingPreset,
    cycleDebugMode,
    getState: () => ({
      isCoverOpen,
      coverProgress,
      currentPreset,
      debugMode: debugModes[debugIndex],
    }),
  };

  return {
    pause,
    resume,
    dispose: () => {
      pause();
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      controls.dispose();
      timer.dispose();
      envTarget.dispose();
      renderer.dispose();
    },
  };
}

function initFrontispiece() {
  let controller = null;
  let overlay = null;

  const showCover = () => {
    if (!overlay) {
      overlay = buildFrontispieceDOM();
      controller = createStageController(overlay);
    }
    document.documentElement.classList.add("bf-cover-active");
    overlay.classList.remove("is-hidden");
    controller.resume();
  };

  window.addEventListener("book:show-cover", () => {
    const rootPath = getBaseRootPath();
    const path = window.location.pathname;
    const isHome =
      path === "/" ||
      path.endsWith("/index.html") ||
      path.endsWith("/Rishi/") ||
      path.endsWith("/Rishi");
    if (!isHome) {
      window.location.href = `${rootPath}index.html?view=cover`;
      return;
    }
    history.replaceState(null, "", window.location.pathname);
    showCover();
  });

  if (isFrontispieceRoute()) {
    showCover();
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initFrontispiece);
} else {
  initFrontispiece();
}
