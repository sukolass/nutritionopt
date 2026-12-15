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



  } catch (e) {



    console.error("Initialization Error:", e);



    alert("Kritischer Fehler beim Starten der App: " + e.message + "\nDetails im Log. Bitte Seite neu laden oder Reset nutzen.");



  }



}



function saveState() {



  localStorage.setItem('stiglerState', JSON.stringify(appState));



}



function toggleAllNewFoods() {



  saveConstraintState();



  const newFoods = appState.foods.filter(f => f.is_new || (f.lebensmittel && f.lebensmittel.startsWith('[NEU]')));



  if (newFoods.length === 0) return;



  const anyEnabled = newFoods.some(f => f.enabled);



  const targetState = !anyEnabled;



  newFoods.forEach(f => f.enabled = targetState);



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



