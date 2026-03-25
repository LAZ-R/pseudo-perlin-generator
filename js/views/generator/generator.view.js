import { APP_NAME, APP_VERSION } from "../../../app-properties.js";
import { playMusic } from "../../services/music.service.js";
import { ICONS } from "../../data/svgIcons.data.js";
import { APP_BASE_PATH, APP_ORIGIN, toExternalPath } from "../../router.js";
import { getSvgIcon } from "../../services/icons.service.js";
import { updateMenuDom } from "../../services/menu.service.js";
import { getUser, setUser } from "../../services/storage.service.js";
import { showToast } from "../../services/toast.service.js";
import { isLaptopOrUp, isPhone, isTablet } from "../../utils/breakpoints.js";
import { getRandomIntegerBetween } from "../../utils/math.utils.js";
import { CURRENT_PRESET, CURRENT_ZOOM, getQuarterBounds, initNewMap, isHiddenPointInBounds, setPreset, zoomToQuarter } from "../../services/island-map.service.js";
import { NEIGHBOUR_PROFILES, PRESETS } from "../../data/island-presets.data.js";
import { getCompressedFish, getFishImgDom, initNewFish } from "../../services/fish-generation.service.js";
import { formatTime } from "../gallery/gallery.view.js";
import { saveFullFish } from "../../services/fish.service.js";

// VARIABLES //////////////////////////////////////////////////////////////////////////////////////
const HEADER_ICON_CONTAINER = document.getElementById('headerIconContainer');
const HEADER_TITLE = document.getElementById('headerTitle');
const MAIN = document.getElementById('main');
const FOOTER = document.getElementById('footer');

let CURRENT_FISH = null;

// FUNCTIONS //////////////////////////////////////////////////////////////////////////////////////

export function render() {
  // Set HEADER layout
  if (isPhone || isTablet) {
    HEADER_TITLE.innerHTML = 'Génération de poisson';
  }
  if (isLaptopOrUp) {
    HEADER_TITLE.innerHTML = APP_NAME;
  }


  // Set MAIN layout
  MAIN.innerHTML = `
  <div id="imgBlock" class="fish-img-container"></div>

  <!-- <span id="batchCount" style="margin-left: auto;">0</span> -->

  <div id="generatorButtonsContainer" class="page-container generator-page">
    <button class="lzr-button lzr-solid" style="width: 100%;" onclick="onGenerateClick()">Générer</button>
    <div class="find-buttons-group">
      <button class="lzr-button lzr-solid" style="width: 25%;" onclick="onFindClick('common')">Trouver<br>Common</button>
      <button class="lzr-button lzr-solid" style="width: 25%;" onclick="onFindClick('uncommon')">Trouver<br>Uncommon</button>
      <button class="lzr-button lzr-solid" style="width: 25%;" onclick="onFindClick('rare')">Trouver<br>Rare</button>
      <button class="lzr-button lzr-solid" style="width: 25%;" onclick="onFindClick('mythic')">Trouver<br>Mythic</button>
    </div>
    <button class="lzr-button lzr-solid" style="width: 100%;" onclick="onGenerateBatchClick()">Générer batch</button>
  </div>

  <div id="nicknamePopupContainer" class="pop-up-container hidden">
    <div class="pop-up">
      <span>Nommez votre poisson<br>(optionnel)</span>
      <input id="nicknameInput" type="text" maxlength="15" class="lzr-input" />
      <div class="buttons-container">
        <button onclick="onCancelClick()" class="lzr-button lzr-outlined lzr-error">Annuler</button>
        <button onclick="onConfirmClick()" class="lzr-button lzr-solid lzr-success">Sauvegarder</button>
      </div>
    </div>
  </div>
  `;

  updateMenuDom('generator');
}



function showNicknamePopup() {
  document.getElementById('nicknamePopupContainer').classList.remove('hidden');
  document.getElementById('nicknameInput').value = '';
}
window.showNicknamePopup = showNicknamePopup;
function hideNicknamePopup() {
  document.getElementById('nicknamePopupContainer').classList.add('hidden');
}

function onCancelClick() {
  document.getElementById('nicknamePopupContainer').classList.add('hidden');
  document.getElementById('nicknameInput').value = '';
}
window.onCancelClick = onCancelClick;

function onConfirmClick() {
  saveCurrentFish();
  document.getElementById('nicknamePopupContainer').classList.add('hidden');
  document.getElementById('nicknameInput').value = '';
}
window.onConfirmClick = onConfirmClick;

