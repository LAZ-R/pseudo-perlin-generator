import { NEIGHBOUR_PROFILES, PRESETS } from "../data/island-presets.data.js";
import { APP_ORIGIN } from "../router.js";
import { getRandomIntegerBetween } from "../utils/math.utils.js";
import { getUser } from "./storage.service.js";


export let CURRENT_PRESET = {...PRESETS[0]};

// FULL IMG
const IMG_X_SIZE = 16;
const IMG_Y_SIZE = 16;
let FULL_IMG = {};

// CURRENT IMG
export let CURRENT_ZOOM = 1;
let CURRENT_VIEW_BOUNDS = {
  startX: 1,
  endX: IMG_X_SIZE,
  startY: 1,
  endY: IMG_Y_SIZE
};

function getCellKey(xCoord, yCoord) {
  return `${xCoord}-${yCoord}`;
}

function resetCurrentViewBounds() {
  CURRENT_VIEW_BOUNDS = {
    startX: 1,
    endX: IMG_X_SIZE,
    startY: 1,
    endY: IMG_Y_SIZE
  };
}

function setupGrid() {
  let x_coord = 0;
  let y_coord = 0;

  FULL_IMG = {};

  // Ligne
  for (let index = 0; index < IMG_Y_SIZE; index++) {
    x_coord = 0;
    y_coord += 1;

    // Colonne
    for (let index = 0; index < IMG_X_SIZE; index++) {
      x_coord += 1;

      FULL_IMG[`${x_coord}-${y_coord}`] = {
        x_coord,
        y_coord,
        isBody: false,
        isEye: false,
        isTail: false,
        isTopFin: false,
        isBottomFin: false,
        isMainColor: false,
        isAccentColor: false,
        animDelay: 0,
      };
    }
  }
}

function getCellNeighbourCells(xCoord, yCoord, type = 'full') {
  let topLeft = null;
  if (xCoord > 1 && yCoord > 1) {
    topLeft = FULL_IMG[getCellKey(xCoord - 1, yCoord - 1)];
  }

  let top = null;
  if (yCoord > 1) {
    top = FULL_IMG[getCellKey(xCoord, yCoord - 1)];
  }

  let topRight = null;
  if (xCoord < IMG_X_SIZE && yCoord > 1) {
    topRight = FULL_IMG[getCellKey(xCoord + 1, yCoord - 1)];
  }

  let left = null;
  if (xCoord > 1) {
    left = FULL_IMG[getCellKey(xCoord - 1, yCoord)];
  }

  let right = null;
  if (xCoord < IMG_X_SIZE) {
    right = FULL_IMG[getCellKey(xCoord + 1, yCoord)];
  }

  let bottomLeft = null;
  if (xCoord > 1 && yCoord < IMG_Y_SIZE) {
    bottomLeft = FULL_IMG[getCellKey(xCoord - 1, yCoord + 1)];
  }

  let bottom = null;
  if (yCoord < IMG_Y_SIZE) {
    bottom = FULL_IMG[getCellKey(xCoord, yCoord + 1)];
  }

  let bottomRight = null;
  if (xCoord < IMG_X_SIZE && yCoord < IMG_Y_SIZE) {
    bottomRight = FULL_IMG[getCellKey(xCoord + 1, yCoord + 1)];
  }

  let neighbours = [];

  switch (type) {
    case 'full':
      neighbours = [
        topLeft, top, topRight,
        left, right,
        bottomLeft, bottom, bottomRight,
      ];
      break;

    case 'plus':
      neighbours = [
        top,
        left, right,
        bottom,
      ];
      break;

    case 'cross':
      neighbours = [
        topLeft, topRight,
        bottomLeft, bottomRight,
      ];
      break;

    default:
      break;
  }

  return neighbours;
}

function pickNeighbourType(weights) {
  if (!weights) return 'plus';

  const entries = Object.entries(weights).filter(([, weight]) => weight > 0);
  if (entries.length === 0) return 'plus';

  const totalWeight = entries.reduce((sum, [, weight]) => sum + weight, 0);
  const roll = getRandomIntegerBetween(1, totalWeight);

  let cumulative = 0;

  for (const [type, weight] of entries) {
    cumulative += weight;
    if (roll <= cumulative) {
      return type;
    }
  }

  return 'plus';
}

// Fish ID

