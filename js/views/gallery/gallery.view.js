import { APP_NAME } from "../../../app-properties.js";
import { getSvgIcon } from "../../services/icons.service.js";
import { updateMenuDom } from "../../services/menu.service.js";
import { getUser, setUser } from "../../services/storage.service.js";
import { isLaptopOrUp, isPhone, isTablet } from "../../utils/breakpoints.js";
import { getFishImgDom, getFullFish } from "../../services/fish-generation.service.js";
import { downloadFishFile } from "../../services/fish-trade.service.js";
import { toExternalPath } from "../../router.js";
import { clearDB, getAllCompressedFishes, getFullFishById, saveFullFish } from "../../services/fish.service.js";

// VARIABLES //////////////////////////////////////////////////////////////////////////////////////
const HEADER_ICON_CONTAINER = document.getElementById('headerIconContainer');
const HEADER_TITLE = document.getElementById('headerTitle');
const MAIN = document.getElementById('main');
const FOOTER = document.getElementById('footer');

let CURRENT_MODE = 'all';

let allFishes =      [];
let likedFishes =    [];
let userFishes =     [];
let tradeFishes =    [];

let commonFishes =   [];
let uncommonFishes = [];
let rareFishes =     [];
let mythicFishes =   [];

// FUNCTIONS //////////////////////////////////////////////////////////////////////////////////////

function onGalleryFilterSelectChange(event) {
  //console.log(event.target.value);
  CURRENT_MODE = event.target.value;
  document.getElementById('savedFishesContainer').innerHTML = getFishesDom(CURRENT_MODE);
}
window.onGalleryFilterSelectChange = onGalleryFilterSelectChange;

export async function render() {
  let user = getUser();
  // Set HEADER layout
  if (isPhone || isTablet) {
    HEADER_TITLE.innerHTML = 'Galerie';
  }
  if (isLaptopOrUp) {
    HEADER_TITLE.innerHTML = APP_NAME;
  }

  allFishes = await getAllCompressedFishes();
  allFishes.sort((a, b) => { return b.createdAt - a.createdAt });
  //allFishes.reverse();
  likedFishes =    allFishes.filter((e) => e.isLiked);
  userFishes =     allFishes.filter((e) => e.creator == user.NAME);
  tradeFishes =    allFishes.filter((e) => e.creator != user.NAME);

  commonFishes =   allFishes.filter((e) => e.rarity == 'common');
  uncommonFishes = allFishes.filter((e) => e.rarity == 'uncommon');
  rareFishes =     allFishes.filter((e) => e.rarity == 'rare');
  mythicFishes =   allFishes.filter((e) => e.rarity == 'mythic');

  // Set MAIN layout
  MAIN.innerHTML = `
  <div class="page-container gallery-page">
    <div class="top-bar lzr-margin-bottom">
    <button class="lzr-button" onclick="onClearDBClick()">clear DB</button>
      <select id="select" class="lzr-select" onchange="onGalleryFilterSelectChange(event)">
        <button id=custombutton>
          <selectedcontent></selectedcontent>
        </button>
        <option value="all">Tous (${allFishes.length})</option>
        <option value="liked">Favoris (${likedFishes.length})</option>
        <option value="user">Vos poissons (${userFishes.length})</option>
        <option value="trade">Échanges (${tradeFishes.length})</option>
        <option value="common">Communs (${commonFishes.length})</option>
        <option value="uncommon">Inhabituels (${uncommonFishes.length})</option>
        <option value="rare">Rares (${rareFishes.length})</option>
        <option value="mythic">Mythiques (${mythicFishes.length})</option>
    </select>
    </div>
    <div id="savedFishesContainer" class="saved-fishes-container">${getFishesDom('all')}</div>
  </div>
  <div id="fishPopupContainer" class="pop-up-container hidden">
    <div id="fishPopup" class="pop-up fish-pop-up">
    </div>
  </div>
  `;

  updateMenuDom('gallery');

}

async function onClearDBClick() {
  await clearDB();
  await render();
}
window.onClearDBClick = onClearDBClick

