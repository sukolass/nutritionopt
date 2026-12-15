let appStateHistory = [];



let appStateHistoryIndex = -1;



function saveConstraintState() {



  if (appStateHistoryIndex < appStateHistory.length - 1) {



    appStateHistory = appStateHistory.slice(0, appStateHistoryIndex + 1);



  }



  appStateHistory.push({



    foods: JSON.parse(JSON.stringify(appState.foods)),



    constraints: JSON.parse(JSON.stringify(appState.constraints)),



    ratios: JSON.parse(JSON.stringify(appState.ratios))



  });



  if (appStateHistory.length > 20) appStateHistory.shift();



  else appStateHistoryIndex++;



  updateUndoRedoButtons();



}



function undoHistory() {



  if (appStateHistoryIndex > 0) {



    appStateHistoryIndex--;



    const state = appStateHistory[appStateHistoryIndex];



    appState.foods = JSON.parse(JSON.stringify(state.foods));



    appState.constraints = JSON.parse(JSON.stringify(state.constraints));



    appState.ratios = JSON.parse(JSON.stringify(state.ratios));



    renderFoodsTable();



    renderConstraints();



    updateUndoRedoButtons();



    saveState();



  }



}



function redoHistory() {



  if (appStateHistoryIndex < appStateHistory.length - 1) {



    appStateHistoryIndex++;



    const state = appStateHistory[appStateHistoryIndex];



    appState.foods = JSON.parse(JSON.stringify(state.foods));



    appState.constraints = JSON.parse(JSON.stringify(state.constraints));



    appState.ratios = JSON.parse(JSON.stringify(state.ratios));



    renderFoodsTable();



    renderConstraints();



    updateUndoRedoButtons();



    saveState();



  }



}



function updateUndoRedoButtons() {



  const undoBtn = document.getElementById('btn-foods-undo');



  const redoBtn = document.getElementById('btn-foods-redo');



  if (undoBtn) undoBtn.disabled = appStateHistoryIndex <= 0;



  if (redoBtn) redoBtn.disabled = appStateHistoryIndex >= appStateHistory.length - 1;



}



const SUPPLEMENT_PREPARATION_IDS = new Set([
  'zink_bisglycinat_1_tablette',
  'selen_komplex_1_tablette',
  'vitamin_e_tropfen',
  'mivolis_omega_3_1000_kapsel',
  'algenoel_omega_3_epa_dha_vegan',
  'calciumcitrat_pulver_vegan_21_ca',
  'vegan_basis_kombi_b12_d3_jod_b2_b5_1_stueck',
  'eierschalenpulver',
  'neu_spirulina_getrocknet'
]);

function isSupplementPreparation(food) {
  const id = food.id || (window.NutritionOptCore ? window.NutritionOptCore.slugifyFoodId(food.lebensmittel) : '');
  if (SUPPLEMENT_PREPARATION_IDS.has(id)) return true;
  return /tablette|kapsel|tropfen|bisglycinat|citrat|kombi|präparat|praeparat|eierschalenpulver|spirulina/i.test(food.lebensmittel || '');
}

function enableAllFoods() {
  saveConstraintState();
  let changed = false;
  appState.foods.forEach(f => {
    if (!f.enabled) {
      f.enabled = true;
      changed = true;
    }
  });
  if (changed) {
    saveConstraintState();
    renderFoodsTable();
    saveState();
  } else {
    appStateHistory.pop();
    appStateHistoryIndex--;
    updateUndoRedoButtons();
  }
}

function enableAllExceptSupplements() {
  saveConstraintState();
  let changed = false;
  appState.foods.forEach(f => {
    const target = !isSupplementPreparation(f);
    if (!!f.enabled !== target) {
      f.enabled = target;
      changed = true;
    }
  });
  if (changed) {
    saveConstraintState();
    renderFoodsTable();
    saveState();
  } else {
    appStateHistory.pop();
    appStateHistoryIndex--;
    updateUndoRedoButtons();
  }
}

function disableAllFoodMin() {



  saveConstraintState();



  let changed = false;



  appState.foods.forEach(f => {



    if (f.min_qty > 0) {



      f.min_qty = 0;



      changed = true;



    }



  });



  if (changed) { saveConstraintState(); renderFoodsTable(); saveState(); } else { appStateHistory.pop(); appStateHistoryIndex--; }



}



function disableAllFoodMax() {



  saveConstraintState();



  let changed = false;



  appState.foods.forEach(f => {



    if (f.max_qty !== undefined) {



      delete f.max_qty;



      changed = true;



    }



  });



  if (changed) { saveConstraintState(); renderFoodsTable(); saveState(); } else { appStateHistory.pop(); appStateHistoryIndex--; }



}



let appState = {



  foods: [],



  constraints: {},



  ratios: {},



  deletedFoods: [],



  manualModeActive: false,



  manualQuantities: {},



  manualOrder: null,



  history: { undo: [], redo: [] }



};



function initApp() {



  try {



    const savedState = localStorage.getItem('stiglerState');



    if (savedState) {



      appState = JSON.parse(savedState);



      // Merge new foods from defaultFoods...



      if (!appState.deletedFoods) appState.deletedFoods = [];



      // Special Migration: Vitamin E rename and update



      const migrateVitE = (f) => {



        if (f.lebensmittel === "Vitamin E (2 Tropfen)" || f.lebensmittel === "Vitamin E Tropfen") {



          f.lebensmittel = "Vitamin E Tropfen";



          f.preis_pro_100g_cent = 1.25;



          f.vitamin_e_ug = 13400;



          f.wasser_g = 0;



        }



      };



      appState.foods.forEach(migrateVitE);



      if (appState.deletedFoods) appState.deletedFoods.forEach(migrateVitE);



      migrateAppStateToV2(appState);



      const existingNames = new Set([



        ...appState.foods.map(f => f.lebensmittel),



        ...appState.deletedFoods.map(f => f.lebensmittel)



      ]);



      



      defaultFoods.forEach(df => {



        if (!existingNames.has(df.lebensmittel)) {



          appState.foods.push(JSON.parse(JSON.stringify(df)));



        } else {



          // Also ensure existing foods get new parameters (like wasser_g)



          const existing = appState.foods.find(f => f.lebensmittel === df.lebensmittel);



          if (existing) {



            for (let key in df) {



              if (!(key in existing)) existing[key] = df[key];



            }



          }



        }



      });



      // Merge missing ratios and constraints from data.js updates



      if (!appState.ratios) appState.ratios = {};



      for (let key in defaultRatios) {



        if (!(key in appState.ratios)) {



          appState.ratios[key] = JSON.parse(JSON.stringify(defaultRatios[key]));



        } else {



          // Special Migration: Force update fat ratios if they are outdated



          if (key === 'fat_percent_min' || key === 'fat_percent_max') {



            appState.ratios[key].label = defaultRatios[key].label; // Sync label for grouping



            // Only force value if it's the old 30% default or if max was missing



            if (key === 'fat_percent_min' && appState.ratios[key].value === 30) {



              appState.ratios[key].value = 20;



            }



          }



        }



      }



      if (!appState.constraints) appState.constraints = {};



      for (let key in defaultConstraints) {



        if (!(key in appState.constraints)) {



          appState.constraints[key] = JSON.parse(JSON.stringify(defaultConstraints[key]));



        }



      }



    } else if (window.INITIAL_APP_STATE) {



      appState = JSON.parse(JSON.stringify(window.INITIAL_APP_STATE));



      



      // Ensure missing structure properties exist



      if (!appState.deletedFoods) appState.deletedFoods = [];



      if (!appState.manualModeActive) appState.manualModeActive = false;



      if (!appState.manualQuantities) appState.manualQuantities = {};



      if (!appState.history) appState.history = { undo: [], redo: [] };



    } else {



      appState.foods = JSON.parse(JSON.stringify(defaultFoods));



      appState.constraints = JSON.parse(JSON.stringify(defaultConstraints));



      appState.ratios = JSON.parse(JSON.stringify(defaultRatios));



      appState.deletedFoods = [];



      appState.manualModeActive = false;



      appState.manualQuantities = {};



      appState.history = { undo: [], redo: [] };



    }



    



    if (!appState.manualQuantities) appState.manualQuantities = {};



    if (!appState.history) appState.history = { undo: [], redo: [] };



    // Default sorting: Database alphabetical



    appState.foods.sort((a,b) => a.lebensmittel.localeCompare(b.lebensmittel));



    renderFoodsTable();



    renderTrash();



    renderConstraints();



    setupEventListeners();



    saveConstraintState();



    syncKcalSliders();



    if (typeof renderTiersTab === 'function') renderTiersTab(currentTierView);



    if (typeof loadFromURL === 'function' && window.location.hash && window.location.hash.startsWith('#plan=')) {
      loadFromURL(window.location.hash, { autoSolve: true });
    }



  } catch (e) {



    console.error("Initialization Error:", e);



    alert("Kritischer Fehler beim Starten der App: " + e.message + "\nDetails im Log. Bitte Seite neu laden oder Reset nutzen.");



  }



}



