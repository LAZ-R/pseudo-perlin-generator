import { APP_NAME, APP_VERSION } from "../../../app-properties.js";
import { updateMenuDom } from "../../services/menu.service.js";
import { isLaptopOrUp, isPhone, isTablet } from "../../utils/breakpoints.js";

// VARIABLES //////////////////////////////////////////////////////////////////////////////////////
const HEADER_ICON_CONTAINER = document.getElementById('headerIconContainer');
const HEADER_TITLE = document.getElementById('headerTitle');
const MAIN = document.getElementById('main');
const FOOTER = document.getElementById('footer');

// Canvas
let CANVAS_WIDTH = 512; // temp, recalculé en fonction de la taille concrète du canevas
let CANVAS_HEIGHT = 512; // temp, recalculé en fonction de la taille concrète du canevas
let GRID_SIZE = 128;
let CELL_SIZE = CANVAS_WIDTH / GRID_SIZE;
let canvas;
let ctx;

let startTime = 0;
let animationFrameId = null;

let SCALE = .06;
let TIME_SCALE = 0.0006;

let COLOR_THEME = 'water'; // OR: 'lava'
let INTERPOLATION_MODE = 'fade'; // OR: 'smoothstep'
let interpolationFn = smoothstep;
let NOISE_MODE = 'octaves'; // OR: 'basic'

let localOffsetMap = [];
let scaledX = [];
let scaledY = [];
let lastRenderTime = 0;
const FRAME_INTERVAL = 1000 / 30; // 30fps

// FUNCTIONS //////////////////////////////////////////////////////////////////////////////////////

export function render() {
  // Set HEADER layout
  if (isPhone || isTablet) {
    HEADER_TITLE.innerHTML = `${APP_NAME} - ${APP_VERSION}`;
  }
  if (isLaptopOrUp) {
    HEADER_TITLE.innerHTML = APP_NAME;
  }

  // Set MAIN layout
  MAIN.innerHTML = `
  <canvas id="myCanvas"></canvas>

  <div class="page-container">
    <strong>Sliders</strong>
    <div id="slidersArea" class="sliders-area lzr-margin-bottom"></div>

    <strong>Color theme</strong>
    <div id="buttonsArea" class="buttons-area">
      <button class="lzr-button" onclick="onColorThemeClick('water')">Water</button>
      <button class="lzr-button" onclick="onColorThemeClick('lava')">Lava</button>
    </div>
  </div>
  `;

  updateMenuDom('homepage');

  if (animationFrameId !== null) {
    cancelAnimationFrame(animationFrameId);
  }
  
  setupCanvas();
  animationFrameId = requestAnimationFrame(loop);
  setSliderSDom();
}

function onColorThemeClick(newColorTheme) {
  if (newColorTheme != COLOR_THEME) {
    COLOR_THEME = newColorTheme;
  }
}
window.onColorThemeClick = onColorThemeClick;

function setSliderSDom() {
  let str = `
    <div class="slider-block">
      <span><label>Grid size</label> - <label id="gridSizeLabel">${GRID_SIZE}</label></span>
      <input type="range" min="2" max="${CANVAS_WIDTH / 2}" value="${GRID_SIZE}" oninput="onGridSizeChange(event)" />
    </div>

    <div class="slider-block">
      <span><label>Scale</label> - <label id="scaleLabel">${(SCALE * 100).toFixed(0)}</label></span>
      <input type="range" min="1" max="100" value="${(SCALE * 100).toFixed(0)}" oninput="onScaleChange(event)" />
    </div>

    <div class="slider-block">
      <span><label>Time scale</label> - <label id="timeLabel">${(TIME_SCALE * 10000).toFixed(0)}</label></span>
      <input type="range" min="1" max="10" value="${(TIME_SCALE * 10000).toFixed(0)}" oninput="onTimeChange(event)" />
    </div>
  `;
  document.getElementById('slidersArea').innerHTML = str;
}

function rebuildLocalOffsetMap() {
  localOffsetMap = new Float32Array(GRID_SIZE * GRID_SIZE);

  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const index = y * GRID_SIZE + x;
      localOffsetMap[index] = noise2D(x * 0.08 + 100, y * 0.08 + 100) * 0.8;
    }
  }
}

function rebuildScaledCoords() {
  scaledX = new Float32Array(GRID_SIZE);
  scaledY = new Float32Array(GRID_SIZE);

  for (let x = 0; x < GRID_SIZE; x++) {
    scaledX[x] = x * SCALE;
  }

  for (let y = 0; y < GRID_SIZE; y++) {
    scaledY[y] = y * SCALE;
  }
}

function onGridSizeChange(event) {
  GRID_SIZE = Number(event.target.value);
  document.getElementById('gridSizeLabel').innerHTML = `${GRID_SIZE}${GRID_SIZE > 128 ? ` - <span style="color: var(--color--error);">Attention perfs !</span>` : ''}`;
  resizeCanvas();
}
window.onGridSizeChange = onGridSizeChange;

function onScaleChange(event) {
  SCALE = Number(event.target.value) / 100;
  document.getElementById('scaleLabel').innerHTML = (SCALE * 100).toFixed(0);
  resizeCanvas();
}
window.onScaleChange = onScaleChange;

function onTimeChange(event) {
  TIME_SCALE = Number(event.target.value) / 10000;
  document.getElementById('timeLabel').innerHTML = (TIME_SCALE * 10000).toFixed(0);
}
window.onTimeChange = onTimeChange;