function generateFishId() {
  if (window.crypto?.randomUUID) {
    return crypto.randomUUID();
  }

  // fallback UUID-like
  const hex = [];

  for (let i = 0; i < 16; i++) {
    const byte = Math.floor(Math.random() * 256);
    hex.push(byte.toString(16).padStart(2, '0'));
  }

  // version 4 (juste pour le style, pas obligatoire)
  hex[6] = ((parseInt(hex[6], 16) & 0x0f) | 0x40).toString(16).padStart(2, '0');
  hex[8] = ((parseInt(hex[8], 16) & 0x3f) | 0x80).toString(16).padStart(2, '0');

  return [
    hex.slice(0, 4).join(''),
    hex.slice(4, 6).join(''),
    hex.slice(6, 8).join(''),
    hex.slice(8, 10).join(''),
    hex.slice(10, 16).join('')
  ].join('-');
}

// Fish Content ID

async function sha256ToHex(input) {
  // Cas sécurisé
  if (window.crypto?.subtle) {
    const encoder = new TextEncoder();
    const data = encoder.encode(input);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  // Fallback : FNV-1a étendu à 256 bits (64 hex chars)
  function fnv1a(str, seed) {
    let hash = seed;
    for (let i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash = (hash * 0x01000193) >>> 0;
    }
    return hash >>> 0;
  }

  const seeds = [
    0x811c9dc5,
    0x12345678,
    0xdeadbeef,
    0xabcdef01,
    0x456789ab,
    0x89abcdef,
    0xfedcba98,
    0x76543210
  ];

  return seeds
    .map(seed => fnv1a(input, seed).toString(16).padStart(8, '0'))
    .join('');
}

function sortObjectDeep(value) {
  if (Array.isArray(value)) {
    return value.map(sortObjectDeep);
  }

  if (value && typeof value === 'object') {
    return Object.keys(value)
      .sort()
      .reduce((acc, key) => {
        acc[key] = sortObjectDeep(value[key]);
        return acc;
      }, {});
  }

  return value;
}

async function generateFishContentId(fishSignature) {
  const json = JSON.stringify(sortObjectDeep(fishSignature));
  return await sha256ToHex(json);
}



function chanceFromInclusiveThreshold(maxValue, threshold) {
  return (threshold + 1) / (maxValue + 1);
}

function chanceFromInclusiveRange(minValue, maxValue) {
  return (maxValue - minValue + 1);
}

// Real generation

async function generateNewFishObject() {

  // Fish Rarity Bits
  function addRarityBits(probability) {
    if (!Number.isFinite(probability) || probability <= 0 || probability > 1) {
      throw new Error(`Probabilité invalide pour rarityBits: ${probability}`);
    }

    NEW_FISH.rarityBits += -Math.log2(probability);
  }

  let NEW_FISH = {
    // instance
    id: generateFishId(),
    creator: getUser().NAME,
    createdAt: Date.now(),
    contentId: null,
    isLiked: false,
    name: '',
    // morphology
    grid: {},
    main_color: 'hsl(0, 00%, 100%)',
    isMainBright: false,
    isMainSaturated: false,
    accent_color: 'hsl(0, 0%, 100%)',
    rarityBits: 0,
    rarity: null,
    eyeIndex: null,
  }

  let allImgCells = Object.values(FULL_IMG);
  for (let cell of allImgCells) {
    cell.animDelay = getRandomIntegerBetween(-10, 10);
  }
  
  // BODY
  let BODY_BOUNDS = { min_x:  8, min_y:  6, max_x: 13, max_y: 11 };
  allImgCells = Object.values(FULL_IMG);
  for (let cell of allImgCells) {
    let isInXBounds = cell.x_coord >= BODY_BOUNDS.min_x && cell.x_coord <= BODY_BOUNDS.max_x;
    let isInYBounds = cell.y_coord >= BODY_BOUNDS.min_y && cell.y_coord <= BODY_BOUNDS.max_y;
    if (isInXBounds && isInYBounds) {
      cell.isBody = true;
    }
  }

  // EYES
  const EYE_CELLS = [
    { x: 12, y: 7 },
    { x: 13, y: 7 },
    { x: 12, y: 8 },
    { x: 13, y: 8 },
    { x: 12, y: 9 },
    { x: 13, y: 9 },
  ];

  const randomIndex = getRandomIntegerBetween(0, EYE_CELLS.length - 1);
  const chosen = EYE_CELLS[randomIndex];
  NEW_FISH.eyeIndex = chosen;
  addRarityBits(1 / EYE_CELLS.length);

  FULL_IMG[getCellKey(chosen.x, chosen.y)].isEye = true;

  // TAIL /////////////////////////////////////////////////////////////////////

  let TAIL_AVAILABLE__CELLS = [
    // ligne 1
    { x:  1, y:  1 }, { x:  2, y:  1 },
    { x:  1, y:  2 }, { x:  2, y:  2 }, { x:  3, y:  2 },
    { x:  1, y:  3 }, { x:  2, y:  3 }, { x:  3, y:  3 }, { x:  4, y:  3 },
    { x:  1, y:  4 }, { x:  2, y:  4 }, { x:  3, y:  4 }, { x:  4, y:  4 }, { x:  5, y:  4 },
    { x:  1, y:  5 }, { x:  2, y:  5 }, { x:  3, y:  5 }, { x:  4, y:  5 }, { x:  5, y:  5 }, { x:  6, y:  5 },
    { x:  1, y:  6 }, { x:  2, y:  6 }, { x:  3, y:  6 }, { x:  4, y:  6 }, { x:  5, y:  6 }, { x:  6, y:  6 }, { x:  7, y:  6 },
    { x:  1, y:  7 }, { x:  2, y:  7 }, { x:  3, y:  7 }, { x:  4, y:  7 }, { x:  5, y:  7 }, { x:  6, y:  7 }, { x:  7, y:  7 },
    { x:  1, y:  8 }, { x:  2, y:  8 }, { x:  3, y:  8 }, { x:  4, y:  8 }, { x:  5, y:  8 }, { x:  6, y:  8 }, { x:  7, y:  8 },
    { x:  1, y:  9 }, { x:  2, y:  9 }, { x:  3, y:  9 }, { x:  4, y:  9 }, { x:  5, y:  9 }, { x:  6, y:  9 }, { x:  7, y:  9 },
    { x:  1, y: 10 }, { x:  2, y: 10 }, { x:  3, y: 10 }, { x:  4, y: 10 }, { x:  5, y: 10 }, { x:  6, y: 10 }, { x:  7, y: 10 },
    { x:  1, y: 11 }, { x:  2, y: 11 }, { x:  3, y: 11 }, { x:  4, y: 11 }, { x:  5, y: 11 }, { x:  6, y: 11 }, { x:  7, y: 11 },
    { x:  1, y: 12 }, { x:  2, y: 12 }, { x:  3, y: 12 }, { x:  4, y: 12 }, { x:  5, y: 12 }, { x:  6, y: 12 },
    { x:  1, y: 13 }, { x:  2, y: 13 }, { x:  3, y: 13 }, { x:  4, y: 13 }, { x:  5, y: 13 },
    { x:  1, y: 14 }, { x:  2, y: 14 }, { x:  3, y: 14 }, { x:  4, y: 14 },
    { x:  1, y: 15 }, { x:  2, y: 15 }, { x:  3, y: 15 },
    { x:  1, y: 16 }, { x:  2, y: 16 },
  ];
  allImgCells = Object.values(FULL_IMG);

  // EXPANSION DEPUIS BODY ================================

  // Tail CENTER ORIGIN
  for (let cell of allImgCells) {
    let isAvailable = TAIL_AVAILABLE__CELLS.find((e) => e.x == cell.x_coord && e.y === cell.y_coord) != undefined;
    if (isAvailable && cell.x_coord == 7) {
      if (cell.y_coord == 8 || cell.y_coord == 9) {
        cell.isTail = true;
      }
    }
  }

  // Expansion verticale
  let rnd = getRandomIntegerBetween(0, 100);
  if (rnd <= 66) {
    addRarityBits(67 / 101);
    for (let cell of allImgCells) {
      let isAvailable = TAIL_AVAILABLE__CELLS.find((e) => e.x == cell.x_coord && e.y === cell.y_coord) != undefined;
      if (isAvailable && cell.x_coord == 7) {
        if (cell.y_coord == 7 || cell.y_coord == 10) {
          cell.isTail = true;
        }
      }
    }
  } else {
    addRarityBits(34 / 101);
  }
  

  // EXPANSION 2 ==========================================

  // Tail CENTER ORIGIN
  for (let cell of allImgCells) {
    let isAvailable = TAIL_AVAILABLE__CELLS.find((e) => e.x == cell.x_coord && e.y === cell.y_coord) != undefined;
    if (isAvailable && cell.x_coord == 6) {
      if (cell.y_coord == 8 || cell.y_coord == 9) {
        cell.isTail = true;
      }
    }
  }

  // Expansion verticale
  for (let cell of allImgCells) {
    let isAvailable = TAIL_AVAILABLE__CELLS.find((e) => e.x == cell.x_coord && e.y === cell.y_coord) != undefined;
    if (isAvailable && cell.x_coord == 6) {
      if (cell.y_coord == 7 && FULL_IMG[getCellKey(cell.x_coord, cell.y_coord + 1)].isTail) {
        let rnd = getRandomIntegerBetween(0, 100);
        if (rnd <= 50) {
          addRarityBits(51 / 101);
          cell.isTail = true;
        } else {
          addRarityBits(50 / 101);
        }
      }
      if (cell.y_coord == 10 && FULL_IMG[getCellKey(cell.x_coord, cell.y_coord - 1)].isTail) {
        let rnd = getRandomIntegerBetween(0, 100);
        if (rnd <= 50) {
          cell.isTail = true;
          addRarityBits(51 / 101);
        } else {
          addRarityBits(50 / 101);
        }
      }
    }
  }

  // EXPANSION 3 ==========================================

  // récupérer les cellules précédentes
  let previousCells = Object.values(FULL_IMG).filter((e) => e.x_coord == 6 && e.isTail);

  // mise en place de la couche
  for (let previousCell of previousCells) {
    let cell = FULL_IMG[getCellKey(previousCell.x_coord - 1, previousCell.y_coord)];
    cell.isTail = true;
  }

  let currentCells = Object.values(FULL_IMG).filter((e) => e.x_coord == 5 && e.isTail);

  // Expansion verticale
  let rnd2 = getRandomIntegerBetween(0, 100);
  if (rnd2 <= 50) {
    addRarityBits(51 / 101);
    let topCell = FULL_IMG[getCellKey(currentCells[0].x_coord, currentCells[0].y_coord - 1)];
    let bottomCell = FULL_IMG[getCellKey(currentCells[currentCells.length - 1].x_coord, currentCells[currentCells.length - 1].y_coord + 1)];

    topCell.isTail = true;
    bottomCell.isTail = true;
  } else {
    addRarityBits(50 / 101);
  }

  // Echancrure
  if (currentCells.length == 2) {
  } else if (currentCells.length == 3) {
    let rnd = getRandomIntegerBetween(0, 100);
    if (rnd <= 50) {
      addRarityBits(51 / 101);
      currentCells[1].isTail = false;
    } else {
      addRarityBits(50 / 101);
    }
  } else if (currentCells.length == 4) {
    let rnd = getRandomIntegerBetween(0, 100);
    if (rnd <= 50) {
      addRarityBits(51 / 101);
      currentCells[1].isTail = false;
    } else {
      addRarityBits(50 / 101);
    }
    rnd = getRandomIntegerBetween(0, 100);
    let proba = 50;
    if (rnd <= proba) {
      addRarityBits((proba + 1) / 101);
      currentCells[2].isTail = false;
    } else {
      addRarityBits((100 - proba) / 101);
    }
  }

  // EXPANSION 4 ==========================================

  // récupérer les cellules précédentes
  let types = ['full', 'left'];
  previousCells = Object.values(FULL_IMG).filter((e) => e.x_coord == 5 && e.isTail);

  if (previousCells[0].y_coord > 6 && previousCells[previousCells.length - 1].y_coord < 11) {
    types.push('diag');
  }

  let type = types[getRandomIntegerBetween(0, types.length - 1)];
  addRarityBits(1 / types.length);

  switch (type) {
    case 'full':
      for (let previousCell of previousCells) {
        let leftCell = FULL_IMG[getCellKey(previousCell.x_coord - 1, previousCell.y_coord)];
        let chance = 75;

        let rnd = getRandomIntegerBetween(0, 100);
        if (rnd  <= chance) {
          addRarityBits((chance + 1) / 101);
          leftCell.isTail = true;
        } else {
          addRarityBits((100 - chance) / 101);
        }
      } 
      break;
    case 'left':
      let topCell = FULL_IMG[getCellKey(previousCells[0].x_coord - 1, previousCells[0].y_coord)];
      let bottomCell = FULL_IMG[getCellKey(previousCells[previousCells.length - 1].x_coord - 1, previousCells[previousCells.length - 1].y_coord)];
      topCell.isTail = true;
      bottomCell.isTail = true;
      break;
    case 'diag':
      let topLeftCell = FULL_IMG[getCellKey(previousCells[0].x_coord - 1, previousCells[0].y_coord - 1)];
      let bottomLeftCell = FULL_IMG[getCellKey(previousCells[previousCells.length - 1].x_coord - 1, previousCells[previousCells.length - 1].y_coord + 1)];
      topLeftCell.isTail = true;
      bottomLeftCell.isTail = true;
    default:
      break;
  }

  // TOP FIN //////////////////////////////////////////////////////////////////

  // First line
  let topFinFirstLineCore = FULL_IMG[getCellKey(12, 5)];
  let topFinCoreRnd = getRandomIntegerBetween(0, 100);
  if (topFinCoreRnd <= 50) {
    addRarityBits(51 / 101);
    topFinFirstLineCore.isTopFin = true;
  } else {
    addRarityBits(50 / 101);
  }

  let topFinLength = getRandomIntegerBetween(2, 4);
  addRarityBits(1 / 3);

  for (let index = 0; index < topFinLength; index++) {
    let leftCell = FULL_IMG[getCellKey(12 - (index + 1), 5)];
    leftCell.isTopFin = true;
  }

  // Second line
  let topFinSecondLineRnd = getRandomIntegerBetween(0, 100);
  let topFinSecondLineChance = 60;
  if (topFinSecondLineRnd <= topFinSecondLineChance) {
    addRarityBits((topFinSecondLineChance + 1) / 101);
    previousCells = Object.values(FULL_IMG).filter((e) => (e.isTopFin));
    for (let previousCell of previousCells) {
      let topLeftCell = FULL_IMG[getCellKey(previousCell.x_coord - 1, previousCell.y_coord - 1)];
      let rnd = getRandomIntegerBetween(0, 100);
      let cellProba = 50;
      if ( topLeftCell.x_coord > 7) {
        if (rnd <= cellProba) {
          addRarityBits((cellProba + 1) / 101);
          topLeftCell.isTopFin = true;
        } else {
          addRarityBits((100 - cellProba) / 101);
        }
      }
    }
  } else {
    addRarityBits((100 - topFinSecondLineChance) / 101);
  }

  // Third line
  let topFinThirdLineRnd = getRandomIntegerBetween(0, 100);
  let topFinThirdLineChance = 60;

  if (topFinThirdLineRnd <= topFinThirdLineChance) {
    previousCells = Object.values(FULL_IMG).filter((e) => (e.isTopFin && e.y_coord == 4));
    addRarityBits((topFinThirdLineChance + 1) / 101);
    for (let previousCell of previousCells) {
      let typeRnd = getRandomIntegerBetween(0, 100);
      if (typeRnd <= 50) {
        addRarityBits(51 / 101);
        // Diag type
        let topLeftCell = FULL_IMG[getCellKey(previousCell.x_coord - 1, previousCell.y_coord - 1)];
        let topFinThirdLineExpansionProba = 50;
        let rnd = getRandomIntegerBetween(0, 100);
        if (topLeftCell.x_coord > 7) {
          if (rnd <= topFinThirdLineExpansionProba) {
            addRarityBits((topFinThirdLineExpansionProba + 1) / 101);
            topLeftCell.isTopFin = true;
          } else {
            addRarityBits((100 - topFinThirdLineExpansionProba) / 101);
          }
        }
      } else {
        // Top type
        addRarityBits(50 / 101);
        let topCell = FULL_IMG[getCellKey(previousCell.x_coord, previousCell.y_coord - 1)];
        let topFinThirdLineExpansionProba = 50;
        let rnd = getRandomIntegerBetween(0, 100);
        if (rnd <= topFinThirdLineExpansionProba) {
          addRarityBits((topFinThirdLineExpansionProba + 1) / 101);
          topCell.isTopFin = true;
        } else {
          addRarityBits((100 - topFinThirdLineExpansionProba) / 101);
        }
      }
    }
  } else {
    addRarityBits((100 - topFinThirdLineChance ) / 101);
  }

  // BOTTOM FIN ///////////////////////////////////////////////////////////////

  // First line
  let bottomFinFirstLineCore = FULL_IMG[getCellKey(12, 12)];
  bottomFinFirstLineCore.isBottomFin = true;

  let finLength = getRandomIntegerBetween(2, 3);
  addRarityBits(1 / 2);

  for (let index = 0; index < finLength; index++) {
    let leftCell = FULL_IMG[getCellKey(12 - (index + 1), 12)];
    leftCell.isBottomFin = true;
  }

  // Second line
  let bottomFinSecondLineRnd = getRandomIntegerBetween(0, 100);
  let bottomFinSecondLineProba = 50;

  if (bottomFinSecondLineRnd <= bottomFinSecondLineProba) {
    previousCells = Object.values(FULL_IMG).filter((e) => (e.isBottomFin));
    addRarityBits((bottomFinSecondLineProba + 1) / 101);
    for (let previousCell of previousCells) {
      let bottomLeftCell = FULL_IMG[getCellKey(previousCell.x_coord - 1, previousCell.y_coord + 1)];
      let rnd = getRandomIntegerBetween(0, 100);
      let bottomFinSecondLineExpansionProba = 50;
      if (bottomLeftCell.x_coord > 7) {
        if (rnd <= bottomFinSecondLineExpansionProba) {
          addRarityBits((bottomFinSecondLineExpansionProba + 1) / 101);
          bottomLeftCell.isBottomFin = true;
        } else {
          addRarityBits((100 - bottomFinSecondLineExpansionProba) / 101);
        }
      }
    }
  } else {
    addRarityBits((100 - bottomFinSecondLineProba) / 101);
  }

  // Third line
  let bottomFinThirdLineRnd = getRandomIntegerBetween(0, 100);
  let bottomFinThirdLineProba = 50;
  if (bottomFinThirdLineRnd <= bottomFinThirdLineProba) {
    addRarityBits((bottomFinThirdLineProba + 1) / 101);
    previousCells = Object.values(FULL_IMG).filter((e) => (e.isBottomFin && e.y_coord == 13));
    for (let previousCell of previousCells) {
      let typeRnd = getRandomIntegerBetween(0, 100);
      if (typeRnd <= 50) {
        addRarityBits(51 / 101);
        // Diag type
        let bottomLeftCell = FULL_IMG[getCellKey(previousCell.x_coord - 1, previousCell.y_coord + 1)];
        let bottomFinThirdLineExpansionProba = 50;

        let rnd = getRandomIntegerBetween(0, 100);
        if (bottomLeftCell.x_coord > 7) {
          if (rnd <= bottomFinThirdLineExpansionProba) {
            addRarityBits((bottomFinThirdLineExpansionProba + 1) / 101);
            bottomLeftCell.isBottomFin = true;
          } else {
            addRarityBits((100 - bottomFinThirdLineExpansionProba) / 101);
          }
        }
      } else {
        addRarityBits(50 / 101);
        // Bottom type
        let bottomCell = FULL_IMG[getCellKey(previousCell.x_coord, previousCell.y_coord + 1)];
        let bottomFinThirdLineExpansionProba = 50;
        let rnd = getRandomIntegerBetween(0, 100);
        if (rnd <= bottomFinThirdLineExpansionProba) {
          addRarityBits((bottomFinThirdLineExpansionProba + 1) / 101);
          bottomCell.isBottomFin = true;
        } else {
          addRarityBits((100 - bottomFinThirdLineExpansionProba) / 101);
        }
      }
    }
  } else {
    addRarityBits((100 - bottomFinThirdLineProba) / 101);
  }

  //console.log(`rarity bits : ${NEW_FISH.rarityBits}`);

  let rarityBits = NEW_FISH.rarityBits;
  let fishRarity = null;

  if (rarityBits >= 39) fishRarity = 'mythic';
  else if (rarityBits >= 34) fishRarity = 'rare';
  else if (rarityBits >= 26) fishRarity = 'uncommon';
  else fishRarity = 'common';

  NEW_FISH.rarity = fishRarity;
  
  // PATTERN //////////////////////////////////////////////////////////////////

  previousCells = Object.values(FULL_IMG).filter((e) => (e.isBody || e.isTail || e.isTopFin || e.isBottomFin) && !e.isEye);
  const mainColorProba = fishRarity == 'mythic' ? 50 : fishRarity == 'rare' ? 56 : fishRarity == 'uncommon' ? 64 : 72;
  for (let previousCell of previousCells) {
    let cell = FULL_IMG[getCellKey(previousCell.x_coord, previousCell.y_coord)];
    let rnd = getRandomIntegerBetween(0, 100);
    if (rnd <= mainColorProba) {
      cell.isMainColor = true;
    } else {
      cell.isAccentColor = true;
    }
  }

  // COLORS ///////////////////////////////////////////////////////////////////

  if (fishRarity == 'mythic') {
    // MYTHIC ==============================================================
    NEW_FISH.main_color = `hsl(${getRandomIntegerBetween(30, 330)}, ${getRandomIntegerBetween(60, 80)}%, ${getRandomIntegerBetween(70, 85)}%)`;
    NEW_FISH.accent_color = `black`;
  } else {
    // BRIGHTNESS
    // Low
    let minLowBrightness  = fishRarity == 'rare' ? 10 : fishRarity == 'uncommon' ? 20 : 30;
    let maxLowBrightness  = fishRarity == 'rare' ? 40 : fishRarity == 'uncommon' ? 45 : 50;
    // High
    let minHighBrightness = fishRarity == 'rare' ? 60 : fishRarity == 'uncommon' ? 55 : 50;
    let maxHighBrightness = fishRarity == 'rare' ? 90 : fishRarity == 'uncommon' ? 75 : 60;

    // SATURATION
    // Low
    let minLowSaturation  = fishRarity == 'rare' ? 25 : fishRarity == 'uncommon' ? 20 : 15;
    let maxLowSaturation  = fishRarity == 'rare' ? 50 : fishRarity == 'uncommon' ? 40 : 30;
    // High
    let minHighSaturation = fishRarity == 'rare' ? 70 : fishRarity == 'uncommon' ? 55 : 40;
    let maxHighSaturation = fishRarity == 'rare' ? 90 : fishRarity == 'uncommon' ? 75 : 60;

    let rnd1 = getRandomIntegerBetween(0, 100);
    let rnd2 = getRandomIntegerBetween(0, 100);
    let isMainBright = rnd1 <= 50;
    let isMainSaturated = rnd2 <= 50;
    NEW_FISH.isMainBright = isMainBright;
    NEW_FISH.isMainSaturated = isMainSaturated;
    let mainBrightness = getRandomIntegerBetween(isMainBright ? minHighBrightness : minLowBrightness, isMainBright ? maxHighBrightness : maxLowBrightness);
    let mainSaturation = getRandomIntegerBetween(isMainSaturated ? minHighSaturation : minLowSaturation, isMainSaturated ? maxHighSaturation : 50);
    let accentBrightness = getRandomIntegerBetween(isMainBright ? minLowBrightness : minHighBrightness, isMainBright ? maxLowBrightness : maxHighBrightness);
    let accentSaturation = getRandomIntegerBetween(isMainSaturated ? minLowSaturation : minHighSaturation, isMainSaturated ? maxLowSaturation : maxHighSaturation);
    NEW_FISH.main_color = `hsl(${getRandomIntegerBetween(0, 360)}, ${mainSaturation}%, ${mainBrightness}%)`;
    NEW_FISH.accent_color = `hsl(${getRandomIntegerBetween(0, 360)}, ${accentSaturation}%, ${accentBrightness}%)`;
  }
  
  NEW_FISH.grid = FULL_IMG;

  const fishSignature = {
    grid: Object.values(NEW_FISH.grid).map(cell => ({
      x_coord: cell.x_coord,
      y_coord: cell.y_coord,
      isEye: cell.isEye,
      isBody: cell.isBody,
      isTail: cell.isTail,
      isTopFin: cell.isTopFin,
      isBottomFin: cell.isBottomFin,
      isMainColor: cell.isMainColor,
      isAccentColor: cell.isAccentColor,
      animDelay: cell.animDelay,
    })),
    main_color: NEW_FISH.main_color,
    isMainBright: NEW_FISH.isMainBright,
    isMainSaturated: NEW_FISH.isMainSaturated,
    accent_color: NEW_FISH.accent_color,
    rarityBits: NEW_FISH.rarityBits,
    rarity: NEW_FISH.rarity,
  };

  NEW_FISH.contentId = await generateFishContentId(fishSignature);

  let compressedFish = getCompressedFish(NEW_FISH);

  return getFullFish(compressedFish);
}

// Fish compression

function setBit(mask, index) {
  const byteIndex = Math.floor(index / 8);
  const bitIndex = index % 8;
  mask[byteIndex] |= (1 << bitIndex);
}

function getIndex(x, y) {
  return (y - 1) * 16 + (x - 1);
}

function getXY(index) {
  return {
    x: (index % 16) + 1,
    y: Math.floor(index / 16) + 1
  };
}


function generateMainMask(grid) {
  const mask = new Uint8Array(32);

  for (let cell of Object.values(grid)) {
    if (cell.isMainColor) {
      const index = getIndex(cell.x_coord, cell.y_coord);
      setBit(mask, index);
    }
  }

  return mask;
}

function generateAccentMask(grid) {
  const mask = new Uint8Array(32);

  for (let cell of Object.values(grid)) {
    if (cell.isAccentColor) {
      const index = getIndex(cell.x_coord, cell.y_coord);
      setBit(mask, index);
    }
  }

  return mask;
}

function generateAnimArray(grid) {
  const arr = new Uint8Array(256);

  for (let cell of Object.values(grid)) {
    const index = getIndex(cell.x_coord, cell.y_coord);

    // on normalise : -10 → 0, +10 → 20
    arr[index] = cell.animDelay + 10;
  }

  return arr;
}

function uint8ToBase64(uint8) {
  let binary = '';
  for (let i = 0; i < uint8.length; i++) {
    binary += String.fromCharCode(uint8[i]);
  }
  return btoa(binary);
}

export function getCompressedFish(fullFish) {
  let COMPRESSED_FISH = {
    // instance
    id: fullFish.id, // UUID (ou équivalent si non HTTPS)
    creator: fullFish.creator, // string
    createdAt: fullFish.createdAt, // timestamp (number)
    contentId: fullFish.contentId, // SHA-256 (ou équivalent si non HTTPS) 64char
    isLiked: fullFish.isLiked, // boolean
    name: fullFish.name, // string
    // morphology
    mainMask: uint8ToBase64(generateMainMask(fullFish.grid)), // string base64, décompresse en Uint8Array, remplace "grid"
    accentMask: uint8ToBase64(generateAccentMask(fullFish.grid)), // string base64, décompresse en Uint8Array, remplace "grid"
    animDelayArray: uint8ToBase64(generateAnimArray(fullFish.grid)), // string base64, décompresse en Uint8Array, remplace "grid"
    main_color: fullFish.main_color, // string
    isMainBright: fullFish.isMainBright, // boolean
    isMainSaturated: fullFish.isMainSaturated, // boolean
    accent_color: fullFish.accent_color, // string
    rarityBits: fullFish.rarityBits, // number
    rarity: fullFish.rarity, // string
    eyeIndex: getIndex(fullFish.eyeIndex.x, fullFish.eyeIndex.y), // index du Uint8Array, stock un number au lieu de { x: number, y: number }
  }
  return COMPRESSED_FISH;
}

// DECOMPRESSION

function getBit(mask, index) {
  const byteIndex = Math.floor(index / 8);
  const bitIndex = index % 8;
  return (mask[byteIndex] >> bitIndex) & 1;
}

function base64ToUint8(base64) {
  const binary = atob(base64);
  const uint8 = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {
    uint8[i] = binary.charCodeAt(i);
  }

  return uint8;
}

export function getFullFish(compressedFish) {
  let FULL_FISH = {
    // instance
    id: compressedFish.id, // UUID (ou équivalent si non HTTPS)
    creator: compressedFish.creator, // string
    createdAt: compressedFish.createdAt, // timestamp (number)
    contentId: compressedFish.contentId, // SHA-256 (ou équivalent si non HTTPS) 64char
    isLiked: compressedFish.isLiked, // boolean
    name: compressedFish.name, // string
    // morphology
    grid: {}, // TODO
    main_color: compressedFish.main_color, // string
    isMainBright: compressedFish.isMainBright, // boolean
    isMainSaturated: compressedFish.isMainSaturated, // boolean
    accent_color: compressedFish.accent_color, // string
    rarityBits: compressedFish.rarityBits, // number
    rarity: compressedFish.rarity, // string
    eyeIndex: getXY(compressedFish.eyeIndex), // transforme l'index du Uint8Array en { x: number, y: number }
  }

  // Gestion grille :

  let mainU8int = base64ToUint8(compressedFish.mainMask);
  let accentU8int = base64ToUint8(compressedFish.accentMask);
  let animDelayU8int = base64ToUint8(compressedFish.animDelayArray);

  let x_coord = 0;
  let y_coord = 0;

  // Ligne
  for (let index = 0; index < IMG_Y_SIZE; index++) {
    x_coord = 0;
    y_coord += 1;

    // Colonne
    for (let index = 0; index < IMG_X_SIZE; index++) {
      x_coord += 1;

      let maskIndex = getIndex(x_coord, y_coord);

      FULL_FISH.grid[`${x_coord}-${y_coord}`] = {
        x_coord,
        y_coord,
        isEye: compressedFish.eyeIndex == maskIndex,
        isMainColor: getBit(mainU8int, maskIndex) == 1,
        isAccentColor: getBit(accentU8int, maskIndex) == 1,
        animDelay: animDelayU8int[maskIndex] - 10,
      };
    }
  }

  return FULL_FISH;
}



// DOM RENDERING

function getCellDom(cell, fish) {
  let cellMophCssStr = '';
  if (cell.isMainColor || cell.isAccentColor) cellMophCssStr += ' body';
  if (cell.isEye) cellMophCssStr += ' eye';

  if ((cell.isMainColor || cell.isAccentColor) && cell.x_coord ==  7) cellMophCssStr += ' shadow-left';
  if ((cell.isMainColor || cell.isAccentColor) && cell.y_coord == 12) cellMophCssStr += ' shadow-bottom';
  if ((cell.isMainColor || cell.isAccentColor) && cell.y_coord ==  5) cellMophCssStr += ' shadow-top';

  let cellPatternCssStr = ''
  if (cell.isMainColor) cellPatternCssStr += ' main-color';
  if (cell.isMainColor && !fish.isMainBright) cellPatternCssStr += ' main-dark';
  if (cell.isAccentColor) cellPatternCssStr += ' accent-color';
  if (cell.isAccentColor && fish.isMainBright) cellPatternCssStr += ' accent-dark';
  const cellHtml = `
    <div 
      id="${cell.x_coord}-${cell.y_coord}" 
      class="grid-cell ${cellMophCssStr} ${cellPatternCssStr}"
      style="--anim-delay: ${cell.animDelay};">
    </div>`;
  return cellHtml;
}

export function getFishImgDom(fish) {
  let htmlString = `<div class="fish-img ${fish.rarity}" style="--main-color: ${fish.main_color}; --accent-color: ${fish.accent_color};">`;

  for (let y = 1; y <= 16; y++) {
    for (let x = 1; x <= 16; x++) {
      const cell = fish.grid[getCellKey(x, y)];
      htmlString += getCellDom(cell, fish);
    }
  }

  htmlString += `</div>`;

  return htmlString;
}

export async function initNewFish() {
  setupGrid();
  return await generateNewFishObject();
}