function saveState() {



  localStorage.setItem('stiglerState', JSON.stringify(appState));



}



function toggleAllNewFoods() {
  if (appStateHistoryIndex < 0) saveConstraintState();
  const newFoods = appState.foods.filter(f => f.is_new || (f.lebensmittel && f.lebensmittel.startsWith('[NEU]')));
  if (newFoods.length === 0) return;
  const anyEnabled = newFoods.some(f => f.enabled);
  const targetState = !anyEnabled;
  newFoods.forEach(f => f.enabled = targetState);
  saveConstraintState();
  saveState();
  renderFoodsTable();
}



function deleteAllNewFoods() {



  const newFoods = appState.foods.filter(f => f.is_new || (f.lebensmittel && f.lebensmittel.startsWith('[NEU]')));



  if (newFoods.length === 0) {



    alert("Keine neuen Lebensmittel zum Löschen vorhanden.");



    return;



  }



  if (!confirm(`Möchtest du wirklich alle ${newFoods.length} neu hinzugefügten [NEU] Lebensmittel in den Papierkorb verschieben?\n\n(Du kannst dies jederzeit mit Strg+Z rückgängig machen oder sie im Tab Papierkorb wiederherstellen).`)) {



    return;



  }



  saveConstraintState();



  const kept = [];



  appState.foods.forEach(f => {



    if (f.is_new || (f.lebensmittel && f.lebensmittel.startsWith('[NEU]'))) {



      appState.deletedFoods.push(f);



    } else {



      kept.push(f);



    }



  });



  appState.foods = kept;



  saveState();



  renderFoodsTable();



  renderTrash();



}



function renderFoodsTable() {



  const tbody = document.getElementById('foods-tbody');



  const thead = document.getElementById('foods-thead');



  



  thead.innerHTML = `



    <tr>



      <th class="col-sticky">Aktiv</th>



      <th class="col-sticky">Lebensmittel</th>



      <th>Preis (Cent)</th>



      <th>Mindestmenge</th>



      <th>Höchstmenge</th>



      <th><button class="btn btn-sm btn-danger" id="btn-delete-selected">🗑️</button></th>



      ${keysConfig.map(k => `<th>${k.label} (${k.unit})</th>`).join('')}



    </tr>



  `;



  



  tbody.innerHTML = '';



  const searchInput = document.getElementById('food-search-input');



  const searchFilter = (searchInput?.value || '').toLowerCase().trim();



  const categoryFilter = document.getElementById('food-filter-select')?.value || 'all';



  let visibleCount = 0;



  appState.foods.forEach((food, index) => {



    const isNew = food.is_new || (food.lebensmittel && food.lebensmittel.startsWith('[NEU]'));



    // Search filter



    if (searchFilter && !food.lebensmittel.toLowerCase().includes(searchFilter)) {



      return;



    }



    // Category filter



    if (categoryFilter === 'new' && !isNew) return;



    if (categoryFilter === 'original' && isNew) return;



    if (categoryFilter === 'active' && !food.enabled) return;



    visibleCount++;



    const tr = document.createElement('tr');



    if (!food.enabled) tr.style.opacity = '0.5';



    



    tr.innerHTML = `



      <td class="col-sticky">



        <label class="toggle">



          <input type="checkbox" onchange="toggleFood(${index}, this.checked)" ${food.enabled ? 'checked' : ''}>



          <span class="toggle-slider"></span>



        </label>



      </td>



      <td class="col-sticky name-cell">



        <div style="display:flex; align-items:center; gap:6px;">



          ${isNew ? '<span style="background:rgba(46,204,113,0.18); color:#2ecc71; border:1px solid #2ecc71; font-size:0.65rem; font-weight:700; padding:1px 5px; border-radius:4px; text-transform:uppercase; letter-spacing:0.5px; flex-shrink:0;">NEU</span>' : ''}



          ${(() => { const warns = getSuspiciousNutrientWarnings(food); return warns.length ? '<span class="warn-badge-zero" title="' + warns.join(' | ').replace(/"/g, '&quot;') + '">⚠️</span>' : ''; })()}



          <input type="text" value="${food.lebensmittel}" onchange="updateFood(${index}, 'lebensmittel', this.value)" style="flex:1;">



        </div>



      </td>



      <td class="price-cell">



        <div style="display:flex; align-items:center; gap:4px;">



          <input type="number" step="0.1" value="${food.preis_pro_100g_cent || 0}" onchange="updateFood(${index}, 'preis_pro_100g_cent', parseFloat(this.value))">



          <small style="color:var(--text3); white-space:nowrap;">/ ${getFoodUnit(food.lebensmittel) === 'g' ? '100g' : getFoodUnit(food.lebensmittel)}</small>



        </div>



      </td>



      <td>



        <div style="display:flex; align-items:center; gap:4px;">



          <input type="number" step="0.1" value="${food.min_qty || 0}" onchange="updateFood(${index}, 'min_qty', parseFloat(this.value))">



          <small style="color:var(--text3);">${getFoodUnit(food.lebensmittel) === 'g' ? 'x 100g' : getFoodUnit(food.lebensmittel)}</small>



        </div>



      </td>



      <td>



        <div style="display:flex; align-items:center; gap:4px;">



          <input type="number" step="0.1" value="${food.max_qty !== undefined ? food.max_qty : 10}" onchange="updateFood(${index}, 'max_qty', parseFloat(this.value))">



          <small style="color:var(--text3);">${getFoodUnit(food.lebensmittel) === 'g' ? 'x 100g' : getFoodUnit(food.lebensmittel)}</small>



        </div>



      </td>



      <td><button class="btn btn-sm btn-danger" onclick="deleteFood(${index})">✕</button></td>



      ${keysConfig.map(k => `



        <td><input type="number" step="0.001" value="${food[k.key] || 0}" onchange="updateFood(${index}, '${k.key}', parseFloat(this.value))"></td>



      `).join('')}



    `;



    tbody.appendChild(tr);



  });



  const badge = document.getElementById('food-count-badge');
  if (badge) {
    badge.textContent = `(${visibleCount} von ${appState.foods.length} sichtbar)`;
  }
  updateUndoRedoButtons();
}

function updateFood(index, key, value) {



  saveConstraintState();



  appState.foods[index][key] = value;



  saveState();



}