function setupCanvas() {
  canvas = document.getElementById('myCanvas');
  ctx = canvas.getContext('2d');

  startTime = performance.now();

  resizeCanvas();
  window.removeEventListener('resize', resizeCanvas);
  window.addEventListener('resize', resizeCanvas);
}

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;

  CANVAS_WIDTH = rect.width;
  CANVAS_HEIGHT = rect.height || rect.width; // fallback si pas de hauteur CSS

  canvas.width = Math.floor(CANVAS_WIDTH * dpr);
  canvas.height = Math.floor(CANVAS_HEIGHT * dpr);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.scale(dpr, dpr);

  CELL_SIZE = CANVAS_WIDTH / GRID_SIZE;
  rebuildLocalOffsetMap();
  rebuildScaledCoords();
}

function draw(t) {
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const colorFn = COLOR_THEME === 'lava' ? getLavaColor : getWaterColor;

  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const index = y * GRID_SIZE + x;
      const localOffset = localOffsetMap[index];
      const nx = scaledX[x];
      const ny = scaledY[y];
      let h = 0;

      if (NOISE_MODE == 'octaves') {
        // OCTAVES ------------------------------------------
        h = octaveNoise3D(
          nx,
          ny,
          t + localOffset,
          4,       // octaves
          0.5, // persistence
          2     // lacunarity
        );
      } else {
        // NOISE --------------------------------------------

        // Base animation: evolve through time
        h = noise3D(
          nx,
          ny,
          t + localOffset
        );

        // Animation : Scroll X
        /* h = noise2D(
          nx + t,
          ny
        ); */

        // Animation : Scroll Y
        /* h = noise2D(
          nx,
          ny + t
        ); */
      }

      ctx.fillStyle = colorFn(h);

      ctx.fillRect(
        x * CELL_SIZE,
        y * CELL_SIZE,
        CELL_SIZE,
        CELL_SIZE
      );
    }
  }
}

function loop(now) {
  if (now - lastRenderTime >= FRAME_INTERVAL) {
    const t = (now - startTime) * TIME_SCALE;
    draw(t);
    lastRenderTime = now;
  }

  animationFrameId = requestAnimationFrame(loop);
}

function getWaterColor(h) {
  if (h < 0.25) return 'hsl(210, 83%, 30%)';
  if (h < 0.50) return 'hsl(200, 80%, 33%)';
  if (h < 0.75) return 'hsl(190, 75%, 37%)';
  if (h < 0.90) return 'hsl(175, 55%, 60%)';
                return 'hsl(170, 45%, 70%)';
}

function getLavaColor(h) {
  if (h < 0.33) return 'hsl( 0, 15%, 12%)';
  if (h < 0.50) return 'hsl( 0, 25%, 19%)';
  if (h < 0.66) return 'hsl( 0, 75%, 37%)';
  if (h < 0.82) return 'hsl(20, 77%, 42%)';
  if (h < 0.90) return 'hsl(30, 80%, 50%)';
                return 'hsl(60, 40%, 70%)';
}

// Perlin utils ///////////////////////////////////////////////////////////////

function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Fonctions d'interpolation

function smoothstep(t) {
  return t * t * (3 - 2 * t);
}

function fade(t) {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

// pseudo-random déterministe à partir de coordonnées entières
function hash2D(x, y) {
  const n = x * 374761393 + y * 668265263;
  const s = Math.sin(n) * 43758.5453123;
  return s - Math.floor(s); // entre 0 et 1
}

function noise2D(x, y) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = x0 + 1;
  const y1 = y0 + 1;

  const sx = x - x0;
  const sy = y - y0;

  const u = smoothstep(sx);
  const v = smoothstep(sy);

  const n00 = hash2D(x0, y0);
  const n10 = hash2D(x1, y0);
  const n01 = hash2D(x0, y1);
  const n11 = hash2D(x1, y1);

  const ix0 = lerp(n00, n10, u);
  const ix1 = lerp(n01, n11, u);

  return lerp(ix0, ix1, v);
}


function hash3D(x, y, z) {
  const n = x * 374761393 + y * 668265263 + z * 2147483647;
  const s = Math.sin(n) * 43758.5453123;
  return s - Math.floor(s);
}

function noise3D(x, y, z) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const z0 = Math.floor(z);

  const x1 = x0 + 1;
  const y1 = y0 + 1;
  const z1 = z0 + 1;

  const sx = x - x0;
  const sy = y - y0;
  const sz = z - z0;

  const u = interpolationFn(sx);
  const v = interpolationFn(sy);
  const w = interpolationFn(sz);
  

  const n000 = hash3D(x0, y0, z0);
  const n100 = hash3D(x1, y0, z0);
  const n010 = hash3D(x0, y1, z0);
  const n110 = hash3D(x1, y1, z0);
  const n001 = hash3D(x0, y0, z1);
  const n101 = hash3D(x1, y0, z1);
  const n011 = hash3D(x0, y1, z1);
  const n111 = hash3D(x1, y1, z1);

  const ix00 = lerp(n000, n100, u);
  const ix10 = lerp(n010, n110, u);
  const ix01 = lerp(n001, n101, u);
  const ix11 = lerp(n011, n111, u);

  const iy0 = lerp(ix00, ix10, v);
  const iy1 = lerp(ix01, ix11, v);

  return lerp(iy0, iy1, w);
}

function octaveNoise3D(x, y, z, octaves = 4, persistence = 0.5, lacunarity = 2) {
  let value = 0;
  let amplitude = 1;
  let frequency = 1;
  let amplitudeSum = 0;

  for (let i = 0; i < octaves; i++) {
    value += noise3D(
      x * frequency,
      y * frequency,
      z * frequency
    ) * amplitude;

    amplitudeSum += amplitude;
    amplitude *= persistence;
    frequency *= lacunarity;
  }

  return value / amplitudeSum;
}