function getKeyFromValue(object, value) {
  return Object.entries(object)
    .find(([key, val]) => val === value)?.[0];
}

// Normal generation ==========================================================

async function onGenerateClick() {
  CURRENT_FISH = await initNewFish();
  document.getElementById('imgBlock').innerHTML = getFishImgDom(CURRENT_FISH);
  document.getElementById('imgBlock').innerHTML += `<span id="fishScore" class="fish-score"><span>rarity bits : ${CURRENT_FISH.rarityBits.toFixed(2)}</span><span>rarity : ${CURRENT_FISH.rarity}</span></span`;

  document.getElementById('generatorButtonsContainer').innerHTML = `
    <button class="lzr-button lzr-solid" style="width: 100%;" onclick="onGenerateClick()">Générer</button>
    <button class="lzr-button lzr-solid" style="width: 100%;" onclick="onSaveClick()">Sauvegarder</button>
  `;
}
window.onGenerateClick = onGenerateClick;


function onSaveClick() {
  showNicknamePopup();
}
window.onSaveClick = onSaveClick;

async function saveCurrentFish() {
  let name = document.getElementById('nicknameInput').value;
  //let user = getUser();
  CURRENT_FISH.name = name;
  try {
    await saveFullFish(CURRENT_FISH);
    showToast('lzr-success', 'Poisson sauvegardé');
    document.getElementById('generatorButtonsContainer').innerHTML = `
      <button class="lzr-button lzr-solid" style="width: 100%;" onclick="onGenerateClick()">Générer</button>
    `;
  } catch (error) {
    showToast('lzr-error', 'Erreur lors de la sauvegarde');
  }
  /* user.SAVED_FISHES.push(getCompressedFish(CURRENT_FISH));
  setUser(user); */
}

// Find generation ============================================================

let interval = null;
let isBatchRunning = false;

async function onFindClick(rarity = 'rare') {
  if (!isBatchRunning) {
    isBatchRunning = true;
    console.log(`started @ ${formatTime(Date.now())}`);
  }
  CURRENT_FISH = await initNewFish();

  document.getElementById('imgBlock').innerHTML = getFishImgDom(CURRENT_FISH);
  document.getElementById('imgBlock').innerHTML += `<span id="fishScore" class="fish-score"><span>rarity bits : ${CURRENT_FISH.rarityBits.toFixed(2)}</span><span>rarity : ${CURRENT_FISH.rarity}</span></span`;

  document.getElementById('generatorButtonsContainer').innerHTML = `
    <button class="lzr-button lzr-solid" style="width: 100%;" onclick="onGenerateClick()">Générer</button>
    <div class="find-buttons-group">
      <button class="lzr-button lzr-solid" style="width: 25%;" onclick="onFindClick('common')">Trouver<br>Common</button>
      <button class="lzr-button lzr-solid" style="width: 25%;" onclick="onFindClick('uncommon')">Trouver<br>Uncommon</button>
      <button class="lzr-button lzr-solid" style="width: 25%;" onclick="onFindClick('rare')">Trouver<br>Rare</button>
      <button class="lzr-button lzr-solid" style="width: 25%;" onclick="onFindClick('mythic')">Trouver<br>Mythic</button>
    </div>
    <button class="lzr-button lzr-solid" style="width: 100%;" onclick="onGenerateBatchClick()">Générer batch</button>
  `;
 
  if (interval == null) {
    if (CURRENT_FISH.rarity != rarity) {
      interval = setInterval(() => {
        onFindClick(rarity);
      }, 20);
    }
  }
  if ((CURRENT_FISH.rarity == rarity) && interval != null) {
    console.log(`found @ ${formatTime(Date.now())}`);
    clearInterval(interval);
    interval = null;
    isBatchRunning = false;
  }

}
window.onFindClick = onFindClick;

// Batch generation ===========================================================

let BATCH_TOTAL = [];

let BATCH_MYTHIC = [];
let batchMythicIndex = 0;

let BATCH_RARE = [];
let batchRareIndex = 0;

let BATCH_UNCOMMON = [];
let batchUncommonIndex = 0;

let BATCH_COMMON = [];
let batchCommonIndex = 0;

let scores = [];

function waitNextFrame() {
  return new Promise(requestAnimationFrame);
}

function getPercentile(sortedValues, percentile) {
  const index = Math.floor((percentile / 100) * (sortedValues.length - 1));
  return sortedValues[index];
}