function toggleFood(index, checked) {



  appState.foods[index].enabled = checked;



  saveState();



  renderFoodsTable();



}



function deleteFood(index) {
  saveConstraintState();



  const food = appState.foods.splice(index, 1)[0];



  appState.deletedFoods.push(food);



  saveState();



  renderFoodsTable();



  renderTrash();



}



function renderTrash() {



  const trashContent = document.getElementById('trash-content');



  trashContent.innerHTML = '';



  



  if (appState.deletedFoods.length === 0) {



    trashContent.innerHTML = '<div class="trash-empty">Der Papierkorb ist leer</div>';



    return;



  }



  



  appState.deletedFoods.forEach((food, index) => {



    const div = document.createElement('div');



    div.className = 'trash-item';



    div.innerHTML = `



      <span class="name">${food.lebensmittel}</span>



      <button class="btn btn-secondary btn-sm" onclick="restoreFood(${index})">↺ Wiederherstellen</button>



    `;



    trashContent.appendChild(div);



  });



}



function restoreFood(index) {



  const food = appState.deletedFoods.splice(index, 1)[0];



  appState.foods.push(food);



  saveState();



  renderFoodsTable();



  renderTrash();



}



function renderConstraints() {



  const container = document.getElementById('constraints-container');



  container.innerHTML = '';



  



  const addConstraintSection = (title, items, type) => {



    const sec = document.createElement('div');



    sec.className = 'constraint-section';



    sec.textContent = title;



    container.appendChild(sec);



    



    for (let key in items) {



      const c = items[key];



      const card = document.createElement('div');



      card.className = `constraint-card ${!c.enabled ? 'disabled' : ''}`;



      



      card.innerHTML = `



        <div class="constraint-card-header">



          <h4>${c.label}</h4>



          <label class="toggle">



            <input type="checkbox" onchange="toggleConstraint('${type}', '${key}', this.checked)" ${c.enabled ? 'checked' : ''}>



            <span class="toggle-slider"></span>



          </label>



        </div>



        <div class="constraint-values" style="display: flex; justify-content: space-between; align-items: center; margin-top: 10px;">



          <div>



            <label>Wert: </label>



            <input type="number" step="0.01" value="${c.value}" onchange="updateConstraintValue('${type}', '${key}', parseFloat(this.value))" style="width:70px;">



            <span class="constraint-unit">${c.unit}</span>



          </div>



          <div>



            <label>Prio: </label>



            <select onchange="updateConstraintPriority('${type}', '${key}', parseInt(this.value))" style="background:var(--bg3); color:var(--text1); border:1px solid var(--border); border-radius:4px; padding:2px;">



              <option value="1" ${c.priority === 1 ? 'selected' : ''}>1 (Kritisch)</option>



              <option value="2" ${c.priority === 2 ? 'selected' : ''}>2 (Hoch)</option>



              <option value="3" ${c.priority === 3 ? 'selected' : ''}>3 (Mittel)</option>



              <option value="4" ${c.priority === 4 ? 'selected' : ''}>4 (Niedrig)</option>



              <option value="5" ${c.priority === 5 ? 'selected' : ''}>5 (Optional)</option>



            </select>



          </div>



        </div>



      `;



      container.appendChild(card);



    }



  };



  



  addConstraintSection('Verhältnisse & Komplexe Regeln', appState.ratios, 'ratios');



  addConstraintSection('Nährstoff Min/Max Vorgaben', appState.constraints, 'constraints');



}



function updateConstraintValue(type, key, value) {



  saveConstraintState();



  appState[type][key].value = value;



  syncConstraints(type, key);



  saveConstraintState();



  saveState();



}



function syncConstraints(type, key) {



  // 1. Proportional Amino Acid Scaling



  if (type === 'constraints' && key === 'protein_min') {



    const protMin = appState.constraints.protein_min.value;



    const ratioLysin = 2310 / 115;



    const ratioMethionin = 1155 / 115;



    const ratioLeucin = 3000 / 115;



    



    if (appState.constraints.lysin_min) appState.constraints.lysin_min.value = Math.round(protMin * ratioLysin);



    if (appState.constraints.methionin_min) appState.constraints.methionin_min.value = Math.round(protMin * ratioMethionin);



    if (appState.constraints.leucin_min) appState.constraints.leucin_min.value = Math.round(protMin * ratioLeucin);



    



    renderConstraints();



  }



  // 2. Vitamin B3 Dependency



  if (type === 'constraints' && key === 'niacin_min') {



    const enabled = appState.constraints.niacin_min.enabled;



    if (!enabled && appState.ratios.vit_b3_kcal_min) {



      appState.ratios.vit_b3_kcal_min.enabled = false;



    }



    renderConstraints();



  }



}



function toggleConstraint(type, key, checked) {



  saveConstraintState();



  appState[type][key].enabled = checked;



  syncConstraints(type, key);



  saveConstraintState();



  saveState();



  renderConstraints();



}



function updateConstraintPriority(type, key, value) {
  appState[type][key].priority = value;
  saveState();
}

// === V2 MIGRATION, WARNINGS, PRESETS, URL SHARE & TIERS TAB ===

const SUSPICIOUS_DAIRY_EGG_RE = /quark|käse|milch|joghurt|skyr|kefir|molke|whey|mozzarella|feta|ricotta|parmesan|gouda|emmental|cheddar|\bei\b|vollei|eiklar|eierschale/i;
const SUSPICIOUS_NO_O6_FAT_RE = /kokos|butter|mct/i;
const V2_FULL_REPAIR_NAMES = new Set([
  'Sonnenblumenkerne',
  '[NEU] Kichererbsen getrocknet',
  '[NEU] Haselnüsse roh',
  '[NEU] Pistazien ungesalzen'
]);

function getSuspiciousNutrientWarnings(food) {
  if (!food) return [];
  const warns = [];
  const p = Number(food.eiweiss_g) || 0;
  const f = Number(food.fett_g) || 0;
  const uric = Number(food.harnsaeure_aequiv_mg) || 0;
  const o6 = Number(food.o6) || 0;
  if (p >= 5 && uric === 0 && !SUSPICIOUS_DAIRY_EGG_RE.test(food.lebensmittel || '')) {
    warns.push('Harnsäure = 0 mg trotz >= 5 g Eiweiß');
  }
  if (f >= 5 && o6 === 0 && !SUSPICIOUS_NO_O6_FAT_RE.test(food.lebensmittel || '')) {
    warns.push('Omega-6 = 0 g trotz >= 5 g Fett');
  }
  return warns;
}

function migrateAppStateToV2(state) {
  if (!state) return;
  const slugify = window.NutritionOptCore
    ? window.NutritionOptCore.slugifyFoodId
    : (n => String(n || '').toLowerCase().replace(/[^a-z0-9]+/g, '_'));

  const refFoods = (window.INITIAL_APP_STATE && Array.isArray(window.INITIAL_APP_STATE.foods))
    ? window.INITIAL_APP_STATE.foods
    : (Array.isArray(defaultFoods) ? defaultFoods : []);
  const byId = {};
  const byName = {};
  refFoods.forEach(rf => {
    if (rf.id) byId[rf.id] = rf;
    if (rf.lebensmittel) byName[rf.lebensmittel] = rf;
  });

  if (window.NutritionOptCore) {
    window.NutritionOptCore.ensureFoodIds(state.foods || []);
    window.NutritionOptCore.ensureFoodIds(state.deletedFoods || []);
  } else {
    [...(state.foods || []), ...(state.deletedFoods || [])].forEach(f => {
      if (!f.id) f.id = slugify(f.lebensmittel);
    });
  }

  if ((state.dataVersion || 1) < 3) {
    const repairList = [...(state.foods || []), ...(state.deletedFoods || [])];
    repairList.forEach(f => {
      const ref = byId[f.id] || byName[f.lebensmittel];
      if (!ref) return;
      if (V2_FULL_REPAIR_NAMES.has(f.lebensmittel)) {
        Object.keys(ref).forEach(k => {
          if (!['enabled', 'min_qty', 'max_qty', 'id', 'lebensmittel'].includes(k)) {
            f[k] = ref[k];
          }
        });
      } else {
        ['harnsaeure_aequiv_mg', 'selen_ug', 'o6', 'vitamin_b12_ug', 'vitamin_d_ug', 'vitamin_b2_ug'].forEach(k => {
          if (ref[k] !== undefined) f[k] = ref[k];
        });
      }
      if (ref.id) f.id = ref.id;
    });
    state.dataVersion = 3;
  }
}

