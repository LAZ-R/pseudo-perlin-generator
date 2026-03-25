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

let SCALE = .05;
let TIME_SCALE = 0.0005;

let COLOR_THEME = 'water';

// FUNCTIONS //////////////////////////////////////////////////////////////////////////////////////

export function render() {
  // Set HEADER layout
  if (isPhone || isTablet) {
    HEADER_TITLE.innerHTML = APP_NAME;
  }
  if (isLaptopOrUp) {
    HEADER_TITLE.innerHTML = APP_NAME;
  }

  // Set MAIN layout
  MAIN.innerHTML = `
  <canvas id="myCanvas"></canvas>

  <div class="page-container">
    <span>Sliders</span>
    <div id="slidersArea" class="sliders-area"></div>

    <span>Color theme</span>
    <div id="buttonsArea" class="buttons-area">
      <button onclick="onColorThemeClick('water')">Water</button>
      <button onclick="onColorThemeClick('lava')">Lava</button>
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
      <span><label>Scale</label> - <label id="scaleLabel">${SCALE * 100}</label></span>
      <input type="range" min="1" max="100" value="${SCALE * 100}" oninput="onScaleChange(event)" />
    </div>

    <div class="slider-block">
      <span><label>Time scale</label> - <label id="timeLabel">${TIME_SCALE * 10000}</label></span>
      <input type="range" min="1" max="10" value="${TIME_SCALE * 10000}" oninput="onTimeChange(event)" />
    </div>
  `;
  document.getElementById('slidersArea').innerHTML = str;
}

function onGridSizeChange(event) {
  GRID_SIZE = event.target.value;
  document.getElementById('gridSizeLabel').innerHTML = `${GRID_SIZE}${GRID_SIZE >= CANVAS_WIDTH / 2 ? ` - Attention perfs !` : ''}`;
  resizeCanvas();
}
window.onGridSizeChange = onGridSizeChange;

function onScaleChange(event) {
  SCALE = event.target.value / 100;
  document.getElementById('scaleLabel').innerHTML = (SCALE * 100).toFixed(0);
}
window.onScaleChange = onScaleChange;

function onTimeChange(event) {
  TIME_SCALE = event.target.value / 10000;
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
}

function draw(t) {
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const localOffset = noise2D(x * 0.08 + 100, y * 0.08 + 100) * 0.8;

      const h = noise3D(
        x * SCALE,
        y * SCALE,
        t + localOffset
      );

      // Animation : Scroll X
      /* const h = noise2D(
        x * SCALE + t,
        y * SCALE
      ); */

      // Animation : Scroll Y
      /* const h = noise2D(
        x * SCALE,
        y * SCALE + t
      ); */

      ctx.fillStyle = getColorByH(h);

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
  const t = (now - startTime) * TIME_SCALE;

  draw(t);

  animationFrameId = requestAnimationFrame(loop);
}

function getColorByH(h) {
  let colorStr = '';

  if (COLOR_THEME == 'water') {
    if (h < 0.25) { 
      colorStr = 'hsl(215, 85%, 29%)'; 
    } else if (h < 0.50) { 
      colorStr = 'hsl(200, 80%, 33%)'; 
    } else if (h < 0.75) { 
      colorStr = 'hsl(190, 75%, 37%)'; 
    } else if (h < 0.9) { 
      colorStr = 'hsl(175, 55%, 60%)'; 
    } else { 
      colorStr = 'hsl(170, 45%, 70%)'; 
    }
  } else if (COLOR_THEME == 'lava') {
    if (h < 0.25) { 
      colorStr = 'hsl(0, 15%, 12%)'; 
    } else if (h < 0.50) { 
      colorStr = 'hsl(0, 25%, 19%)'; 
    } else if (h < 0.75) { 
      colorStr = 'hsl(0, 75%, 37%)'; 
    } else if (h < 0.9) { 
      colorStr = 'hsl(30, 80%, 50%)'; 
    } else { 
      colorStr = 'hsl(60, 40%, 70%)'; 
    }
  } else {
    colorStr = `hsl(0, 0%, ${(h * 100).toFixed(2)}%)`;
  }

  /* if (h < 0.1) {
    colorStr = 'hsl(220, 100%, 20%)';
  } else if (h < 0.2) {
    colorStr = 'hsl(215, 95%, 27%)';
  } else if (h < 0.3) {
    colorStr = 'hsl(210, 90%, 34%)';
  } else if (h < 0.4) {
    colorStr = 'hsl(205, 85%, 41%)';
  } else if (h < 0.5) {
    colorStr = 'hsl(200, 80%, 48%)';
  } else if (h < 0.6) {
    colorStr = 'hsl(195, 70%, 55%)';
  } else if (h < 0.7) {
    colorStr = 'hsl(190, 65%, 62%)';
  } else if (h < 0.8) {
    colorStr = 'hsl(185, 60%, 71%)';
  } else if (h < 0.9) {
    colorStr = 'hsl(180, 55%, 78%)';
  } else {
    colorStr = 'hsl(175, 50%, 85%)';
  } */

  /* if (h < 0.3) { 
    colorStr = 'hsl(215, 95%, 27%)'; 
  } else if (h < 0.5) { 
    colorStr = 'hsl(30, 25%, 70%)'; 
  } else if (h < 0.7) { 
    colorStr = 'hsl(150, 55%, 37%)'; 
  } else { 
    colorStr = 'hsl(160, 80%, 20%)'; 
  } */

  return colorStr;
}

// Perlin utils ///////////////////////////////////////////////////////////////

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(t) {
  return t * t * (3 - 2 * t);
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

  const u = smoothstep(sx);
  const v = smoothstep(sy);
  const w = smoothstep(sz);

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