function getStats(values) {
  const sorted = [...values].sort((a, b) => a - b);

  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  const mean = sorted.reduce((sum, v) => sum + v, 0) / sorted.length;
  const median = getPercentile(sorted, 50);

  return {
    min,
    max,
    mean,
    median,
    p90: getPercentile(sorted, 90),
    p95: getPercentile(sorted, 95),
    p99: getPercentile(sorted, 99),
    p999: getPercentile(sorted, 99.9),
  };
}

function buildHistogram(values, binSize = 1) {
  const histogram = new Map();

  for (const value of values) {
    const bucketStart = Math.floor(value / binSize) * binSize;
    const bucketLabel = `${bucketStart}-${bucketStart + binSize}`;
    histogram.set(bucketLabel, (histogram.get(bucketLabel) || 0) + 1);
  }

  return Object.fromEntries(histogram);
}

async function onGenerateBatchClick() {
  if (!isBatchRunning) {
    isBatchRunning = true;
    console.log(`started @ ${formatTime(Date.now())}`);
  }
  document.getElementById('imgBlock').innerHTML = '';
  document.getElementById('generatorButtonsContainer').innerHTML = ``;
  let batchLength = 500;
  BATCH_TOTAL = [];
  BATCH_MYTHIC = [];
  batchMythicIndex = 0;
  BATCH_RARE = [];
  batchRareIndex = 0;
  BATCH_UNCOMMON = [];
  batchUncommonIndex = 0;
  BATCH_COMMON = [];
  batchCommonIndex = 0;
  let rarityBitsArray = [];
  //scores = [];

  document.getElementById('imgBlock').innerHTML += `<span id="fishScore" class="fish-score progress"></span`;
  let user = getUser();

  for (let i = 0; i < batchLength; i++) {
    CURRENT_FISH = await initNewFish();
    CURRENT_FISH.name = `#${i + 1}`;
    rarityBitsArray.push(CURRENT_FISH.rarityBits);
    //scores.push(CURRENT_FISH.rarityBits);
    BATCH_TOTAL.push({...CURRENT_FISH});
    //user.SAVED_FISHES.push(getCompressedFish(CURRENT_FISH));
    if (CURRENT_FISH.rarity == 'mythic') {
      await saveFullFish(CURRENT_FISH);
    }
    if (CURRENT_FISH.rarity == 'rare') {
      await saveFullFish(CURRENT_FISH);
    }
    if (CURRENT_FISH.rarity == 'uncommon') {
      await saveFullFish(CURRENT_FISH);
    }
    if (CURRENT_FISH.rarity == 'common') {
      await saveFullFish(CURRENT_FISH);
    }
    if (CURRENT_FISH.rarity == 'mythic') BATCH_MYTHIC.push({...CURRENT_FISH});
    if (CURRENT_FISH.rarity == 'rare') BATCH_RARE.push({...CURRENT_FISH});
    if (CURRENT_FISH.rarity == 'uncommon') BATCH_UNCOMMON.push({...CURRENT_FISH});
    if (CURRENT_FISH.rarity == 'common') BATCH_COMMON.push({...CURRENT_FISH});

    
    if (i % 25 === 0 || i === batchLength - 1) {
      document.getElementById('fishScore').setAttribute('style', `--progress: ${((i + 1) / batchLength * 100).toFixed(0)}%;`);
      document.getElementById('fishScore').innerHTML = `<span>${((i + 1) / batchLength * 100).toFixed(2)}%</span><span>${i + 1}/${batchLength}</span>`;
      await waitNextFrame();
    }
  }

  let results = {
    common: rarityBitsArray.filter((e) => e >= 0 && e < 26),
    uncommon: rarityBitsArray.filter((e) => e >= 26 && e < 34),
    rare: rarityBitsArray.filter((e) => e >= 34 && e <= 39),
    mythic: rarityBitsArray.filter((e) => e > 39),
  };

  rarityBitsArray.sort();
  let minBits = rarityBitsArray[0];
  let maxBits = rarityBitsArray[rarityBitsArray.length - 1];

  document.getElementById('imgBlock').innerHTML += `
  <div class="batch-results">
    <span>Résultats des rarity pour ${batchLength} générations</span>

    <table>
      <tr>
        <th>Rareté</th>
        <th>% des résultats</th>
        <th>Quantité</th>
      </tr>
      <tr>
        <td>Common</td>
        <td>${(results.common.length / batchLength * 100).toFixed(2)}%</td>
        <td>${results.common.length}</td>
      </tr>
      <tr>
        <td>Uncommon</td>
        <td>${(results.uncommon.length / batchLength * 100).toFixed(2)}%</td>
        <td>${results.uncommon.length}</td>
      </tr>
      <tr>
        <td>Rare</td>
        <td>${(results.rare.length / batchLength * 100).toFixed(2)}%</td>
        <td>${results.rare.length}</td>
      </tr>
      <tr>
        <td>Mythic</td>
        <td>${(results.mythic.length / batchLength * 100).toFixed(2)}%</td>
        <td>${results.mythic.length}</td>
      </tr>
    </table>

    <span>Bits minimum : ${minBits}</span>
    <span>Bits maximum : ${maxBits}</span>
  </div>
`;

  document.getElementById('generatorButtonsContainer').innerHTML = `
    <button class="lzr-button lzr-solid browse-button" style="width: 100%;" onclick="onBrowseBatchFishesClick('mythic')">Browse generated Mythic Fishes</button>
    <button class="lzr-button lzr-solid browse-button" style="width: 100%;" onclick="onBrowseBatchFishesClick('rare')">Browse generated Rare Fishes</button>
    <button class="lzr-button lzr-solid browse-button" style="width: 100%;" onclick="onBrowseBatchFishesClick('uncommon')">Browse generated Uncommon Fishes</button>
    <button class="lzr-button lzr-solid browse-button" style="width: 100%;" onclick="onBrowseBatchFishesClick('common')">Browse generated Common Fishes</button>
  `;

  /* console.log(getStats(scores));
  console.log(buildHistogram(scores, 1)); */

  console.log(`ended @ ${formatTime(Date.now())}`);
  //setUser(user);

  isBatchRunning = false;
}
window.onGenerateBatchClick = onGenerateBatchClick;