const CLASSIC_BASE_RULES = {
  magerquark: [2.5, 5.5],
  beerenmischung: [1.0, 1.0],
  haferflocken: [0.0, 1.2],
  walnuesse: [0.0, 0.45],
  erdnussmus: [0.0, 0.45],
  leinoel: [0.05, 0.12],
  neu_flohsamenschalen: [0.0, 0.10],
  dmbio_paranuss: [0.04, 0.04],
  hefeflocken: [0.04, 0.12],
  kikkoman_sojasauce: [0.05, 0.05],
  geraeuchertes_paprikapulver: [0.02, 0.02],
  olivenoel: [0.05, 0.40],
  tomatenmark: [0.20, 0.30],
  zwiebeln_gegart: [0.40, 0.50],
  sonnenblumenkerne: [0.05, 0.20],
  huehnerei_vollei: [0.60, 1.80],
  dorschleber_roh: [0.15, 0.18],
  zitronensaft: [0.25, 0.25],
  eierschalenpulver: [0.0, 0.01],
  jodiertes_salz: [0.02, 0.045],
  dessauer_leitungswasser: [25.0, 40.0]
};

const VEGAN_BASE_RULES = {
  haferflocken: [0.40, 1.2],
  beerenmischung: [1.0, 1.0],
  neu_kakaopulver_schwach_entoelt: [0.05, 0.05],
  leinoel: [0.05, 0.12],
  neu_flohsamenschalen: [0.0, 0.10],
  walnuesse: [0.0, 0.45],
  erdnussmus: [0.0, 0.45],
  dmbio_paranuss: [0.04, 0.04],
  reisprotein_isolat_80: [0.20, 0.50],
  weizengluten_seitan_fix: [0.25, 0.85],
  hefeflocken: [0.04, 0.06],
  kikkoman_sojasauce: [0.05, 0.05],
  geraeuchertes_paprikapulver: [0.02, 0.02],
  olivenoel: [0.0, 0.40],
  tomatenmark: [0.20, 0.30],
  zwiebeln_gegart: [0.40, 0.50],
  karotte_gekocht: [0.50, 0.80],
  sonnenblumenkerne: [0.05, 0.20],
  neu_kuerbiskerne: [0.0, 0.50],
  algenoel_omega_3_epa_dha_vegan: [0.005, 0.012],
  calciumcitrat_pulver_vegan_21_ca: [0.0, 0.05],
  vegan_basis_kombi_b12_d3_jod_b2_b5_1_stueck: [1, 1],
  zitronensaft: [0.15, 0.25],
  jodiertes_salz: [0.02, 0.045],
  dessauer_leitungswasser: [25.0, 40.0],
  glasnudeln_trocken: [0.0, 1.5],
  vitamin_e_tropfen: [0.0, 1.0]
};

const NUTRITION_PRESETS = {
  planA1: {
    label: 'Plan A1: Minced Soy Pasta (1/3)',
    rules: {
      ...CLASSIC_BASE_RULES,
      vantastic_minced_soy_sojagranulat: [1.0, 1.0],
      teigwaren_spaghetti_allgemein_trocken: [0.0, 2.8],
      glasnudeln_trocken: [0.0, 1.5],
      paprikaschoten_tk: [0.50, 0.80]
    }
  },
  planA2: {
    label: 'Plan A2: Minced Soy Kartoffel-Weißkohl (1/3)',
    rules: {
      ...CLASSIC_BASE_RULES,
      vantastic_minced_soy_sojagranulat: [1.0, 1.0],
      kartoffeln_ungeschaelt_gekocht: [1.5, 6.0],
      reis: [0.0, 2.5],
      glasnudeln_trocken: [0.0, 1.5],
      karotte_gekocht: [0.50, 1.0],
      neu_weisskohl_roh: [0.60, 1.2]
    }
  },
  planA3: {
    label: 'Plan A3: Kraut-Hack-Pfanne (Weißkohl + Soy)',
    rules: {
      ...CLASSIC_BASE_RULES,
      vantastic_minced_soy_sojagranulat: [1.0, 1.0],
      neu_weisskohl_roh: [2.0, 3.5],
      reis: [0.0, 2.8],
      glasnudeln_trocken: [0.0, 1.5],
      senfpulver_senfsaat_gemahlen: [0.01, 0.01]
    }
  },
  planB: {
    label: 'Plan B: Brokkoli-Grünkohl-Bohnen (1/3)',
    rules: {
      ...CLASSIC_BASE_RULES,
      olivenoel: [0.0, 0.40],
      huehnerei_vollei: [1.20, 2.40],
      weisse_bohnen_getrocknet: [1.0, 1.25],
      brokkoli_tiefgefroren: [0.80, 1.20],
      gruenkohl_tk: [0.60, 0.90],
      senfpulver_senfsaat_gemahlen: [0.01, 0.01],
      reis: [0.0, 2.8],
      glasnudeln_trocken: [0.0, 1.5]
    }
  },
  veganA1: {
    label: 'Vegan A1: Porridge + Soy-Seitan Pasta-Spinat (1/3)',
    rules: {
      ...VEGAN_BASE_RULES,
      vantastic_minced_soy_sojagranulat: [0.70, 1.0],
      paprikaschoten_tk: [0.50, 0.80],
      spinat_tiefgefroren: [0.50, 1.20],
      teigwaren_spaghetti_allgemein_trocken: [0.0, 2.8]
    }
  },
  veganA2: {
    label: 'Vegan A2: Porridge + Soy-Seitan Kartoffel-Weißkohl (1/3)',
    rules: {
      ...VEGAN_BASE_RULES,
      vantastic_minced_soy_sojagranulat: [0.70, 1.0],
      kartoffeln_ungeschaelt_gekocht: [1.5, 6.0],
      reis: [0.0, 2.5],
      neu_weisskohl_roh: [0.60, 1.2]
    }
  },
  veganB: {
    label: 'Vegan B: Porridge + Brokkoli-Bohnen-Tofu (1/3)',
    rules: {
      ...VEGAN_BASE_RULES,
      kartoffeln_ungeschaelt_gekocht: [0.0, 5.0],
      weisse_bohnen_getrocknet: [0.80, 1.25],
      rewe_naturtofu: [0.50, 1.50],
      brokkoli_tiefgefroren: [0.80, 1.20],
      gruenkohl_tk: [0.60, 0.90],
      senfpulver_senfsaat_gemahlen: [0.01, 0.01],
      reis: [0.0, 2.8]
    }
  }
};

function syncKcalSliders(explicitKcal) {
  const kcal = Math.round(
    explicitKcal !== undefined
      ? explicitKcal
      : (appState.constraints && appState.constraints.energy_min ? appState.constraints.energy_min.value : 1800)
  );
  const clamped = Math.min(3000, Math.max(1500, kcal));
  ['constraints', 'results'].forEach(suffix => {
    const slider = document.getElementById('kcal-slider-' + suffix);
    const disp = document.getElementById('kcal-display-' + suffix);
    if (slider) slider.value = clamped;
    if (disp) disp.textContent = kcal + ' kcal';
  });
}