export function formatTime(timestamp) {
  return new Date(timestamp).toLocaleTimeString('fr-FR', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

function getRarityLabel(rarity) {
  switch (rarity) {
    case 'common': return 'Commun';
    case 'uncommon': return 'Inhabituel';
    case 'rare': return 'Rare';
    case 'mythic': return 'Mythique';
    default: break;
  }
}

function getFishesDom(mode) {
  let POOL = [];

  switch (mode) {
    case 'all':      POOL = allFishes; break;
    case 'liked':    POOL = likedFishes; break;
    case 'user':     POOL = userFishes; break;
    case 'trade':    POOL = tradeFishes; break;

    case 'common':   POOL = commonFishes; break;
    case 'uncommon': POOL = uncommonFishes; break;
    case 'rare':     POOL = rareFishes; break;
    case 'mythic':   POOL = mythicFishes; break;
    default: break;
  }
  
  let str = '';
  for (let rawFish of POOL) {
    let fish = getFullFish(rawFish);
    str += `
    <div id="${fish.id}" onclick="onFishContainerClick('${fish.id}')" class="saved-fish-container ${fish.isLiked ? 'liked' : ''}">
      <div class="fish-img-container">
        ${getFishImgDom(fish)}
      </div>
      
      <span class="fish-id">#${fish.id}</span>
      <span class="fish-name">${ fish.name != '' ? `"${fish.name}"` : '' }</span>
      <div class="fish-rarity"><span>Bits: <strong>${fish.rarityBits.toFixed(2)}</strong></span><strong>${getRarityLabel(fish.rarity)}</strong></div>
      <span class="fish-info"><span>${new Date(fish.createdAt).toLocaleDateString()}</span><span>${formatTime(fish.createdAt)}</span></span>
      <span class="fish-creator">${fish.creator}</span>
      <!-- <span>${fish.main_color}</span>
      <span>${fish.accent_color}</span> -->
    </div>`;
  }

  return str;
}

async function onFishContainerClick(fishId) {
  //console.log(fishId);
  let user = getUser();
  let fish = await getFullFishById(fishId);
  if (fish == undefined) return;

  console.log(fish.id);
  console.log(fish.contentId);

  document.getElementById('fishPopupContainer').classList.remove('hidden');
  document.getElementById('fishPopup').innerHTML = `
    <button onclick="hideFishPopup()" class="lzr-button lzr-square lzr-outlined close-button">${getSvgIcon('xmark')}</button>
    <div class="fish-img-container">
      ${getFishImgDom(fish)}
    </div>
    
    <span class="fish-id">#${fish.id}</span>
    <span class="fish-name">${ fish.name != '' ? `"${fish.name}"` : '' }</span>
    <span class="fish-info">${new Date(fish.createdAt).toLocaleDateString()} ${formatTime(fish.createdAt)}</span>
    <span class="fish-creator">${fish.creator}</span>

    ${fish.creator == user.NAME ? `<a class="lzr-button lzr-solid" href="${toExternalPath(`/trade?fish=${fish.id}`)}">Échanger</a>` : ''}
    <button id="likeButton" class="lzr-button lzr-square lzr-flat inverted" onclick="onLikeClick('${fishId}')">${fish.isLiked ? getSvgIcon('heart', 'l') :  getSvgIcon('heart-empty', 'l')}</button>

  `;
}
window.onFishContainerClick = onFishContainerClick;

async function onLikeClick(fishId) {
  let user = getUser();
  let fish = await getFullFishById(fishId);
  if (fish == undefined) return;

  fish.isLiked = !fish.isLiked;
  await saveFullFish(fish);

  document.getElementById('likeButton').innerHTML = `${fish.isLiked ? getSvgIcon('heart', 'l') :  getSvgIcon('heart-empty', 'l')}`;
  document.getElementById(fish.id).classList.toggle('liked', fish.isLiked);
}
window.onLikeClick = onLikeClick;

function hideFishPopup() {
  document.getElementById('fishPopupContainer').classList.add('hidden');
}
window.hideFishPopup = hideFishPopup;