function onBrowseBatchFishesClick(rarity) {
  switch (rarity) {
    case 'common':
      if (BATCH_COMMON.length > 0) {
        document.getElementById('imgBlock').innerHTML = getFishImgDom(BATCH_COMMON[batchCommonIndex]);
        document.getElementById('imgBlock').innerHTML += `<span id="fishScore" class="fish-score"><span>rarity bits : ${BATCH_COMMON[batchCommonIndex].rarityBits.toFixed(2)}</span><span>rarity : ${BATCH_COMMON[batchCommonIndex].rarity}</span></span`;
        batchCommonIndex ++;
        if (batchCommonIndex == BATCH_COMMON.length) batchCommonIndex = 0;
      }
      break;
    case 'uncommon':
      if (BATCH_UNCOMMON.length > 0) {
        document.getElementById('imgBlock').innerHTML = getFishImgDom(BATCH_UNCOMMON[batchUncommonIndex]);
        document.getElementById('imgBlock').innerHTML += `<span id="fishScore" class="fish-score"><span>rarity bits : ${BATCH_UNCOMMON[batchUncommonIndex].rarityBits.toFixed(2)}</span><span>rarity : ${BATCH_UNCOMMON[batchUncommonIndex].rarity}</span></span`;
        batchUncommonIndex ++;
        if (batchUncommonIndex == BATCH_UNCOMMON.length) batchUncommonIndex = 0;
      }
      break;
    case 'rare':
      if (BATCH_RARE.length > 0) {
        document.getElementById('imgBlock').innerHTML = getFishImgDom(BATCH_RARE[batchRareIndex]);
        document.getElementById('imgBlock').innerHTML += `<span id="fishScore" class="fish-score"><span>rarity bits : ${BATCH_RARE[batchRareIndex].rarityBits.toFixed(2)}</span><span>rarity : ${BATCH_RARE[batchRareIndex].rarity}</span></span`;
        batchRareIndex ++;
        if (batchRareIndex == BATCH_RARE.length) batchRareIndex = 0;
      }
      break;
    case 'mythic':
      if (BATCH_MYTHIC.length > 0) {
        document.getElementById('imgBlock').innerHTML = getFishImgDom(BATCH_MYTHIC[batchMythicIndex]);
        document.getElementById('imgBlock').innerHTML += `<span id="fishScore" class="fish-score"><span>rarity bits : ${BATCH_MYTHIC[batchMythicIndex].rarityBits.toFixed(2)}</span><span>rarity : ${BATCH_MYTHIC[batchMythicIndex].rarity}</span></span`;
        batchMythicIndex ++;
        if (batchMythicIndex == BATCH_MYTHIC.length) batchMythicIndex = 0;
      }
      break;
  
    default:
      break;
  }
}
window.onBrowseBatchFishesClick = onBrowseBatchFishesClick;