function setTargetCalories(kcal, { save = true, render = true } = {}) {
  const k = Number(kcal);
  if (!Number.isFinite(k) || k <= 0) return;
  if (appState.constraints.energy_min) {
    appState.constraints.energy_min.enabled = true;
    appState.constraints.energy_min.value = k;
  }
  if (appState.constraints.energy_max) {
    appState.constraints.energy_max.enabled = true;
    appState.constraints.energy_max.value = k + 20;
  }
  syncKcalSliders(k);
  if (render) renderConstraints();
  if (save) saveState();
}

function applyNutritionPreset(presetId, targetKcal) {
  const kcal = Number(targetKcal) || (appState.constraints.energy_min ? appState.constraints.energy_min.value : 1800) || 1800;
  const resolvedPresetId = presetId === 'planA' ? 'planA1' : (presetId === 'veganA' ? 'veganA1' : presetId);
  if (resolvedPresetId === 'open') {
    const baseFoods = (window.INITIAL_APP_STATE && window.INITIAL_APP_STATE.foods) || [];
    const baseByName = {};
    baseFoods.forEach(f => { baseByName[f.lebensmittel] = f; });
    appState.foods.forEach(f => {
      const bf = baseByName[f.lebensmittel];
      f.enabled = bf ? !!bf.enabled : true;
      f.min_qty = 0;
      f.max_qty = bf && typeof bf.max_qty === 'number' ? bf.max_qty : 100;
    });
    setTargetCalories(kcal, { save: false, render: false });
  } else if (NUTRITION_PRESETS[resolvedPresetId]) {
    const rules = NUTRITION_PRESETS[resolvedPresetId].rules;
    const slugify = window.NutritionOptCore ? window.NutritionOptCore.slugifyFoodId : (x => x);
    appState.foods.forEach(f => {
      const id = f.id || slugify(f.lebensmittel);
      if (rules[id]) {
        f.enabled = true;
        f.min_qty = rules[id][0];
        f.max_qty = rules[id][1];
      } else {
        f.enabled = false;
        f.min_qty = 0;
        f.max_qty = 0;
      }
    });
    const c = appState.constraints;
    const r = appState.ratios;
    c.protein_min.enabled = true; c.protein_min.value = 115;
    c.sugar_max.enabled = true; c.sugar_max.value = 45;
    c.vit_d_min.enabled = true; c.vit_d_min.value = 15;
    c.epa_dha_min.enabled = true; c.epa_dha_min.value = 0.30;
    c.selen_min.enabled = true; c.selen_min.value = 70;
    c.zink_min.enabled = true; c.zink_min.value = 12000;
    c.uric_acid_max.enabled = true; c.uric_acid_max.value = 500;
    r.fat_percent_max.enabled = true; r.fat_percent_max.value = 35;
    r.vit_b3_kcal_min.enabled = true; r.vit_b3_kcal_min.value = 5.0;
    r.ph_ca_max.enabled = false;
    r.zn_cu_min.enabled = false;
    r.k_na_min.enabled = false;
    setTargetCalories(kcal, { save: false, render: false });
  } else {
    return false;
  }
  saveState();
  renderFoodsTable();
  renderConstraints();
  syncKcalSliders(kcal);
  return true;
}

function encodeBase64UrlUtf8(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  bytes.forEach(b => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeBase64UrlUtf8(b64u) {
  let b64 = b64u.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4) b64 += '=';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

function exportShareURL() {
  const slugify = window.NutritionOptCore ? window.NutritionOptCore.slugifyFoodId : (x => x);
  const cDiff = {};
  Object.keys(appState.constraints || {}).forEach(k => {
    const cur = appState.constraints[k];
    const def = defaultConstraints[k];
    if (!def || cur.enabled !== def.enabled || cur.value !== def.value) {
      cDiff[k] = [cur.enabled ? 1 : 0, cur.value];
    }
  });
  const rDiff = {};
  Object.keys(appState.ratios || {}).forEach(k => {
    const cur = appState.ratios[k];
    const def = defaultRatios[k];
    if (!def || cur.enabled !== def.enabled || cur.value !== def.value) {
      rDiff[k] = [cur.enabled ? 1 : 0, cur.value];
    }
  });
  const payload = {
    v: 2,
    c: cDiff,
    r: rDiff,
    f: (appState.foods || []).filter(f => f.enabled).map(f => [
      f.id || slugify(f.lebensmittel),
      Number(f.min_qty) || 0,
      Number(f.max_qty) || 0
    ])
  };
  const encoded = encodeBase64UrlUtf8(JSON.stringify(payload));
  const baseUrl = window.location.href.split('#')[0];
  return baseUrl + '#plan=' + encoded;
}

function loadFromURL(hashOrUrl, { autoSolve = true } = {}) {
  try {
    const rawStr = hashOrUrl || window.location.hash || '';
    const idx = rawStr.indexOf('#plan=');
    if (idx === -1) return false;
    const token = rawStr.slice(idx + 6).trim();
    if (!token) return false;
    const payload = JSON.parse(decodeBase64UrlUtf8(token));
    if (!payload || !Array.isArray(payload.f)) return false;

    // Reset constraints & ratios to defaults, then apply diffs
    for (const k in defaultConstraints) {
      if (appState.constraints[k]) {
        appState.constraints[k].enabled = defaultConstraints[k].enabled;
        appState.constraints[k].value = defaultConstraints[k].value;
      }
    }
    if (payload.c) {
      Object.keys(payload.c).forEach(k => {
        if (appState.constraints[k]) {
          appState.constraints[k].enabled = !!payload.c[k][0];
          appState.constraints[k].value = Number(payload.c[k][1]);
        }
      });
    }
    for (const k in defaultRatios) {
      if (appState.ratios[k]) {
        appState.ratios[k].enabled = defaultRatios[k].enabled;
        appState.ratios[k].value = defaultRatios[k].value;
      }
    }
    if (payload.r) {
      Object.keys(payload.r).forEach(k => {
        if (appState.ratios[k]) {
          appState.ratios[k].enabled = !!payload.r[k][0];
          appState.ratios[k].value = Number(payload.r[k][1]);
        }
      });
    }

    const activeMap = {};
    payload.f.forEach(entry => { activeMap[entry[0]] = [Number(entry[1]), Number(entry[2])]; });
    const slugify = window.NutritionOptCore ? window.NutritionOptCore.slugifyFoodId : (x => x);
    appState.foods.forEach(f => {
      const id = f.id || slugify(f.lebensmittel);
      if (activeMap[id]) {
        f.enabled = true;
        f.min_qty = activeMap[id][0];
        f.max_qty = activeMap[id][1];
      } else {
        f.enabled = false;
        f.min_qty = 0;
        f.max_qty = 0;
      }
    });

    saveState();
    renderFoodsTable();
    renderConstraints();
    syncKcalSliders();
    if (autoSolve && typeof runOptimization === 'function') {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      const resBtn = document.querySelector('.tab-btn[data-tab="results"]');
      const resPanel = document.getElementById('tab-results');
      if (resBtn) resBtn.classList.add('active');
      if (resPanel) resPanel.classList.add('active');
      runOptimization();
    }
    return true;
  } catch (e) {
    console.warn('Fehler beim Laden des URL-Plans:', e);
    return false;
  }
}

let currentTierView = 'rotation';
let currentTierDiet = 'classic';

function renderTiersTab(viewMode, dietMode) {
  if (viewMode) currentTierView = viewMode;
  if (dietMode) currentTierDiet = dietMode;
  const banner = document.getElementById('tiers-summary-banner');
  const container = document.getElementById('tiers-content');
  if (!container || !banner) return;

  const isVegan = currentTierDiet === 'vegan';
  const dataset = isVegan ? window.TIERS_VEGAN_1500_3000 : window.TIERS_1500_3000;
  if (!dataset || !Array.isArray(dataset.tiers)) {
    container.innerHTML = '<div style="padding:1rem;color:var(--text2);">Keine Stufendaten geladen (`tiers_data.js`).</div>';
    return;
  }

  if (isVegan && currentTierView === 'planA3') {
    currentTierView = 'rotation';
  }

  document.querySelectorAll('.tier-diet-btn').forEach(btn => {
    const isAct = btn.dataset.tierDiet === currentTierDiet;
    btn.classList.toggle('active', isAct);
    btn.classList.toggle('btn-accent', isAct);
    btn.classList.toggle('btn-secondary', !isAct);
  });

  document.querySelectorAll('.tier-view-btn').forEach(btn => {
    if (btn.dataset.tierView === 'planA3') {
      btn.style.display = isVegan ? 'none' : '';
    }
    const isAct = btn.dataset.tierView === currentTierView;
    btn.classList.toggle('active', isAct);
    btn.classList.toggle('btn-accent', isAct);
    btn.classList.toggle('btn-secondary', !isAct);
  });

  if (isVegan) {
    if (currentTierView === 'rotation') {
      banner.innerHTML = '<strong>🌱 100 % Vegan — 3-Plan-Rotation (2× V-A1 + 2× V-A2 + 2× V-B = 2/3 Soy + 1/3 ohne):</strong> Frühstück als <em>Warmes Schoko-Beeren-Zimt-Porridge</em> (Haferflocken + 20 g Reisprotein 80% + 5 g Backkakao [max. 5 g wegen Cadmium, bevorzugt Westafrika] + 5 g kaltes Leinöl [0 % Blausäure/Cadmium, kein Schroten] + Beeren + 4 g Paranuss separat). <strong>2 Tage V-A1</strong> (Pasta-Spinat), <strong>2 Tage V-A2</strong> (Kartoffel-Wedges & Weißkohl-Karotte), <strong>2 Tage V-B</strong> (Brokkoli-Grünkohl-Bohnen-Tofu). Alle Stufen mit <strong>Olivenöl ≤ 40 g/Tag</strong>, <strong>Glasnudeln ≤ 150 g</strong> & gedämpfter Harnsäure-Skalierung (> 2.000 kcal bis 650 mg bei 3.000 kcal für Vollwert-KH & Nüsse).';
    } else if (currentTierView === 'planA1') {
      banner.innerHTML = '<strong>🌱 Vegan A1 — Minced-Soy-Seitan Pasta-Spinat (2 von 6 Tagen):</strong> 70 g Minced Soy + 25 g Seitan als knusprige Airfryer-Chunks mit Pasta/Glasnudeln, Paprika & Spinat. Frühstück mit 5 g kaltem Leinöl & 5 g Backkakao.';
    } else if (currentTierView === 'planA2') {
      banner.innerHTML = '<strong>🌱 Vegan A2 — Minced-Soy-Seitan Kartoffel-Wedges & Weißkohl-Karotte (2 von 6 Tagen):</strong> 70 g Minced Soy + 25 g Seitan mit krossen Kartoffel-Wedges & geschmortem Weißkohl-Karotten-Gemüse. Komplett ohne Pasta, als echte deftige Abwechslung zu V-A1.';
    } else {
      banner.innerHTML = '<strong>🌱 Vegan B — Brokkoli-Grünkohl-Bohnen-Tofu-Topf (2 von 6 Tagen, ohne Minced Soy):</strong> 80–94 g weiße Bohnen + 50 g Naturtofu + knuspriges Seitan-Topping + 80 g Brokkoli + 60 g Grünkohl + Reis + 1 g Senfpulver (erst nach dem Kochen!) + 4 g Hefeflocken frisch am Teller.';
    }
  } else {
    if (currentTierView === 'rotation') {
      banner.innerHTML = '<strong>🥛 Klassisch — 4-Plan-Rotation (2/3 Minced Soy [A1 Pasta · A2 Kartoffel · A3 Kraut-Pfanne] + 1/3 Plan B ohne Soy):</strong> Frühstück mit Quark + 180 g Wasser + 4 g Flüssigstevia + 2 g Ceylon-Zimt + <strong>5 g kaltem Leinöl</strong> + Beeren + 4 g Paranuss separat (Dorschleber separat an 2 Tagen). <strong>Plan A1</strong> (Pasta), <strong>Plan A2</strong> (Kartoffel-Wedges), <strong>Plan A3</strong> (<strong>Kraut-Hack-Pfanne mit 200 g Weißkohl</strong> + 1 g Senfpulver) & <strong>Plan B</strong> (Brokkoli-Bohnen). <strong>Olivenöl ≤ 40 g/Tag</strong>, <strong>Glasnudeln ≤ 150 g</strong> & gedämpfte Harnsäure (> 2.000 kcal bis 650 mg bei 3.000 kcal für Vollwert-KH/Nüsse). Alle 112 Pläne 100 % grün.';
    } else if (currentTierView === 'planA1') {
      banner.innerHTML = '<strong>🍝 Plan A1 — Minced Soy Pasta-Bowl:</strong> 100 g Minced Soy in Salzwasser rehydriert + Olivenöl-Tomatenmark-Kikkoman-Paprika-Marinade (Airfryer) + Spaghetti/Glasnudeln + Paprika TK + 4 g Hefeflocken frisch am Teller.';
    } else if (currentTierView === 'planA2') {
      banner.innerHTML = '<strong>🥔 Plan A2 — Minced Soy Kartoffel-Wedges & Weißkohl-Karotten-Pfanne:</strong> 100 g Minced Soy aus dem Airfryer + 150 g Kartoffel-Wedges + 60 g Weißkohl + 50 g Karotte (+ Glasnudeln ab höheren Stufen) + 4 g Hefeflocken.';
    } else if (currentTierView === 'planA3') {
      banner.innerHTML = '<strong>🥬 Plan A3 — Klassische Kraut-Hack-Pfanne (Weißkohl + 100 g Minced Soy):</strong> <strong>200 g frischer Weißkohl</strong> fein geschnitten in Zwiebel-Tomatenmark-Olivenöl geschmort + 100 g Minced Soy + Glasnudeln/Reis + Rührei. Am Ende <strong>1 g Senfpulver</strong> (Myrosinase für Weißkohl!) & <strong>4 g Hefeflocken</strong> unterrühren.';
    } else {
      banner.innerHTML = '<strong>🥦 Plan B — Brokkoli-Grünkohl-Bohnen-Topf (ohne Minced Soy):</strong> 120–125 g weiße Bohnen getrocknet + 80 g Brokkoli TK + 60 g Grünkohl TK + Reis/Glasnudeln + 1 g Senfpulver (Myrosinase!) & 4 g Hefeflocken erst nach dem Erhitzen unterrühren.';
    }
  }

  let html = '<div class="tiers-table-wrap"><table class="tiers-table"><thead><tr>';
  html += '<th>Stufe</th><th>Kosten/Tag</th><th>6-Tage-Zyklus</th><th>Monat (30d)</th><th>Protein</th><th>KH (Zucker)</th><th>Fett (%)</th><th>Ballastst.</th><th>Harnsäure</th><th>Selen</th><th>Status</th><th>Aktionen</th>';
  html += '</tr></thead><tbody>';

  dataset.tiers.forEach(tier => {
    const a1 = isVegan ? tier.planA1_VeganSoyPasta : tier.planA1_MincedSoyPasta;
    const a2 = isVegan ? tier.planA2_VeganSoyKartoffel : tier.planA2_MincedSoyKartoffel;
    const a3 = !isVegan ? tier.planA3_MincedSoyWeisskohl : null;
    const b = isVegan ? tier.planB_VeganBrokkoliTofu : tier.planB_BrokkoliBohnen;
    const planList = a3 ? [a1, a2, a3, b] : [a1, a2, b];
    const weights = a3 ? [2, 2, 2, 3] : [1, 1, 1];
    const wAvg = (field) => {
      const num = planList.reduce((acc, p, i) => acc + p[field] * weights[i], 0);
      const den = weights.reduce((a, c) => a + c, 0);
      return +(num / den).toFixed(1);
    };

    let costDay, cost6, cost30, prot, carbs, sugar, fat, fatPct, fiber, uric, selen, ok;
    const activeSingle = currentTierView === 'planA1' ? a1 : (currentTierView === 'planA2' ? a2 : (currentTierView === 'planA3' && a3 ? a3 : (currentTierView === 'planB' ? b : null)));
    if (activeSingle) {
      costDay = activeSingle.costEur; cost6 = +(activeSingle.costEur * 6).toFixed(2); cost30 = +(activeSingle.costEur * 30).toFixed(2);
      prot = activeSingle.proteinG; carbs = activeSingle.carbsG; sugar = activeSingle.sugarG; fat = activeSingle.fatG; fatPct = activeSingle.fatPct;
      fiber = activeSingle.fiberG; uric = activeSingle.uricMg; selen = activeSingle.selenUg; ok = activeSingle.feasible && activeSingle.hardMet;
    } else {
      costDay = tier.rotation2of3AvgCostEur; cost6 = tier.rotation6DayCostEur; cost30 = tier.rotationMonthCostEur;
      prot = wAvg('proteinG');
      carbs = wAvg('carbsG');
      sugar = wAvg('sugarG');
      fat = wAvg('fatG');
      fatPct = wAvg('fatPct');
      fiber = wAvg('fiberG');
      uric = wAvg('uricMg');
      selen = wAvg('selenUg');
      ok = tier.rotationAllHardMet;
    }

    const loadPreset = isVegan
      ? (currentTierView === 'planA2' ? 'veganA2' : (currentTierView === 'planB' ? 'veganB' : 'veganA1'))
      : (currentTierView === 'planA2' ? 'planA2' : (currentTierView === 'planA3' ? 'planA3' : (currentTierView === 'planB' ? 'planB' : 'planA1')));

    html += `<tr data-testid="tier-row-${tier.kcal}">
      <td><strong>${tier.kcal} kcal</strong></td>
      <td>${costDay.toFixed(2)} €</td>
      <td>${cost6.toFixed(2)} €</td>
      <td>${cost30.toFixed(2)} €</td>
      <td>${prot} g</td>
      <td>${carbs} g <span style="color:var(--text3)">(${sugar} g)</span></td>
      <td>${fat} g <span style="color:var(--text3)">(${fatPct}%)</span></td>
      <td>${fiber} g</td>
      <td>${uric} mg</td>
      <td>${selen} µg</td>
      <td class="${ok ? 'tier-status-ok' : 'tier-status-bad'}">${ok ? '✅ OK' : '❌ Prüfen'}</td>
      <td>
        <button class="btn btn-sm btn-secondary" onclick="toggleTierDetails(${tier.kcal})">📋 Details</button>
        <button class="btn btn-sm btn-accent" onclick="loadTierIntoOptimizer(${tier.kcal}, '${loadPreset}')">▶ Laden</button>
      </td>
    </tr>`;
    html += `<tr id="tier-detail-${tier.kcal}" class="tiers-detail-row" style="display:none;"><td colspan="12">${buildTierDetailHtml(tier, isVegan)}</td></tr>`;
  });

  html += '</tbody></table></div>';
  container.innerHTML = html;
}

function buildTierDetailHtml(tier, isVegan) {
  const planA1 = isVegan ? tier.planA1_VeganSoyPasta : tier.planA1_MincedSoyPasta;
  const planA2 = isVegan ? tier.planA2_VeganSoyKartoffel : tier.planA2_MincedSoyKartoffel;
  const planA3 = !isVegan ? tier.planA3_MincedSoyWeisskohl : null;
  const planB = isVegan ? tier.planB_VeganBrokkoliTofu : tier.planB_BrokkoliBohnen;
  const renderCard = (title, plan) => {
    const items = (plan.items || []).filter(it => it.grams > 0.05 && it.id !== 'dessauer_leitungswasser');
    const lis = items.map(it => {
      const unit = window.NutritionOptCore ? window.NutritionOptCore.getFoodUnit(it.name) : (/kapsel|tablette|zehe|stück/i.test(it.name) ? 'Stk' : 'g');
      return `<li><span>${it.name}</span><span><strong>${it.grams.toFixed(1)} ${unit}</strong> <span style="color:var(--text3)">(${it.kcal} kcal · ${(it.costEur * 100).toFixed(1)} ct)</span></span></li>`;
    }).join('');
    return `<div class="tiers-detail-card">
      <h5>${title} — ${plan.costEur.toFixed(2)} €/Tag · ${plan.kcal} kcal · ${plan.proteinG} g Protein · ${plan.uricMg} mg Harnsäure</h5>
      <ul>${lis}</ul>
    </div>`;
  };
  return `<div class="tiers-detail-grid">
    ${renderCard(isVegan ? '🌱 V-A1: Soy-Seitan Pasta-Spinat (2/6)' : '🍝 Plan A1: Minced Soy Pasta (2/9)', planA1)}
    ${renderCard(isVegan ? '🌱 V-A2: Soy-Seitan Kartoffel-Kohl (2/6)' : '🥔 Plan A2: Minced Soy Kartoffel-Kohl (2/9)', planA2)}
    ${planA3 ? renderCard('🥬 Plan A3: Kraut-Hack-Pfanne / 200 g Weißkohl (2/9)', planA3) : ''}
    ${renderCard(isVegan ? '🌱 V-B: Brokkoli-Bohnen-Tofu (2/6)' : '🥦 Plan B: Brokkoli-Grünkohl-Bohnen (1/3)', planB)}
  </div>`;
}

function toggleTierDetails(kcal) {
  const row = document.getElementById('tier-detail-' + kcal);
  if (!row) return;
  row.style.display = row.style.display === 'none' ? 'table-row' : 'none';
}

function loadTierIntoOptimizer(kcal, presetId) {
  const fallback = presetId === 'planA' ? 'planA1' : (presetId === 'veganA' ? 'veganA1' : presetId);
  const preset = NUTRITION_PRESETS[fallback] ? fallback : 'planA1';
  applyNutritionPreset(preset, kcal);
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  const resBtn = document.querySelector('.tab-btn[data-tab="results"]');
  const resPanel = document.getElementById('tab-results');
  if (resBtn) resBtn.classList.add('active');
  if (resPanel) resPanel.classList.add('active');
  if (typeof runOptimization === 'function') runOptimization();
}

function recomputeTiersLive() {
  if (!window.NutritionOptCore || typeof solver === 'undefined') {
    alert('Solver ist noch nicht bereit.');
    return;
  }
  const savedFoods = JSON.parse(JSON.stringify(appState.foods));
  const savedConstraints = JSON.parse(JSON.stringify(appState.constraints));
  const savedRatios = JSON.parse(JSON.stringify(appState.ratios));

  try {
    const isVegan = currentTierDiet === 'vegan';
    applyNutritionPreset(isVegan ? 'veganA1' : 'planA1', 1800);
    const stateA1 = JSON.parse(JSON.stringify(appState));
    applyNutritionPreset(isVegan ? 'veganA2' : 'planA2', 1800);
    const stateA2 = JSON.parse(JSON.stringify(appState));
    let stateA3 = null;
    if (!isVegan) {
      applyNutritionPreset('planA3', 1800);
      stateA3 = JSON.parse(JSON.stringify(appState));
    }
    applyNutritionPreset(isVegan ? 'veganB' : 'planB', 1800);
    const stateB = JSON.parse(JSON.stringify(appState));

    const sweepA1 = window.NutritionOptCore.solveCalorieSweep(stateA1, { from: 1500, to: 3000, step: 100, useNiacinEquivalents: true, hardMode: true }, solver);
    const sweepA2 = window.NutritionOptCore.solveCalorieSweep(stateA2, { from: 1500, to: 3000, step: 100, useNiacinEquivalents: true, hardMode: true }, solver);
    const sweepA3 = stateA3 ? window.NutritionOptCore.solveCalorieSweep(stateA3, { from: 1500, to: 3000, step: 100, useNiacinEquivalents: true, hardMode: true }, solver) : null;
    const sweepB = window.NutritionOptCore.solveCalorieSweep(stateB, { from: 1500, to: 3000, step: 100, useNiacinEquivalents: true, hardMode: true }, solver);

    const newTiers = sweepA1.map((pa1, idx) => {
      const pa2 = sweepA2[idx];
      const pa3 = sweepA3 ? sweepA3[idx] : null;
      const pb = sweepB[idx];
      const rotState = JSON.parse(JSON.stringify(stateA1));
      if (rotState.constraints.energy_min) rotState.constraints.energy_min.value = pa1.kcalTarget;
      if (rotState.constraints.energy_max) rotState.constraints.energy_max.value = pa1.kcalTarget + 20;
      const plansArr = pa3 ? [pa1, pa2, pa3, pb] : [pa1, pa2, pb];
      const weightsArr = pa3 ? [2, 2, 2, 3] : [1, 1, 1];
      const rot = window.NutritionOptCore.combineRotation(rotState, plansArr, weightsArr, { useNiacinEquivalents: true });
      const toPlanObj = r => ({
        feasible: r.feasible,
        uricLimitUsed: 500,
        costEur: +(r.totalCostEur || 0).toFixed(2),
        kcal: Math.round(r.totalKcal || 0),
        proteinG: +(r.macros ? r.macros.proteinG : 0).toFixed(1),
        carbsG: +(r.macros ? r.macros.carbsG : 0).toFixed(1),
        sugarG: +(r.macros ? r.macros.sugarG : 0).toFixed(1),
        fatG: +(r.macros ? r.macros.fatG : 0).toFixed(1),
        fatPct: +(r.macros ? r.macros.fatPct9 : 0).toFixed(1),
        fiberG: +(r.macros ? r.macros.fiberG : 0).toFixed(1),
        uricMg: +(r.achieved ? (r.achieved.uric_acid || 0) : 0).toFixed(1),
        selenUg: +(r.achieved ? (r.achieved.selen || 0) : 0).toFixed(1),
        hardMet: !!(r.allHardMet && r.allRatiosMet),
        items: r.items || []
      });
      const avgCost = rot ? +rot.totalCostEur.toFixed(2) : 0;
      const keyA1 = isVegan ? 'planA1_VeganSoyPasta' : 'planA1_MincedSoyPasta';
      const keyA2 = isVegan ? 'planA2_VeganSoyKartoffel' : 'planA2_MincedSoyKartoffel';
      const keyB = isVegan ? 'planB_VeganBrokkoliTofu' : 'planB_BrokkoliBohnen';
      const outTier = {
        kcal: pa1.kcalTarget,
        rotation2of3AvgCostEur: avgCost,
        rotation6DayCostEur: +(avgCost * 6).toFixed(2),
        rotationMonthCostEur: +(avgCost * 30).toFixed(2),
        rotationAllHardMet: !!(plansArr.every(p => p.feasible && p.allHardMet) && rot && rot.allHardMet),
        [keyA1]: toPlanObj(pa1),
        [keyA2]: toPlanObj(pa2),
        [keyB]: toPlanObj(pb)
      };
      if (pa3) outTier.planA3_MincedSoyWeisskohl = toPlanObj(pa3);
      return outTier;
    });

    const outObj = {
      generatedAt: new Date().toISOString(),
      rotation: isVegan ? '100% Vegan 3-Plan Live berechnet' : 'Klassisch 4-Plan-Rotation Live berechnet',
      tiers: newTiers
    };
    if (isVegan) window.TIERS_VEGAN_1500_3000 = outObj;
    else window.TIERS_1500_3000 = outObj;
  } finally {
    appState.foods = savedFoods;
    appState.constraints = savedConstraints;
    appState.ratios = savedRatios;
    saveState();
    renderFoodsTable();
    renderConstraints();
    syncKcalSliders();
    renderTiersTab(currentTierView, currentTierDiet);
  }
}

function buildTiersMarkdown() {
  const isVegan = currentTierDiet === 'vegan';
  const dataset = isVegan ? window.TIERS_VEGAN_1500_3000 : window.TIERS_1500_3000;
  if (!dataset || !dataset.tiers) return '';
  const lines = ['| Stufe | Kosten/Tag | 6-Tage | Protein | KH | Fett (%) | Ballastst. | Harnsäure | Selen | Status |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |'];
  dataset.tiers.forEach(t => {
    const a1 = isVegan ? t.planA1_VeganSoyPasta : t.planA1_MincedSoyPasta;
    const a2 = isVegan ? t.planA2_VeganSoyKartoffel : t.planA2_MincedSoyKartoffel;
    const a3 = !isVegan ? t.planA3_MincedSoyWeisskohl : null;
    const b = isVegan ? t.planB_VeganBrokkoliTofu : t.planB_BrokkoliBohnen;
    const avg = currentTierView === 'planA1' ? a1 : (currentTierView === 'planA2' ? a2 : (currentTierView === 'planA3' && a3 ? a3 : (currentTierView === 'planB' ? b : null)));
    const wAvg = (f) => a3 ? ((2 * a1[f] + 2 * a2[f] + 2 * a3[f] + 3 * b[f]) / 9).toFixed(1) : ((a1[f] + a2[f] + b[f]) / 3).toFixed(1);
    const costDay = avg ? avg.costEur : t.rotation2of3AvgCostEur;
    const cost6 = avg ? +(avg.costEur * 6).toFixed(2) : t.rotation6DayCostEur;
    const prot = avg ? avg.proteinG : wAvg('proteinG');
    const carbs = avg ? avg.carbsG : wAvg('carbsG');
    const fat = avg ? avg.fatG : wAvg('fatG');
    const fatPct = avg ? avg.fatPct : wAvg('fatPct');
    const fiber = avg ? avg.fiberG : wAvg('fiberG');
    const uric = avg ? avg.uricMg : wAvg('uricMg');
    const selen = avg ? avg.selenUg : wAvg('selenUg');
    const ok = avg ? (avg.feasible && avg.hardMet) : t.rotationAllHardMet;
    lines.push(`| ${t.kcal} kcal | ${costDay.toFixed(2)} € | ${cost6.toFixed(2)} € | ${prot} g | ${carbs} g | ${fat} g (${fatPct}%) | ${fiber} g | ${uric} mg | ${selen} µg | ${ok ? 'OK' : 'WARN'} |`);
  });
  return lines.join('\n');
}




