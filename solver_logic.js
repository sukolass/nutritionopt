function setupEventListeners() {
  // Tabs
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      const panel = document.getElementById('tab-' + btn.dataset.tab);
      if (panel) panel.classList.add('active');
    });
  });

  // Quick-Bars, Presets, Share URL, Tiers Tab
  const shareBtn = document.getElementById('btn-share-url');
  if (shareBtn) {
    shareBtn.addEventListener('click', async () => {
      const url = exportShareURL();
      window.location.hash = url.split('#')[1] || '';
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(url);
        }
      } catch (_) {}
      const orig = shareBtn.textContent;
      shareBtn.textContent = '✅ Link kopiert!';
      setTimeout(() => { shareBtn.textContent = orig; }, 2000);
    });
  }

  window.addEventListener('hashchange', () => {
    if (window.location.hash && window.location.hash.startsWith('#plan=') && typeof loadFromURL === 'function') {
      loadFromURL(window.location.hash, { autoSolve: true });
    }
  });

  document.querySelectorAll('.preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const kcalSlider = document.getElementById('kcal-slider-results') || document.getElementById('kcal-slider-constraints');
      const kcal = kcalSlider ? Number(kcalSlider.value) : 1800;
      if (typeof applyNutritionPreset === 'function') {
        applyNutritionPreset(btn.dataset.preset, kcal);
        if (document.getElementById('tab-results').classList.contains('active')) {
          runOptimization();
        }
      }
    });
  });

  document.querySelectorAll('.kcal-slider').forEach(sl => {
    sl.addEventListener('input', () => {
      if (typeof setTargetCalories === 'function') {
        setTargetCalories(Number(sl.value), { save: true, render: true });
      }
    });
  });

  document.querySelectorAll('.quick-solve-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      const resBtn = document.querySelector('.tab-btn[data-tab="results"]');
      const resPanel = document.getElementById('tab-results');
      if (resBtn) resBtn.classList.add('active');
      if (resPanel) resPanel.classList.add('active');
      runOptimization();
    });
  });

  document.querySelectorAll('.tier-diet-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (typeof renderTiersTab === 'function') renderTiersTab(undefined, btn.dataset.tierDiet);
    });
  });

  document.querySelectorAll('.tier-view-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (typeof renderTiersTab === 'function') renderTiersTab(btn.dataset.tierView);
    });
  });

  const btnRecomputeTiers = document.getElementById('btn-recompute-tiers');
  if (btnRecomputeTiers) {
    btnRecomputeTiers.addEventListener('click', () => {
      if (typeof recomputeTiersLive === 'function') recomputeTiersLive();
    });
  }

  const btnCopyTiers = document.getElementById('btn-copy-tiers');
  if (btnCopyTiers) {
    btnCopyTiers.addEventListener('click', async () => {
      if (typeof buildTiersMarkdown === 'function') {
        const md = buildTiersMarkdown();
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(md);
        } catch (_) {}
        const orig = btnCopyTiers.textContent;
        btnCopyTiers.textContent = '✅ Kopiert!';
        setTimeout(() => { btnCopyTiers.textContent = orig; }, 1800);
      }
    });
  }

  // Buttons
  document.getElementById('btn-reset').addEventListener('click', () => {
    if(confirm("Alles auf Standard zurücksetzen?")) {
      localStorage.removeItem('stiglerState');
      initApp();
      alert("Zurückgesetzt.");
    }
  });

  document.getElementById('btn-optimize').addEventListener('click', runOptimization);
  document.getElementById('btn-shopping-list').addEventListener('click', generateShoppingList);
  document.getElementById('btn-sensitivity').addEventListener('click', openSensitivityModal);
  document.getElementById('btn-empty-trash').addEventListener('click', () => {
    if(confirm("Papierkorb unwiderruflich leeren?")) {
      appState.deletedFoods = [];
      saveState();
      renderTrash();
    }
  });

  // Foods Toolbar Controls
  const searchInput = document.getElementById('food-search-input');
  if (searchInput) {
    searchInput.addEventListener('input', () => renderFoodsTable());
  }
  const filterSelect = document.getElementById('food-filter-select');
  if (filterSelect) {
    filterSelect.addEventListener('change', () => renderFoodsTable());
  }
  const btnToggleAllNew = document.getElementById('btn-toggle-all-new');
  if (btnToggleAllNew) {
    btnToggleAllNew.addEventListener('click', toggleAllNewFoods);
  }
  const btnDeleteAllNew = document.getElementById('btn-delete-all-new');
  if (btnDeleteAllNew) {
    btnDeleteAllNew.addEventListener('click', deleteAllNewFoods);
  }
  const btnFoodsEnableAll = document.getElementById('btn-foods-enable-all');
  if (btnFoodsEnableAll) {
    btnFoodsEnableAll.addEventListener('click', enableAllFoods);
  }
  const btnFoodsEnableWhole = document.getElementById('btn-foods-enable-wholefoods');
  if (btnFoodsEnableWhole) {
    btnFoodsEnableWhole.addEventListener('click', enableAllExceptSupplements);
  }
  const btnFoodsUndo = document.getElementById('btn-foods-undo');
  if (btnFoodsUndo) {
    btnFoodsUndo.addEventListener('click', undoHistory);
  }
  const btnFoodsRedo = document.getElementById('btn-foods-redo');
  if (btnFoodsRedo) {
    btnFoodsRedo.addEventListener('click', redoHistory);
  }
  const btnFoodsDisableMin = document.getElementById('btn-foods-disable-min');
  if (btnFoodsDisableMin) {
    btnFoodsDisableMin.addEventListener('click', disableAllFoodMin);
  }
  const btnFoodsDisableMax = document.getElementById('btn-foods-disable-max');
  if (btnFoodsDisableMax) {
    btnFoodsDisableMax.addEventListener('click', disableAllFoodMax);
  }

  // Global Keyboard Shortcuts (Undo/Redo)
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) {
        redoHistory();
      } else {
        undoHistory();
      }
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      redoHistory();
    }
  });

  // Manual Mode Buttons
  document.getElementById('btn-manual-mode').addEventListener('click', toggleManualMode);
  document.getElementById('btn-undo').addEventListener('click', undoManualChange);
  document.getElementById('btn-redo').addEventListener('click', redoManualChange);

  // Modals
  document.getElementById('btn-add-food').addEventListener('click', () => {
    document.getElementById('modal-add').style.display = 'flex';
  });
  document.getElementById('btn-import-json').addEventListener('click', () => {
    document.getElementById('modal-import').style.display = 'flex';
  });
  
  document.querySelectorAll('[data-close]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      document.getElementById(e.target.dataset.close).style.display = 'none';
    });
  });

  document.getElementById('btn-confirm-add').addEventListener('click', () => {
    const name = document.getElementById('new-food-name').value;
    const price = parseFloat(document.getElementById('new-food-price').value) || 0;
    if (name) {
      const newFood = { lebensmittel: name, preis_pro_100g_cent: price, enabled: true, min_qty: 0, max_qty: 10 };
      appState.foods.push(newFood);
      saveState();
      renderFoodsTable();
      document.getElementById('modal-add').style.display = 'none';
      document.getElementById('new-food-name').value = '';
      document.getElementById('new-food-price').value = 0;
    }
  });

  document.getElementById('btn-confirm-import').addEventListener('click', () => {
    try {
      const text = document.getElementById('json-import-area').value;
      const fixedText = '[' + text.replace(/}\s*{/g, '},{') + ']';
      const parsed = JSON.parse(fixedText);
      parsed.forEach(f => {
        f.enabled = true;
        f.min_qty = 0;
        f.max_qty = 10;
        appState.foods.push(f);
      });
      saveState();
      renderFoodsTable();
      document.getElementById('modal-import').style.display = 'none';
      document.getElementById('json-import-area').value = '';
      alert(`${parsed.length} Lebensmittel importiert.`);
    } catch(e) {
      alert("Fehler beim JSON Import: " + e.message);
    }
  });

  // === PROFILE MANAGEMENT ===
  document.getElementById('btn-export-state').addEventListener('click', exportCurrentState);
  document.getElementById('btn-save-profile').addEventListener('click', () => {
    document.getElementById('modal-profiles').style.display = 'flex';
    renderProfileList();
  });
  document.getElementById('btn-confirm-save-profile').addEventListener('click', saveProfile);
  document.getElementById('btn-load-benchmark').addEventListener('click', () => {
    if (!window.INITIAL_APP_STATE) { alert("Kein eingebautes Basisprofil gefunden."); return; }
    if (!confirm("Bist du sicher? Alle ungespeicherten Änderungen gehen verloren. Es wird jedoch automatisch ein Backup deines aktuellen Standes unter 'Letzter Stand vor Reset' gespeichert und die 1700kcal-Initialwerte geladen.")) return;
    
    // Automatische Sicherung vor dem Überschreiben
    const profiles = JSON.parse(localStorage.getItem('stiglerProfiles') || '{}');
    profiles["[Automatisches Backup] Vor Reset"] = JSON.parse(JSON.stringify(appState));
    profiles["[Automatisches Backup] Vor Reset"]._savedAt = new Date().toISOString();
    localStorage.setItem('stiglerProfiles', JSON.stringify(profiles));
    
    appState = JSON.parse(JSON.stringify(window.INITIAL_APP_STATE));
    if (!appState.deletedFoods) appState.deletedFoods = [];
    if (!appState.manualModeActive) appState.manualModeActive = false;
    if (!appState.manualQuantities) appState.manualQuantities = {};
    if (!appState.history) appState.history = { undo: [], redo: [] };
    saveState();
    renderFoodsTable();
    renderConstraints();
    renderTrash();
    document.getElementById('modal-profiles').style.display = 'none';
    alert("Das unzerstörbare Basisprofil wurde erfolgreich geladen!");
  });
  document.getElementById('btn-import-profile-file').addEventListener('click', () => {
    document.getElementById('profile-file-input').click();
  });
  document.getElementById('profile-file-input').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(ev.target.result);
        if (data.foods && data.constraints && data.ratios) {
          appState = data;
          if (!appState.deletedFoods) appState.deletedFoods = [];
          saveState();
          renderFoodsTable();
          renderConstraints();
          renderTrash();
          document.getElementById('modal-profiles').style.display = 'none';
          alert('Profil erfolgreich geladen!');
        } else {
          alert('Ungültige Profil-Datei.');
        }
      } catch(err) {
        alert('Fehler beim Lesen der Datei: ' + err.message);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });
}

const penaltyBase = 100000000;
let lastModel = null;
let lastSlackInfo = null;

// === EXPORT / PROFILE FUNCTIONS ===
function exportCurrentState() {
  const data = JSON.stringify(appState, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const ts = new Date().toISOString().slice(0,19).replace('T','_').replace(/:/g, '-');
  a.download = `stigler_state_${ts}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function saveProfile() {
  const nameInput = document.getElementById('profile-name-input');
  const name = nameInput.value.trim();
  if (!name) { alert('Bitte einen Namen eingeben.'); return; }
  const profiles = JSON.parse(localStorage.getItem('stiglerProfiles') || '{}');
  profiles[name] = JSON.parse(JSON.stringify(appState));
  profiles[name]._savedAt = new Date().toISOString();
  localStorage.setItem('stiglerProfiles', JSON.stringify(profiles));
  nameInput.value = '';
  renderProfileList();
  alert(`Profil "${name}" gespeichert!`);
}

function loadProfile(name) {
  const profiles = JSON.parse(localStorage.getItem('stiglerProfiles') || '{}');
  if (!profiles[name]) return;
  const data = profiles[name];
  appState = { foods: data.foods, constraints: data.constraints, ratios: data.ratios, deletedFoods: data.deletedFoods || [] };
  saveState();
  renderFoodsTable();
  renderConstraints();
  renderTrash();
  document.getElementById('modal-profiles').style.display = 'none';
  alert(`Profil "${name}" geladen!`);
}

function deleteProfile(name) {
  if (!confirm(`Profil "${name}" löschen?`)) return;
  const profiles = JSON.parse(localStorage.getItem('stiglerProfiles') || '{}');
  delete profiles[name];
  localStorage.setItem('stiglerProfiles', JSON.stringify(profiles));
  renderProfileList();
}

function exportProfile(name) {
  const profiles = JSON.parse(localStorage.getItem('stiglerProfiles') || '{}');
  if (!profiles[name]) return;
  const data = JSON.stringify(profiles[name], null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const ts = new Date().toISOString().slice(0,19).replace('T','_').replace(/:/g, '-');
  a.download = `stigler_${name.replace(/\s+/g,'_')}_${ts}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderProfileList() {
  const container = document.getElementById('profile-list');
  const profiles = JSON.parse(localStorage.getItem('stiglerProfiles') || '{}');
  const names = Object.keys(profiles);
  if (names.length === 0) {
    container.innerHTML = '<p style="color:var(--text3); text-align:center; padding:1rem;">Keine gespeicherten Profile</p>';
    return;
  }
  container.innerHTML = names.map(name => {
    const savedAt = profiles[name]._savedAt ? new Date(profiles[name]._savedAt).toLocaleString('de-DE') : '';
    return `<div class="profile-item">
      <div>
        <div class="profile-name">${name}</div>
        ${savedAt ? `<div class="profile-date">${savedAt}</div>` : ''}
      </div>
      <div style="display:flex;gap:6px;">
        <button class="btn btn-sm btn-primary" onclick="loadProfile('${name.replace(/'/g,"\\'")}')">↺ Laden</button>
        <button class="btn btn-sm btn-secondary" onclick="exportProfile('${name.replace(/'/g,"\\'")}')">⬇ Export</button>
        <button class="btn btn-sm btn-danger" onclick="deleteProfile('${name.replace(/'/g,"\\'")}')">✕</button>
      </div>
    </div>`;
  }).join('');
}

// === OPTIMIZATION ===
function runOptimization() {
  const statusEl = document.getElementById('result-status');
  const contentEl = document.getElementById('result-content');
  statusEl.className = 'result-status';
  
  const model = {
    optimize: "cost",
    opType: "min",
    constraints: {},
    variables: {},
    ints: {}
  };
  
  const slackInfo = {};

  const paramMap = {
    "energy": "pro_100g_kcal", "protein": "eiweiss_g", "fiber": "ballaststoffe_g", "sugar": "zucker_g",
    "epa_dha": "o3epa_dha", "lysin": "lysin_mg", "methionin": "methionin_mg", "leucin": "leucin_mg",
    "vit_a": "vitamin_a_ug", "vit_d": "vitamin_d_ug", "vit_e": "vitamin_e_ug", "vit_k": "vitamin_k_ug",
    "vit_b1": "vitamin_b1_ug", "vit_b2": "vitamin_b2_ug", "niacin": "vitamin_b3_ug", "vit_b5": "vitamin_b5_ug",
    "vit_b6": "vitamin_b6_ug", "biotin": "vitamin_b7_ug", "folat": "vitamin_b9_ug", "vit_b12": "vitamin_b12_ug",
    "vit_c": "vitamin_c_ug", "calcium": "calcium_mg", "magnesium": "magnesium_mg", "kalium": "kalium_mg",
    "natrium": "natrium_mg", "chlorid": "chlorid_mg", "eisen": "eisen_ug", "zink": "zink_ug",
    "selen": "selen_ug", "jod": "iodid_ug", "kupfer": "kupfer_ug", "mangan": "mangan_ug",
    "fluorid": "fluorid_ug", "phosphor": "phosphor_mg", "uric_acid": "harnsaeure_aequiv_mg"
  };

  const targetCalories = appState.constraints.energy_min ? appState.constraints.energy_min.value : 2000;
  const athleteScale = Math.max(1, targetCalories / 2500);
  const scaleFields = ['natrium_mg', 'chlorid_mg', 'phosphor_mg', 'calcium_mg', 'magnesium_mg', 'eisen_ug', 'zink_ug', 'kupfer_ug', 'mangan_ug', 'vitamin_b3_ug', 'vitamin_b6_ug', 'vitamin_c_ug'];

  // 1. Build Standard Constraints and their Slack Variables
  for (let key in appState.constraints) {
    const c = appState.constraints[key];
    if (!c.enabled) continue;
    
    const parts = key.split('_');
    const type = parts.pop();
    const baseKey = parts.join('_');
    
    let limitValue = c.value;
    if (key === 'sugar_max' || (c.field === 'zucker_g' && type === 'max')) {
      limitValue = window.NutritionOptCore ? window.NutritionOptCore.getSugarMaxForCalories(targetCalories, limitValue) : limitValue;
    } else if (key === 'uric_acid_max' || (c.field === 'harnsaeure_aequiv_mg' && type === 'max')) {
      limitValue = window.NutritionOptCore ? window.NutritionOptCore.getUricMaxForCalories(targetCalories, limitValue) : limitValue;
    } else if (type === 'max' && scaleFields.includes(c.field)) {
      limitValue *= athleteScale;
    }
    
    if (!model.constraints[baseKey]) model.constraints[baseKey] = {};
    model.constraints[baseKey][type] = limitValue;
    
    const prio = c.priority || 3;
    model.variables[`slack_${key}`] = { cost: penaltyBase / prio };
    model.variables[`slack_${key}`][baseKey] = (type === 'min') ? 1 : -1;
    slackInfo[`slack_${key}`] = { label: c.label, unit: c.unit, type: type, value: limitValue };
  }

  // 2. Build Variables (Foods)
  appState.foods.forEach((food, index) => {
    if (!food.enabled) return;
    
    const varName = `food_${index}`;
    model.variables[varName] = { cost: food.preis_pro_100g_cent || 0 };
    
    // Dynamic Tap Water Cap: max(Default_UI_Limit, Physiological_Need)
    let foodMax = (food.max_qty !== undefined) ? food.max_qty : 10;
    if (food.lebensmittel === "Dessauer Leitungswasser") {
      const r1 = 1.0, r2 = 0.7, r3 = 0.5;
      let physiologicWaterLabelG = targetCalories <= 2000 ? targetCalories * r1 :
                                   targetCalories <= 4000 ? 2000 * r1 + (targetCalories - 2000) * r2 :
                                   2000 * r1 + 2000 * r2 + (targetCalories - 4000) * r3;
      const minNeededUnits = Math.ceil(physiologicWaterLabelG / 100);
      if (foodMax < minNeededUnits) foodMax = minNeededUnits;
    }

    model.constraints[`${varName}_qty`] = { min: food.min_qty || 0, max: foodMax };
    model.variables[varName][`${varName}_qty`] = 1;
    
    for (let p in paramMap) {
      if (model.constraints[p]) {
        if (p === 'niacin') {
          model.variables[varName][p] = (food.vitamin_b3_ug || 0) + (food.eiweiss_g || 0) * 180;
        } else {
          model.variables[varName][p] = food[paramMap[p]] || 0;
        }
      }
    }

    if (appState.ratios.sat_fat_percent_max && appState.ratios.sat_fat_percent_max.enabled) {
      const maxSatPct = appState.ratios.sat_fat_percent_max.value / 100;
      model.variables[varName].sat_fat_ratio = (food.ges_fett_g || 0) - maxSatPct*(food.fett_g || 0);
    }
    if (appState.ratios.omega_ratio_max && appState.ratios.omega_ratio_max.enabled) {
      const r = appState.ratios.omega_ratio_max.value;
      model.variables[varName].omega_ratio = (food.o6 || 0) - r*((food.o3ala || 0) + (food.o3epa_dha || 0));
    }
    if (appState.ratios.ph_ca_min && appState.ratios.ph_ca_min.enabled) {
      model.variables[varName].ph_ca_min_ratio = (food.phosphor_mg || 0) - appState.ratios.ph_ca_min.value*(food.calcium_mg || 0);
    }
    if (appState.ratios.ph_ca_max && appState.ratios.ph_ca_max.enabled) {
      model.variables[varName].ph_ca_max_ratio = (food.phosphor_mg || 0) - appState.ratios.ph_ca_max.value*(food.calcium_mg || 0);
    }
    if (appState.ratios.zn_cu_min && appState.ratios.zn_cu_min.enabled) {
      model.variables[varName].zn_cu_min_ratio = (food.zink_ug || 0) - appState.ratios.zn_cu_min.value*(food.kupfer_ug || 0);
    }
    if (appState.ratios.zn_cu_max && appState.ratios.zn_cu_max.enabled) {
      model.variables[varName].zn_cu_max_ratio = (food.zink_ug || 0) - appState.ratios.zn_cu_max.value*(food.kupfer_ug || 0);
    }
    if (appState.ratios.vit_e_pufa_min && appState.ratios.vit_e_pufa_min.enabled) {
      const pufaInGrams = (food.o6 || 0) + (food.o3ala || 0) + (food.o3epa_dha || 0);
      model.variables[varName].vit_e_pufa_ratio = (food.vitamin_e_ug || 0) - (appState.ratios.vit_e_pufa_min.value * 1000) * pufaInGrams;
    }
    if (appState.ratios.vit_b1_kcal_min && appState.ratios.vit_b1_kcal_min.enabled) {
      model.variables[varName].vit_b1_kcal_ratio = (food.vitamin_b1_ug || 0) - appState.ratios.vit_b1_kcal_min.value * (food.pro_100g_kcal || 0);
    }
    if (appState.ratios.vit_b2_kcal_min && appState.ratios.vit_b2_kcal_min.enabled) {
      model.variables[varName].vit_b2_kcal_ratio = (food.vitamin_b2_ug || 0) - appState.ratios.vit_b2_kcal_min.value * (food.pro_100g_kcal || 0);
    }
    if (appState.ratios.vit_b3_kcal_min && appState.ratios.vit_b3_kcal_min.enabled) {
      const niacinUg = (food.vitamin_b3_ug || 0) + (food.eiweiss_g || 0) * 180;
      model.variables[varName].vit_b3_kcal_ratio = niacinUg - appState.ratios.vit_b3_kcal_min.value * (food.pro_100g_kcal || 0);
    }
    if (appState.ratios.fiber_kcal_min && appState.ratios.fiber_kcal_min.enabled) {
      const r = appState.ratios.fiber_kcal_min.value;
      const totalFiberNeeded = targetCalories <= 2000 ? (r / 1000) * targetCalories :
                               (r / 1000) * 2000 + (targetCalories - 2000) * (r * 0.5 / 1000);
      const effectiveRatio = totalFiberNeeded / targetCalories;
      model.variables[varName].fiber_kcal_ratio = (food.ballaststoffe_g || 0) - effectiveRatio * (food.pro_100g_kcal || 0);
    }
    if (appState.ratios.fat_percent_min && appState.ratios.fat_percent_min.enabled) {
      model.variables[varName].fat_min_ratio = (food.fett_g || 0) * 9 - (appState.ratios.fat_percent_min.value / 100) * (food.pro_100g_kcal || 0);
    }
    if (appState.ratios.fat_percent_max && appState.ratios.fat_percent_max.enabled) {
      model.variables[varName].fat_max_ratio = (food.fett_g || 0) * 9 - (appState.ratios.fat_percent_max.value / 100) * (food.pro_100g_kcal || 0);
    }
    if (appState.ratios.protein_percent_min && appState.ratios.protein_percent_min.enabled) {
      model.variables[varName].protein_pct_ratio = (food.eiweiss_g || 0) * 4.1 - (appState.ratios.protein_percent_min.value / 100) * (food.pro_100g_kcal || 0);
    }
    if (appState.ratios.k_na_min && appState.ratios.k_na_min.enabled) {
      model.variables[varName].k_na_ratio = (food.kalium_mg || 0) - appState.ratios.k_na_min.value * (food.natrium_mg || 0);
    }
    if (appState.ratios.wasser_kcal_min && appState.ratios.wasser_kcal_min.enabled) {
      // 3-Segment Piecewise Curve for Hydration
      const r1 = 1.0, r2 = 0.7, r3 = 0.5;
      const totalWaterNeeded = targetCalories <= 2000 ? targetCalories * r1 :
                               targetCalories <= 4000 ? 2000 * r1 + (targetCalories - 2000) * r2 :
                               2000 * r1 + 2000 * r2 + (targetCalories - 4000) * r3;
      const effectiveRatio = totalWaterNeeded / targetCalories;
      const wG = food.wasser_g !== undefined
        ? (food.wasser_g || 0)
        : Math.max(0, 100 - ((food.eiweiss_g || 0) + (food.kohlenhydrate_g || 0) + (food.fett_g || 0) + (food.ballaststoffe_g || 0) + (food.salz_g || 0)));
      model.variables[varName].wasser_kcal_ratio = wG - effectiveRatio * (food.pro_100g_kcal || 0);
    }
  });

  // 3. Add Ratio Constraints
  const addRatio = (key, modelKey, type) => {
    if (!appState.ratios[key]) return;
    const c = appState.ratios[key];
    if (!c.enabled) return;
    model.constraints[modelKey] = { [type]: 0 };
    const prio = c.priority || 3;
    model.variables[`slack_ratio_${key}`] = { cost: penaltyBase / prio };
    model.variables[`slack_ratio_${key}`][modelKey] = (type === 'min') ? 1 : -1;
    slackInfo[`slack_ratio_${key}`] = { label: c.label, unit: c.unit, type: type, isRatio: true };
  };
  
  addRatio('fat_percent_min', 'fat_min_ratio', 'min');
  addRatio('fat_percent_max', 'fat_max_ratio', 'max');
  addRatio('sat_fat_percent_max', 'sat_fat_ratio', 'max');
  addRatio('omega_ratio_max', 'omega_ratio', 'max');
  addRatio('ph_ca_min', 'ph_ca_min_ratio', 'min');
  addRatio('ph_ca_max', 'ph_ca_max_ratio', 'max');
  addRatio('zn_cu_min', 'zn_cu_min_ratio', 'min');
  addRatio('zn_cu_max', 'zn_cu_max_ratio', 'max');
  addRatio('vit_e_pufa_min', 'vit_e_pufa_ratio', 'min');
  addRatio('vit_b1_kcal_min', 'vit_b1_kcal_ratio', 'min');
  addRatio('vit_b2_kcal_min', 'vit_b2_kcal_ratio', 'min');
  addRatio('vit_b3_kcal_min', 'vit_b3_kcal_ratio', 'min');
  addRatio('protein_percent_min', 'protein_pct_ratio', 'min');
  addRatio('k_na_min', 'k_na_ratio', 'min');
  addRatio('wasser_kcal_min', 'wasser_kcal_ratio', 'min');
  addRatio('fiber_kcal_min', 'fiber_kcal_ratio', 'min');

  lastModel = model;
  lastSlackInfo = slackInfo;

  try {
    const result = solver.Solve(model);
    console.log(result);
    if (!result.feasible) {
      statusEl.textContent = "❌ Keine Lösung gefunden (Wahrscheinlich keine Lebensmittel aktiv).";
      statusEl.classList.add('error');
      contentEl.classList.remove('visible');
    } else {
      contentEl.classList.add('visible');
      document.getElementById('btn-shopping-list').style.display = 'inline-block';
      document.getElementById('btn-sensitivity').style.display = 'inline-block';
      displayResults(result, model, lastSlackInfo, paramMap);
      renderEfficiencyMatrix(result, model, lastSlackInfo);
    }
  } catch (e) {
    statusEl.textContent = "Fehler bei der Berechnung: " + e.message;
    statusEl.classList.add('error');
  }
}

// === MANUAL MODE LOGIC ===
function toggleManualMode() {
  const btn = document.getElementById('btn-manual-mode');
  const controls = document.getElementById('manual-controls');
  const resultStatus = document.getElementById('result-status');
  
  if (!appState.manualModeActive) {
    // Entering Manual Mode
    if (!lastAnalysisData || !lastAnalysisData.foodQtys) {
      alert("Bitte erst eine Optimierung durchführen, um Startwerte zu haben.");
      return;
    }
    
    appState.manualModeActive = true;
    appState.manualQuantities = {};
    appState.manualOrder = [];
    // Initialize manual quantities and capture order
    for (let key in lastAnalysisData.foodQtys) {
      const idx = parseInt(key.split('_')[1]);
      appState.manualQuantities[idx] = lastAnalysisData.foodQtys[key];
      appState.manualOrder.push(idx);
    }
    
    btn.textContent = "⏹ Beenden";
    btn.classList.add('btn-primary');
    controls.style.display = 'flex';
    
    // Clear history on start
    appState.history = { undo: [], redo: [] };
    
    calculateManualResults();
  } else {
    // Exiting Manual Mode
    appState.manualModeActive = false;
    appState.manualOrder = null;
    btn.textContent = "🛠️ Anpassen";
    btn.classList.remove('btn-primary');
    controls.style.display = 'none';
    
    // Return to last optimization view
    if (lastAnalysisData && lastAnalysisData._renderArgs) {
      const { result, model, slackInfo, paramMap } = lastAnalysisData._renderArgs;
      displayResults(result, model, slackInfo, paramMap);
    }
  }
}

function pushManualHistory() {
  appState.history.undo.push(JSON.stringify(appState.manualQuantities));
  if (appState.history.undo.length > 50) appState.history.undo.shift();
  appState.history.redo = []; // Clear redo on new action
}

function undoManualChange() {
  if (appState.history.undo.length === 0) return;
  appState.history.redo.push(JSON.stringify(appState.manualQuantities));
  appState.manualQuantities = JSON.parse(appState.history.undo.pop());
  calculateManualResults();
}

function redoManualChange() {
  if (appState.history.redo.length === 0) return;
  appState.history.undo.push(JSON.stringify(appState.manualQuantities));
  appState.manualQuantities = JSON.parse(appState.history.redo.pop());
  calculateManualResults();
}

function updateManualQuantity(index, val100g) {
  if (isNaN(val100g) || val100g < 0) return;
  pushManualHistory();
  appState.manualQuantities[index] = val100g;
  calculateManualResults();
}

function calculateManualResults() {
  if (!appState.manualModeActive) return;
  
  // 1. Build pseudo-result object
  const result = {};
  for (let idx in appState.manualQuantities) {
    result[`food_${idx}`] = appState.manualQuantities[idx];
  }
  
  // 2. We use the same displayResults function
  // We need to calculate manual "slackInfo" (gaps)
  const { model, paramMap } = lastAnalysisData._renderArgs;
  const slackInfo = {}; // This will now represent the "Gaps"
  
  displayResults(result, model, slackInfo, paramMap);
  renderEfficiencyMatrix(result, model, slackInfo);
}

function formatQty(qty) {
  if (qty == null || isNaN(qty)) return '0';
  if (qty === 0) return '0';
  let res = qty.toFixed(qty < 10 ? 2 : 1);
  if (res.indexOf('.') !== -1) {
    res = res.replace(/\.?0+$/, '');
  }
  return res.replace('.', ',');
}

// Foods that always need 2 decimal places (very small quantities per day)
const FOOD_HIGH_PRECISION = new Set([
  'jodiertes salz', 'jodsalz', 'eierschalenpulver'
]);

function formatFoodQty(foodName, qty) {
  if (!foodName) return formatQty(qty);
  if (FOOD_HIGH_PRECISION.has(foodName.toLowerCase())) return (qty || 0).toFixed(2);
  return formatQty(qty);
}

function getFoodUnit(name) {
  if (!name) return 'g';
  const norm = name.toLowerCase();
  if (norm.includes('tablette')) return 'Tablette';
  if (norm.includes('kapsel')) return 'Kapsel';
  if (norm.includes('tropfen')) return 'Tropfen';
  if (norm.includes('stück')) return 'Stück';
  return 'g';
}

function getFoodRhythm(qty) {
  if (qty <= 0) return "";
  if (qty >= 0.95 && qty <= 1.05) return "Jeden Tag";
  
  // 1. Simple Interval (1 tablet every X days)
  const d = 1 / qty;
  const dRounded = Math.round(d);
  if (dRounded >= 1 && dRounded <= 30) {
    if (Math.abs(1/dRounded - qty) / qty < 0.05) return `Alle ${dRounded} Tage`;
  }
  
  // 2. Alternating Rhythm (e.g., 2 tablets in X days -> every (X/2) days)
  // We look for d such that 2/d is close to qty, with d being odd
  for (let oddD = 3; oddD <= 25; oddD += 2) {
    if (Math.abs(2/oddD - qty) / qty < 0.05) {
      const a = Math.floor(oddD/2);
      const b = Math.ceil(oddD/2);
      return `Alle ${a} & ${b} Tage im Wechsel`;
    }
  }
  
  // 3. Weekly Schedule (X times per week)
  const perWeek = qty * 7;
  const wRounded = Math.round(perWeek);
  if (wRounded >= 2 && wRounded <= 6) {
    if (Math.abs(wRounded/7 - qty) / qty < 0.05) return `${wRounded} mal pro Woche`;
  }

  // 4. Bi-weekly Schedule
  const perTwoWeeks = qty * 14;
  const bwRounded = Math.round(perTwoWeeks);
  if (bwRounded >= 1 && bwRounded <= 13) {
    if (Math.abs(bwRounded/14 - qty) / qty < 0.05) return `${bwRounded} mal alle 2 Wochen`;
  }

  return "";
}

function displayResults(result, model, slackInfo, paramMap) {
  const statusEl = document.getElementById('result-status');
  const sumEl = document.getElementById('result-summary');
  const foodsEl = document.getElementById('result-foods');
  const nutEl = document.getElementById('result-nutrients');
  const proofEl = document.getElementById('result-constraint-proof');
  const matrixContainer = document.getElementById('result-matrix-container');
  
  if (matrixContainer) matrixContainer.style.display = 'block';

  let totalCostFromFoods = 0;
  let violatedCount = 0;
  
  const foodQtys = {};
  for (let key in result) {
    if (key.startsWith('food_')) {
      foodQtys[key] = result[key];
      totalCostFromFoods += result[key] * (appState.foods[parseInt(key.split('_')[1])].preis_pro_100g_cent || 0);
    }
  }

  const achievedNutrients = {};
  for (let key in paramMap) {
    const foodKey = paramMap[key];
    let total = 0;
    for (let varName in foodQtys) {
      const idx = parseInt(varName.split('_')[1]);
      if (key === 'niacin') {
        total += ((appState.foods[idx][foodKey] || 0) + (appState.foods[idx].eiweiss_g || 0) * 180) * foodQtys[varName];
      } else {
        total += (appState.foods[idx][foodKey] || 0) * foodQtys[varName];
      }
    }
    achievedNutrients[key] = total;
  }

  // Calculate Slacks (Gaps) manually if in Manual Mode
  if (appState.manualModeActive) {
    // Reset slackInfo and populate with deviations
    for (let key in appState.constraints) {
      const c = appState.constraints[key];
      if (!c.enabled) continue;
      
      const achieved = achievedNutrients[c.field_prefix || key.replace('_min','').replace('_max','')]; 
      // Note: field_prefix logic might be simplified here depending on data.js
      // Let's use a more robust way to find the base key
      const parts = key.split('_');
      const type = parts.pop();
      const baseKey = parts.join('_');
      const valAchieved = achievedNutrients[baseKey];
      
      let diff = 0;
      if (type === 'min' && valAchieved < c.value - 0.001) {
        diff = c.value - valAchieved;
      } else if (type === 'max' && valAchieved > c.value + 0.001) {
        diff = valAchieved - c.value;
      }
      
      if (diff > 0.001) {
        slackInfo[`slack_${key}`] = diff;
      } else {
        delete slackInfo[`slack_${key}`]; // explicitly clean if OK
      }
    }
    // Also handle Ratios if needed, but for now we focus on standard nutrients
  }

  let relaxedConstraintsHtml = '';

  lastAnalysisData = {
    foodQtys, 
    achievedNutrients,
    constraints: appState.constraints,
    foods: appState.foods,
    _renderArgs: { result, model, slackInfo, paramMap }
  };

  if (slackInfo) {
    for (let key in slackInfo) {
      const rawSlack = appState.manualModeActive ? slackInfo[key] : result[key];
      const amount = (typeof rawSlack === 'number' && Number.isFinite(rawSlack)) ? rawSlack : 0;
      if (amount > 0.001) {
        violatedCount++;
        const cleanCKey = key.replace('slack_ratio_', '').replace('slack_', '');
        const info = appState.constraints[cleanCKey] || appState.ratios[cleanCKey];
        if (!info) continue;
        const isMin = key.includes('min');
        const descText = isMin ? 'unterschritten' : 'überschritten';
        const target = (slackInfo[key] && typeof slackInfo[key].value === 'number') ? slackInfo[key].value : info.value;
        const achieved = isMin ? target - amount : target + amount;

        if (key.includes('ratio')) {
          relaxedConstraintsHtml += `<li><b>${info.label || cleanCKey}</b> (Ratio-Abweichung ${amount.toFixed(3)} ${descText})</li>`;
        } else {
          relaxedConstraintsHtml += `<li><b>${info.label}</b> um ${amount.toFixed(2)} ${info.unit} ${descText} (Ist: ${achieved.toFixed(2)} ${info.unit}, Soll: ${target.toFixed(2)} ${info.unit})</li>`;
        }
      }
    }
  }

  if (violatedCount > 0) {
    statusEl.textContent = `⚠️ ${appState.manualModeActive ? 'Status:' : 'Lösung gefunden, aber'} ${violatedCount} Constraints wurden gelockert!`;
    statusEl.className = 'result-status warning';
    statusEl.style.backgroundColor = '#664400';
  } else {
    statusEl.textContent = appState.manualModeActive ? "✅ Status: Alle Constraints erfüllt" : "✅ Optimale Kombination gefunden – Alle Constraints erfüllt!";
    statusEl.className = 'result-status success';
    statusEl.style.backgroundColor = '';
  }
  
  if (appState.manualModeActive) {
    statusEl.innerHTML += `<span class="manual-active-indicator">● Manueller Modus aktiv</span>`;
  }
  
  sumEl.innerHTML = `
    <div class="summary-card">
      <div class="value">${(totalCostFromFoods / 100).toFixed(2)} €</div>
      <div class="label">Gesamtkosten (pro Tag)</div>
    </div>
  `;
  
  if (violatedCount > 0) {
    sumEl.innerHTML += `
      <div style="background: #4a1a1a; border-left: 4px solid #ff4444; padding: 10px; margin: 10px 0; border-radius: 4px; width:100%;">
        <h4 style="color: #ffaaaa; margin-top:0;">Folgende Parameter waren zu streng:</h4>
        <ul style="margin-bottom:0; color:#ffdddd; padding-left: 20px;">${relaxedConstraintsHtml}</ul>
      </div>
    `;
  }
  
  let totalKcal = 0;
  let foodRows = '';
  const foodPriceData = [];
  const proteinContributors = [];
  let proteinTotal = 0;
  const fiberContributors = [];
  let fiberTotal = 0;

  // Build food rows
  const foodRowsData = [];
  for (let key in foodQtys) {
    const qty100g = foodQtys[key];
    if (qty100g === undefined) continue;
    
    const idx = parseInt(key.split('_')[1]);
    const food = appState.foods[idx];
    const kcal = (food.pro_100g_kcal || 0) * qty100g;
    const cost = qty100g * (food.preis_pro_100g_cent || 0);
    const unit = getFoodUnit(food.lebensmittel);
    const isCountable = unit !== 'g';
    const displayQty = isCountable ? qty100g : qty100g * 100;
    
    foodRowsData.push({ idx, food, qty100g, kcal, cost, unit, isCountable, displayQty });
    totalKcal += kcal;
    foodPriceData.push({ name: food.lebensmittel, contribCost: cost/100, contribKcal: kcal });
    
    const prot = (food.eiweiss_g || 0) * qty100g;
    if (prot > 0) proteinContributors.push({name: food.lebensmittel, contrib: prot});
    proteinTotal += prot;
    
    const fib = (food.ballaststoffe_g || 0) * qty100g;
    if (fib > 0) fiberContributors.push({name: food.lebensmittel, contrib: fib});
    fiberTotal += fib;
  }

  // Define the order of rows
  let orderedRows = [];
  if (appState.manualModeActive && appState.manualOrder) {
    // Preserve the order captured when entering manual mode
    const dataMap = {};
    foodRowsData.forEach(r => dataMap[r.idx] = r);
    orderedRows = appState.manualOrder.map(idx => dataMap[idx]).filter(r => !!r);
  } else {
    // Sort by the current sort state
    const sortCol = lastResultsSortState.col;
    const sortDir = lastResultsSortState.dir;
    orderedRows = [...foodRowsData].sort((a, b) => {
      let va, vb;
      if (sortCol === 'name') { va = a.food.lebensmittel; vb = b.food.lebensmittel; return sortDir * va.localeCompare(vb); }
      if (sortCol === 'qty')  { va = a.displayQty; vb = b.displayQty; }
      else if (sortCol === 'kcal')  { va = a.kcal; vb = b.kcal; }
      else { va = a.cost; vb = b.cost; } // default: cost
      return sortDir * (vb - va);
    });
  }

  for (const row of orderedRows) {
    const { idx, food, qty100g, kcal, cost, unit, isCountable, displayQty } = row;
    const qtyFormatted = isCountable ? displayQty.toFixed(2) : formatFoodQty(food.lebensmittel, displayQty);

    let subInfo = '';
    if (isCountable) {
      const rhythm = getFoodRhythm(displayQty);
      const moon = (displayQty * 30.4375).toFixed(1);
      subInfo = `<br/><small style="color:var(--text3); font-weight:normal;">${rhythm ? `<b>${rhythm}</b> ` : ''}(${moon} / Monat)</small>`;
    }

    const safeName = food.lebensmittel.replace(/'/g, "\\'");
    const qtyInput = appState.manualModeActive 
      ? `<input type="number" step="0.01" class="manual-qty-input" value="${displayQty.toFixed(2)}" onchange="updateManualQuantity(${idx}, ${isCountable ? 'parseFloat(this.value)' : 'parseFloat(this.value)/100'})">`
      : `<span style="font-weight:700; color:var(--accent2);">${qtyFormatted}</span>`;

    const rowClick = appState.manualModeActive ? '' : `onclick="showFoodAnalysis('${safeName}')" style="cursor:pointer;" title="Klicken für Detail-Analyse"`;

    foodRows += `<tr ${rowClick}>
      <td style="padding:0.5rem 0.6rem; border-bottom:1px solid var(--border); font-weight:500; color:var(--accent);">${appState.manualModeActive ? food.lebensmittel : `<u>${food.lebensmittel}</u>`}</td>
      <td style="padding:0.5rem 0.6rem; border-bottom:1px solid var(--border); text-align:right;">${qtyInput} ${unit}${subInfo}</td>
      <td style="padding:0.5rem 0.6rem; border-bottom:1px solid var(--border); text-align:right; color:var(--text3);">${kcal.toFixed(0)} kcal</td>
      <td style="padding:0.5rem 0.6rem; border-bottom:1px solid var(--border); text-align:right; color:var(--green);">${(cost/100).toFixed(cost < 1 ? 4 : 3)} €</td>
      <td style="padding:0.5rem 0.6rem; border-bottom:1px solid var(--border); text-align:right; color:var(--text2);">${totalCostFromFoods > 0 ? (cost/totalCostFromFoods*100).toFixed(cost/totalCostFromFoods*100 < 0.1 ? 2 : 1) : 0} %</td>
    </tr>`;
  }

  renderEfficiencyMatrix(result, model, slackInfo);


  // Energy Breakdown Calculation
  let totalProtKcal = 0, totalCarbKcal = 0, totalFatKcal = 0, totalFiberKcal = 0;
  for (let key in foodQtys) {
    const idx = parseInt(key.split('_')[1]);
    const food = appState.foods[idx];
    const qty100 = foodQtys[key];
    totalProtKcal += (food.eiweiss_g || 0) * qty100 * 4.1;
    totalCarbKcal += (food.kohlenhydrate_g || 0) * qty100 * 4.1;
    totalFatKcal += (food.fett_g || 0) * qty100 * 9;
    totalFiberKcal += (food.ballaststoffe_g || 0) * qty100 * 2;
  }
  const totalKcalMacroSum = totalProtKcal + totalCarbKcal + totalFatKcal + totalFiberKcal;
  const energyBreakdown = [
    { name: "Protein", contrib: totalProtKcal, color: "#3b82f6" },
    { name: "KH", contrib: totalCarbKcal, color: "#f59e0b" },
    { name: "Fett", contrib: totalFatKcal, color: "#ef4444" },
    { name: "Ballaststoffe", contrib: totalFiberKcal, color: "#10b981" }
  ];
  
  // Ensure breakdown total matches totalKcal exactly by adding a "Rest" segment if needed
  if (totalKcal > totalKcalMacroSum + 0.1) {
    energyBreakdown.push({ name: "Andere", contrib: totalKcal - totalKcalMacroSum, color: "#6b7280" });
  } else if (totalKcalMacroSum > totalKcal + 0.1) {
    // If macro sum is higher, we scale them down to match totalKcal to avoid negative "other"
    const scale = totalKcal / totalKcalMacroSum;
    energyBreakdown.forEach(b => b.contrib *= scale);
  }

  // Fat Breakdown Calculation
  let totalSFA = 0, totalMUFA = 0, totalPUFA = 0;
  const fatContributors = [];
  let totalFatDiet = 0;
  for (let key in foodQtys) {
    const idx = parseInt(key.split('_')[1]);
    const food = appState.foods[idx];
    const qty100 = foodQtys[key];
    totalSFA += (food.ges_fett_g || 0) * qty100;
    totalMUFA += (food.einfach_ungesaettigt_g || 0) * qty100;
    totalPUFA += ((food.o6 || 0) + (food.o3ala || 0) + (food.o3epa_dha || 0)) * qty100;
    
    const fVal = (food.fett_g || 0) * qty100;
    if (fVal > 0) {
      fatContributors.push({ name: food.lebensmittel, contrib: fVal });
      totalFatDiet += fVal;
    }
  }
  
  const totalKnownFatSum = totalSFA + totalMUFA + totalPUFA;
  const fatBreakdown = [
    { name: "Gesättigt (SFA)", contrib: totalSFA, color: "#ef4444" },
    { name: "Einfach unges.", contrib: totalMUFA, color: "#f59e0b" },
    { name: "Mehrfach unges.", contrib: totalPUFA, color: "#22c55e" }
  ];

  // Map gap between totalFatfield and specific fatty acids
  if (totalFatDiet > totalKnownFatSum + 0.01) {
    fatBreakdown.push({ name: "Andere/Unbekannt", contrib: totalFatDiet - totalKnownFatSum, color: "#6b7280" });
  }

  function generateFixedPieChart(contributors, totalVal, unit, label) {
    if (!contributors || contributors.length === 0 || Math.abs(totalVal) < 0.0001) return '';
    let svgPaths = '';
    let cumulativePercent = 0;
    contributors.forEach(c => {
      const pct = c.contrib / totalVal;
      if (pct < 0.001) return;
      const start = getCoordinatesForPercent(cumulativePercent);
      const end = getCoordinatesForPercent(cumulativePercent + pct);
      const largeArc = pct > 0.5 ? 1 : 0;
      const pathData = `M ${start[0]} ${start[1]} A 1 1 0 ${largeArc} 1 ${end[0]} ${end[1]} L 0 0`;
      svgPaths += `<path d="${pathData}" fill="${c.color}" class="pie-slice"><title>${c.name}: ${(pct*100).toFixed(1)}% (${c.contrib.toFixed(1)} ${unit})</title></path>`;
      cumulativePercent += pct;
    });
    return `<div class="pie-wrapper">
      <div style="font-weight:600; color:var(--text); margin-bottom:4px; font-size:0.9rem;">${label}</div>
      <div class="pie-svg-container"><svg viewBox="-1 -1 2 2">${svgPaths}</svg></div>
      <div style="font-size:0.85rem; color:var(--text3); font-weight:700; margin-top:4px;">${totalVal.toFixed(0)} ${unit}</div>
    </div>`;
  }

  const costContributors = foodPriceData.map(f => ({ name: f.name, contrib: f.contribCost }));
  const kcalContributors = foodPriceData.map(f => ({ name: f.name, contrib: f.contribKcal }));
  const dashboardHtml = `<div class="dashboard-flex">
    ${generateSVGPieChart(costContributors, totalCostFromFoods/100, '€', 'Kosten')}
    ${generateSVGPieChart(kcalContributors, totalKcal, 'kcal', 'Energie (Quellen)')}
    ${generateFixedPieChart(energyBreakdown, totalKcal, 'kcal', 'Energie (Makros)')}
    ${generateSVGPieChart(proteinContributors, proteinTotal, 'g', 'Eiweiß (Quellen)')}
    ${generateFixedPieChart(fatBreakdown, totalFatDiet, 'g', 'Fett (Qualität)')}
    ${generateSVGPieChart(fatContributors, totalFatDiet, 'g', 'Fett (Quellen)')}
    ${generateSVGPieChart(fiberContributors, fiberTotal, 'g', 'Ballaststoffe')}
  </div>`;

  foodsEl.innerHTML = `
    ${dashboardHtml}
    <h3 style="margin-bottom:0.8rem;">🥗 Wähle folgende Lebensmittelmengen:</h3>
    <table id="results-food-table" style="width:100%; border-collapse:collapse; font-size:0.85rem;">
      <thead><tr>
        ${ (() => {
          const rSort = (col) => lastResultsSortState.col === col ? (lastResultsSortState.dir === 1 ? '↓' : '↑') : '↕';
          const thHtml = (col, label) => `<th onclick="sortResultsBy('${col}')" style="text-align:${col==='name'?'left':'right'}; padding:0.4rem 0.6rem; color:var(--text2); border-bottom:2px solid var(--border); cursor:pointer; user-select:none;">${label} <span>${rSort(col)}</span></th>`;
          return `
          ${thHtml('name', 'Lebensmittel')}
          ${thHtml('qty', 'Menge')}
          ${thHtml('kcal', 'Kcal')}
          ${thHtml('cost', 'Kosten')}
          ${thHtml('anteil', 'Anteil')}
          `;
        })() }
      </tr></thead>
      <tbody>${foodRows}</tbody>
      <tfoot><tr>
        <td style="padding:0.5rem 0.6rem; border-top:2px solid var(--border); font-weight:700;">Gesamt</td>
        <td style="padding:0.5rem 0.6rem; border-top:2px solid var(--border); text-align:right;"></td>
        <td style="padding:0.5rem 0.6rem; border-top:2px solid var(--border); text-align:right; font-weight:700;">${totalKcal.toFixed(0)} kcal</td>
        <td style="padding:0.5rem 0.6rem; border-top:2px solid var(--border); text-align:right; font-weight:700; color:var(--green);">${(totalCostFromFoods/100).toFixed(2)} €</td>
        <td style="padding:0.5rem 0.6rem; border-top:2px solid var(--border); text-align:right;">100%</td>
      </tr></tfoot>
    </table>
  `;

  let proofRows = '';
  const constraintGroups = {};
  const proofTargetKcal = appState.constraints.energy_min ? appState.constraints.energy_min.value : totalKcal;
  const proofAthleteScale = Math.max(1, proofTargetKcal / 2500);
  const proofScaleFields = ['natrium_mg', 'chlorid_mg', 'phosphor_mg', 'calcium_mg', 'magnesium_mg', 'eisen_ug', 'zink_ug', 'kupfer_ug', 'mangan_ug', 'vitamin_b3_ug', 'vitamin_b6_ug', 'vitamin_c_ug'];
  for (let key in appState.constraints) {
    const c = appState.constraints[key];
    if (!c.enabled) continue;
    const parts = key.split('_');
    const type = parts.pop();
    const baseKey = parts.join('_');
    let effVal = Number(c.value);
    if (key === 'sugar_max' || (c.field === 'zucker_g' && type === 'max')) {
      effVal = window.NutritionOptCore ? window.NutritionOptCore.getSugarMaxForCalories(proofTargetKcal, effVal) : effVal;
    } else if (key === 'uric_acid_max' || (c.field === 'harnsaeure_aequiv_mg' && type === 'max')) {
      effVal = window.NutritionOptCore ? window.NutritionOptCore.getUricMaxForCalories(proofTargetKcal, effVal) : effVal;
    } else if (type === 'max' && proofScaleFields.includes(c.field)) {
      effVal *= proofAthleteScale;
    }
    if (!constraintGroups[baseKey]) constraintGroups[baseKey] = { label: c.label.replace(' min','').replace(' max',''), unit: c.unit };
    constraintGroups[baseKey][type] = Number(effVal.toFixed(2));
    constraintGroups[baseKey]['achieved'] = achievedNutrients[baseKey] !== undefined ? achievedNutrients[baseKey] : null;
  }

  for (let baseKey in constraintGroups) {
    const g = constraintGroups[baseKey];
    const achieved = g.achieved;
    if (achieved === null) continue;
    const minVal = g.min !== undefined ? g.min : null;
    const maxVal = g.max !== undefined ? g.max : null;
    const ok = (minVal === null || achieved >= minVal - 0.001) && (maxVal === null || achieved <= maxVal + 0.001);
    const statusIcon = ok ? '✅' : '❌';
    const statusClass = ok ? 'proof-ok' : 'proof-fail';
    
    let gapHtml = '';
    if (appState.manualModeActive) {
      const slackKey = `slack_${baseKey}_min` in slackInfo ? `slack_${baseKey}_min` : (`slack_${baseKey}_max` in slackInfo ? `slack_${baseKey}_max` : null);
      if (slackKey) {
        const type = slackKey.endsWith('min') ? 'neg' : 'pos';
        gapHtml = `<span class="gap-indicator gap-${type}">${type==='neg'?'-':'+'}${slackInfo[slackKey].toFixed(2)} ${g.unit}</span>`;
      } else {
        gapHtml = `<span class="gap-indicator gap-ok">OK</span>`;
      }
    }

    const nutrientKey = Object.keys(paramMap).find(k => k === baseKey);
    const foodDataKey = nutrientKey ? paramMap[nutrientKey] : null;
    let contributorsHtml = '';
    if (foodDataKey) {
      const contributors = [];
      let totalContrib = 0;
      for (let varName in foodQtys) {
        const idx = parseInt(varName.split('_')[1]);
        const subFood = appState.foods[idx];
        const rawContrib = (baseKey === 'niacin')
          ? ((subFood[foodDataKey] || 0) + (subFood.eiweiss_g || 0) * 180)
          : (subFood[foodDataKey] || 0);
        const contrib = rawContrib * foodQtys[varName];
        const unit = getFoodUnit(subFood.lebensmittel);
        const finalQty = (unit === 'g') ? foodQtys[varName] * 100 : foodQtys[varName];
        if (contrib > 0.0001) {
          contributors.push({ name: subFood.lebensmittel, contrib, qty: finalQty });
          totalContrib += contrib;
        }
      }
      contributors.sort((a, b) => b.contrib - a.contrib);
      if (contributors.length > 0) {
        contributorsHtml = `<details class="proof-details">
          <summary>Herleitung / Diagramm (${contributors.length} Lm.)</summary>
          ${generateChartHTML(contributors, totalContrib, g.unit, `Anteile (${totalContrib.toFixed(2)} ${g.unit}):`)}
          ${buildRatioTable(contributors, g.unit)}
        </details>`;
      }
    }

    proofRows += `<tr class="${statusClass}">
      <td class="proof-label">${g.label}</td>
      <td class="proof-unit">${g.unit}</td>
      <td class="proof-bound">${minVal !== null ? `≥ ${minVal}` : '–'}</td>
      <td class="proof-bound">${maxVal !== null ? `≤ ${maxVal}` : '–'}</td>
      <td class="proof-achieved">${achieved.toFixed(4)}</td>
      <td>${generateRangeBulletHTML(minVal, maxVal, achieved)}</td>
      <td class="proof-status">${statusIcon}</td>
      <td class="proof-expand">${contributorsHtml}</td>
    </tr>`;
  }

  const getRatioData = (type) => {
    let numTotal = 0, denTotal = 0;
    const numContributors = [], denContributors = [];
    for (let varName in foodQtys) {
      const idx = parseInt(varName.split('_')[1]);
      const food = appState.foods[idx];
      const qty100 = foodQtys[varName];
      let nVal = 0, dVal = 0;
      if (type === 'omega') { nVal = food.o6||0; dVal = (food.o3ala||0)+(food.o3epa_dha||0); }
      else if (type === 'fat_pct') { nVal = (food.fett_g||0)*9; dVal = food.pro_100g_kcal||0; }
      else if (type === 'sat_fat_pct') { nVal = food.ges_fett_g||0; dVal = food.fett_g||1; }
      else if (type === 'ph_ca') { nVal = food.phosphor_mg||0; dVal = food.calcium_mg||1; }
      else if (type === 'zn_cu') { nVal = food.zink_ug||0; dVal = food.kupfer_ug||1; }
      else if (type === 'vit_e_pufa') { 
        nVal = (food.vitamin_e_ug||0) / 1000; 
        dVal = (food.o6||0) + (food.o3ala||0) + (food.o3epa_dha||0); 
        dVal = dVal || 0.0001; // prevent div/0
      }
      else if (type === 'vit_b1_kcal') { nVal = food.vitamin_b1_ug||0; dVal = food.pro_100g_kcal||0.0001; }
      else if (type === 'vit_b2_kcal') { nVal = food.vitamin_b2_ug||0; dVal = food.pro_100g_kcal||0.0001; }
      else if (type === 'vit_b3_kcal') { nVal = (food.vitamin_b3_ug||0) + (food.eiweiss_g||0)*180; dVal = food.pro_100g_kcal||0.0001; }
      else if (type === 'protein_pct') { nVal = (food.eiweiss_g||0)*4.1; dVal = food.pro_100g_kcal||0.0001; }
      else if (type === 'k_na') { nVal = food.kalium_mg||0; dVal = food.natrium_mg||0.0001; }
      else if (type === 'wasser_kcal') { 
        nVal = food.wasser_g !== undefined ? (food.wasser_g || 0) : Math.max(0, 100 - ((food.eiweiss_g||0) + (food.kohlenhydrate_g||0) + (food.fett_g||0) + (food.ballaststoffe_g||0) + (food.salz_g||0))); 
        dVal = food.pro_100g_kcal||0.0001; 
      }
      else if (type === 'fiber_kcal') {
        nVal = food.ballaststoffe_g || 0;
        dVal = (food.pro_100g_kcal || 0) / 1000;
      }
      nVal *= qty100; dVal *= qty100;
      numTotal += nVal; denTotal += dVal;
      const unit = getFoodUnit(food.lebensmittel);
      const breakdownQty = (unit === 'g') ? qty100 * 100 : qty100;
      if (nVal > 0.0001) numContributors.push({ name: food.lebensmittel, contrib: nVal, qty: breakdownQty });
      if (dVal > 0.0001) denContributors.push({ name: food.lebensmittel, contrib: dVal, qty: breakdownQty });
    }
    numContributors.sort((a,b) => b.contrib - a.contrib);
    denContributors.sort((a,b) => b.contrib - a.contrib);
    const achieved = denTotal > 0.00001 ? (numTotal / denTotal) * (type.includes('pct') ? 100 : 1) : null;
    let l1='', l2='', u1='', u2='';
    if(type==='omega'){ l1='Omega 6'; l2='Omega 3'; u1='g'; u2='g'; }
    else if(type==='fat_pct'){ l1='Kcal Fett'; l2='Kcal Gesamt'; u1='kcal'; u2='kcal'; }
    else if(type==='sat_fat_pct'){ l1='Ges.Fett'; l2='Fett'; u1='g'; u2='g'; }
    else if(type==='ph_ca'){ l1='P'; l2='Ca'; u1='mg'; u2='mg'; }
    else if(type==='zn_cu'){ l1='Zn'; l2='Cu'; u1='µg'; u2='µg'; }
    else if(type==='vit_e_pufa'){ l1='Vit E'; l2='PUFA'; u1='mg'; u2='g'; }
    else if(type==='vit_b1_kcal'){ l1='B1'; l2='Kcal'; u1='µg'; u2='kcal'; }
    else if(type==='vit_b2_kcal'){ l1='B2'; l2='Kcal'; u1='µg'; u2='kcal'; }
    else if(type==='vit_b3_kcal'){ l1='B3'; l2='Kcal'; u1='µg'; u2='kcal'; }
    else if(type==='protein_pct'){ l1='Kcal Protein'; l2='Kcal Gesamt'; u1='kcal'; u2='kcal'; }
    else if(type==='k_na'){ l1='K'; l2='Na'; u1='mg'; u2='mg'; }
    else if(type==='wasser_kcal'){ l1='Wasser'; l2='Kcal'; u1='g'; u2='kcal'; }
    else if(type==='fiber_kcal'){ l1='Ballaststoffe'; l2='1000 kcal'; u1='g'; u2='1000kcal'; }
    return { achieved, numContributors, denContributors, numTotal, denTotal, l1, l2, u1, u2 };
  };

  const ratioChecks = [
    { key: 'omega_ratio_max', label: 'Omega6:Omega3', typeVal: 'omega', type: 'max', unit: 'o6:o3' },
    { key: 'fat_percent_min', label: 'Fettanteil min %', typeVal: 'fat_pct', type: 'min', unit: '%' },
    { key: 'fat_percent_max', label: 'Fettanteil max %', typeVal: 'fat_pct', type: 'max', unit: '%' },
    { key: 'sat_fat_percent_max', label: 'Ges.Fett vom Fett', typeVal: 'sat_fat_pct', type: 'max', unit: '%' },
    { key: 'ph_ca_min', label: 'Ph:Ca min', typeVal: 'ph_ca', type: 'min', unit: 'Ph:Ca' },
    { key: 'ph_ca_max', label: 'Ph:Ca max', typeVal: 'ph_ca', type: 'max', unit: 'Ph:Ca' },
    { key: 'zn_cu_min', label: 'Zn:Cu min', typeVal: 'zn_cu', type: 'min', unit: 'Zn:Cu' },
    { key: 'zn_cu_max', label: 'Zn:Cu max', typeVal: 'zn_cu', type: 'max', unit: 'Zn:Cu' },
    { key: 'vit_e_pufa_min', label: 'Vit E pro g PUFA', typeVal: 'vit_e_pufa', type: 'min', unit: 'mg/g' },
    { key: 'vit_b1_kcal_min', label: 'Vit B1 pro kcal', typeVal: 'vit_b1_kcal', type: 'min', unit: 'µg/kcal' },
    { key: 'vit_b2_kcal_min', label: 'Vit B2 pro kcal', typeVal: 'vit_b2_kcal', type: 'min', unit: 'µg/kcal' },
    { key: 'vit_b3_kcal_min', label: 'Vit B3-Äquiv pro kcal', typeVal: 'vit_b3_kcal', type: 'min', unit: 'µg/kcal' },
    { key: 'protein_percent_min', label: 'Proteinanteil %', typeVal: 'protein_pct', type: 'min', unit: '%' },
    { key: 'k_na_min', label: 'K:Na min', typeVal: 'k_na', type: 'min', unit: 'K:Na' },
    { key: 'wasser_kcal_min', label: 'Wasser pro kcal', typeVal: 'wasser_kcal', type: 'min', unit: 'g/kcal' },
    { key: 'fiber_kcal_min', label: 'Ballaststoffe / 1000 kcal', typeVal: 'fiber_kcal', type: 'min', unit: 'g/1000kcal' }
  ];

  for (const rc of ratioChecks) {
    if (!appState.ratios[rc.key] || !appState.ratios[rc.key].enabled) continue;
    const rData = getRatioData(rc.typeVal);
    const target = appState.ratios[rc.key].value;
    const ach = rData.achieved;
    if (ach === null) continue;

    // Manual Slack for ratios
    if (appState.manualModeActive) {
      let diff = 0;
      if (rc.type === 'min' && ach < target - 0.001) {
        diff = target - ach;
      } else if (rc.type === 'max' && ach > target + 0.001) {
        diff = ach - target;
      }
      const slackKey = `slack_ratio_${rc.key}`;
      if (diff > 0.001) {
        if (!slackInfo[slackKey]) {
            slackInfo[slackKey] = diff;
            violatedCount++; // Increment here since this part is after the initial violatedCount loop
        }
      } else {
        if (slackInfo[slackKey]) {
            delete slackInfo[slackKey];
            violatedCount = Math.max(0, violatedCount - 1);
        }
      }
    }

    const ok = rc.type === 'max' ? ach <= target + 0.001 : ach >= target - 0.001;
    const statusClass = ok ? 'proof-ok' : 'proof-fail';
    
    let gapHtml = '';
    if (appState.manualModeActive) {
      const slackKey = `slack_ratio_${rc.key}`;
      const diff = slackInfo[slackKey];
      if (diff > 0.001) {
        gapHtml = `<span class="gap-indicator ${rc.type === 'min' ? 'gap-neg' : 'gap-pos'}">${rc.type === 'min' ? '-' : '+'}${diff.toFixed(3)}</span>`;
      } else {
        gapHtml = `<span class="gap-indicator gap-ok">OK</span>`;
      }
    }

    proofRows += `<tr class="${statusClass}">
      <td class="proof-label">${rc.label} ${gapHtml}</td>
      <td class="proof-unit">${rc.unit}</td>
      <td class="proof-bound">${rc.type==='min'?`≥ ${target}`:'–'}</td>
      <td class="proof-bound">${rc.type==='max'?`≤ ${target}`:'–'}</td>
      <td class="proof-achieved">${ach.toFixed(4)}</td>
      <td>${generateRangeBulletHTML(rc.type==='min'?target:null, rc.type==='max'?target:null, ach)}</td>
      <td class="proof-status">${ok?'✅':'❌'}</td>
      <td class="proof-expand"><details class="proof-details"><summary>Herleitung</summary>
        <div class="ratio-charts-flex">
          ${generateChartHTML(rData.numContributors, rData.numTotal, rData.u1, `${rData.l1}`)}
          ${buildRatioTable(rData.numContributors, rData.u1)}
          ${generateChartHTML(rData.denContributors, rData.denTotal, rData.u2, `${rData.l2}`)}
          ${buildRatioTable(rData.denContributors, rData.u2)}
        </div>
      </details></td>
    </tr>`;
  }

  // Render informational disabled ratios separately at the bottom of the proof table
  for (const rc of ratioChecks) {
    if (appState.ratios[rc.key] && appState.ratios[rc.key].enabled) continue;
    const rData = getRatioData(rc.typeVal);
    if (rData.achieved === null) continue;
    const target = appState.ratios[rc.key] ? appState.ratios[rc.key].value : '–';
    proofRows += `<tr style="opacity:0.65;">
      <td class="proof-label">${rc.label} <span style="font-size:0.72rem; color:var(--text3);">(informativ, deaktiviert)</span></td>
      <td class="proof-unit">${rc.unit}</td>
      <td class="proof-bound">${rc.type==='min' ? '≥ ' + target : '–'}</td>
      <td class="proof-bound">${rc.type==='max' ? '≤ ' + target : '–'}</td>
      <td class="proof-achieved">${rData.achieved.toFixed(3)}</td>
      <td></td>
      <td class="proof-status">ℹ️</td>
      <td class="proof-expand"></td>
    </tr>`;
  }

  // Evaluate via DOM-free NutritionOptCore for structured KPIs + Diagnosis + window.__lastResult
  if (window.NutritionOptCore) {
    const qtyByIdx = {};
    for (let varName in foodQtys) {
      const idx = parseInt(varName.split('_')[1], 10);
      if (Number.isFinite(idx)) qtyByIdx[idx] = foodQtys[varName];
    }
    const coreEval = window.NutritionOptCore.evaluateQuantities(appState, qtyByIdx, { useNiacinEquivalents: true });
    window.__lastResult = coreEval;

    const kpisEl = document.getElementById('result-kpis');
    if (kpisEl) {
      const m = coreEval.macros || {};
      const ach = coreEval.achieved || {};
      const hardTotal = coreEval.hardTotalCount || 0;
      const hardOk = coreEval.hardMetCount || 0;
      const ratioTotal = coreEval.ratioTotalCount || 0;
      const ratioOk = coreEval.ratioMetCount || 0;
      const uricLim = appState.constraints.uric_acid_max ? appState.constraints.uric_acid_max.value : 500;
      const selenMin = (appState.constraints.selen_min && appState.constraints.selen_min.enabled) ? appState.constraints.selen_min.value : 70;
      kpisEl.style.display = 'grid';
      kpisEl.innerHTML = `
        <div class="kpi-card ${hardOk === hardTotal ? 'kpi-ok' : 'kpi-bad'}">
          <span class="kpi-label">Tageskosten</span>
          <span class="kpi-val">${(totalCostFromFoods / 100).toFixed(2)} €</span>
          <span class="kpi-sub">Hard: ${hardOk}/${hardTotal} · Ratios: ${ratioOk}/${ratioTotal}</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Energie & Protein</span>
          <span class="kpi-val">${(coreEval.totalKcal || 0).toFixed(0)} kcal</span>
          <span class="kpi-sub">Protein: ${(m.proteinG || 0).toFixed(1)} g · KH: ${(m.carbsG || 0).toFixed(1)} g</span>
        </div>
        <div class="kpi-card ${(m.fatPct9 || 0) <= 35.1 ? 'kpi-ok' : 'kpi-warn'}">
          <span class="kpi-label">Fett & Ballaststoffe</span>
          <span class="kpi-val">${(m.fatG || 0).toFixed(1)} g (${(m.fatPct9 || 0).toFixed(1)}%)</span>
          <span class="kpi-sub">Zucker: ${(m.sugarG || 0).toFixed(1)} g · Ballastst.: ${(m.fiberG || 0).toFixed(1)} g</span>
        </div>
        <div class="kpi-card ${(ach.uric_acid || 0) <= uricLim + 0.1 ? 'kpi-ok' : 'kpi-bad'}">
          <span class="kpi-label">Harnsäure</span>
          <span class="kpi-val">${(ach.uric_acid || 0).toFixed(1)} mg</span>
          <span class="kpi-sub">Limit: ${uricLim} mg</span>
        </div>
        <div class="kpi-card ${(ach.selen || 0) >= selenMin - 0.1 ? 'kpi-ok' : 'kpi-warn'}">
          <span class="kpi-label">Selen & Zink</span>
          <span class="kpi-val">${(ach.selen || 0).toFixed(1)} µg</span>
          <span class="kpi-sub">Zink: ${((ach.zink || 0) / 1000).toFixed(2)} mg</span>
        </div>`;
    }

    const diagEl = document.getElementById('result-diagnosis');
    if (diagEl) {
      if (coreEval.violations && coreEval.violations.length > 0) {
        diagEl.style.display = 'block';
        diagEl.className = coreEval.allHardMet ? 'diag-box diag-warn' : 'diag-box';
        diagEl.innerHTML = '<h4>🔍 Engpass-Diagnose (Top-Verursacher)</h4>' + coreEval.violations.map(v => {
          const topStr = (v.topContributors || []).map(c => `${c.name} (${c.value.toFixed(1)})`).join(', ');
          return `<div class="diag-item"><strong>${v.label}:</strong> Ist ${Number(v.achieved).toFixed(2)} vs. ${v.type === 'min' ? '≥' : '≤'} ${Number(v.limit).toFixed(2)} ${v.unit}${topStr ? ` — <em>Hauptquellen: ${topStr}</em>` : ''}</div>`;
        }).join('');
      } else {
        diagEl.style.display = 'none';
        diagEl.innerHTML = '';
      }
    }
  }

  const totalConstraints = Object.values(appState.constraints).filter(c => c.enabled).length + Object.values(appState.ratios).filter(r => r && r.enabled).length;
  proofEl.innerHTML = `
    <h3 style="margin-bottom:0.8rem; display:flex; justify-content:space-between; align-items:center;">
      <span>📋 Constraint-Beweis (${Math.max(0, totalConstraints - violatedCount)}/${totalConstraints} aktive Constraints erfüllt)</span>
      <button class="toggle-all-charts-btn" onclick="toggleAllCharts(this)">📊 Alle Diagramme einblenden</button>
    </h3>
    <div class="table-wrapper" style="max-height:60vh;"><table class="proof-table">
        <thead><tr><th>Constraint</th><th>Einheit</th><th>Min</th><th>Max</th><th>Erreicht</th><th>Bereich</th><th>Status</th><th>Details</th></tr></thead>
        <tbody>${proofRows}</tbody>
    </table></div>`;
  nutEl.innerHTML = `<h3>Nährwert-Zusammenfassung</h3><p>Erreichte Kalorien: <b>${totalKcal.toFixed(0)} kcal</b></p>`;
}

// --- HELPER FUNCTIONS FOR RESULTS DISPLAY (Scoping Fix) ---

function getFoodColor(name, alpha = 1) {
    let hash = 0;
    for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
    return `hsla(${Math.abs(hash) % 360}, 65%, 45%, ${alpha})`;
}

let matrixSortCol = "preis_pro_100g_cent";
let matrixSortDir = -1;

window.sortEfficiencyMatrix = function(col) {
  if (matrixSortCol === col) matrixSortDir *= -1;
  else { matrixSortCol = col; matrixSortDir = -1; }
  if (window.lastResult) { renderEfficiencyMatrix(window.lastResult, window.lastModel, window.lastSlackInfo); }
}

function renderEfficiencyMatrix(result, model, slackInfo) {
    window.lastResult = result; window.lastModel = model; window.lastSlackInfo = slackInfo;
    const thead = document.getElementById('matrix-thead');
    const tbody = document.getElementById('matrix-tbody');
    if (!thead || !tbody) return;

    const foodQtys = {};
    for (let key in result) {
      if (key.startsWith('food_')) {
        const idx = parseInt(key.split('_')[1]);
        foodQtys[idx] = result[key];
      }
    }

    const activeFoodIndices = Object.keys(foodQtys).filter(idx => foodQtys[idx] > 0.0001 || appState.manualModeActive);
    const getFoodUnit = (fName) => ((fName && (fName.includes("Kapsel") || fName.includes("Tablette") || fName.includes("Zehe") || fName.includes("Stück"))) ? "Stk" : "g");
    activeFoodIndices.sort((a, b) => {
        let valA = 0, valB = 0;
        if (matrixSortCol === "lebensmittel") {
            valA = appState.foods[a].lebensmittel;
            valB = appState.foods[b].lebensmittel;
            return matrixSortDir * valA.localeCompare(valB);
        } else if (matrixSortCol === "Menge") {
            valA = foodQtys[a]; valB = foodQtys[b];
        } else {
            valA = (appState.foods[a][matrixSortCol] || 0) * foodQtys[a];
            valB = (appState.foods[b][matrixSortCol] || 0) * foodQtys[b];
        }
        return matrixSortDir * (valA > valB ? 1 : valA < valB ? -1 : 0);
    });


    const achieved = {};
    keysConfig.forEach(cfg => {
      let sum = 0;
      activeFoodIndices.forEach(idx => {
        sum += (appState.foods[idx][cfg.key] || 0) * foodQtys[idx];
      });
      achieved[cfg.key] = sum;
    });

    const getSortArrow = (col) => matrixSortCol === col ? (matrixSortDir === 1 ? '▲' : '▼') : '';
    let headerHtml = `<tr><th style="min-width:140px; text-align:left; cursor:pointer;" onclick="sortEfficiencyMatrix('lebensmittel')">Lebensmittel ${getSortArrow('lebensmittel')}</th><th style="cursor:pointer;" onclick="sortEfficiencyMatrix('Menge')">Menge ${getSortArrow('Menge')}</th>`;
    keysConfig.forEach(cfg => { headerHtml += `<th style="cursor:pointer;" onclick="sortEfficiencyMatrix('${cfg.key}')">${cfg.label} ${getSortArrow(cfg.key)}<br/><small>${cfg.unit}</small></th>`; });
    headerHtml += `</tr>`;
    thead.innerHTML = headerHtml;

    let bodyHtml = '';
    activeFoodIndices.forEach(idx => {
      const food = appState.foods[idx];
      const qty = foodQtys[idx];
      const unit = getFoodUnit(food.lebensmittel);
      const displayQty = unit === 'g' ? (qty * 100).toFixed(1) : qty.toFixed(2);
      bodyHtml += `<tr><td style="text-align:left; font-weight:700;">${food.lebensmittel}</td><td style="font-family:monospace;">${displayQty} ${unit}</td>`;

      keysConfig.forEach(cfg => {
        const val = (food[cfg.key] || 0) * qty;
        const totalAchieved = achieved[cfg.key] || 0.0001;
        const contribPct = (val / totalAchieved) * 100;
        let alpha = 0;
        if (contribPct > 1) alpha = 0.05;
        if (contribPct > 10) alpha = 0.15;
        if (contribPct > 30) alpha = 0.35;
        if (contribPct > 60) alpha = 0.6;
        const bgColor = `rgba(108, 92, 231, ${alpha})`;
        const color = alpha > 0.4 ? '#fff' : 'inherit';
        bodyHtml += `<td style="background:${bgColor}; color:${color}; font-family:monospace;">${val < 1 ? val.toFixed(2) : Math.round(val)}</td>`;
      });
      bodyHtml += `</tr>`;
    });
    tbody.innerHTML = bodyHtml;
}

function getCoordinatesForPercent(percent) {
    return [Math.cos(2 * Math.PI * percent), Math.sin(2 * Math.PI * percent)];
}

function generateSVGPieChart(contributors, totalVal, unit, label) {
    if (!contributors || contributors.length === 0 || Math.abs(totalVal) < 0.0001) return '';
    let svgPaths = '';
    let cumulativePercent = 0;
    const sorted = [...contributors].sort((a,b) => b.contrib - a.contrib);
    sorted.forEach(c => {
      const pct = c.contrib / totalVal;
      if (pct < 0.005) return;
      const safeId = c.name.replace(/[^a-zA-Z0-9]/g, '_');
      const safeName = c.name.replace(/'/g, "\\'");
      const valStr = unit === '€' ? c.contrib.toFixed(c.contrib < 0.01 && c.contrib > 0 ? 4 : 2) : c.contrib.toFixed(1);
      const hoverEvents = `onmouseover="document.querySelectorAll('.row-${safeId}').forEach(r => r.classList.add('chart-hover-focus'))" onmouseout="document.querySelectorAll('.row-${safeId}').forEach(r => r.classList.remove('chart-hover-focus'))"`;
      const clickEvent = `onclick="showFoodAnalysis('${safeName}')"`;
      if (pct > 0.999) {
        svgPaths += `<circle cx="0" cy="0" r="1" fill="${getFoodColor(c.name)}" class="pie-slice" ${hoverEvents} ${clickEvent}><title>${c.name}: 100%</title></circle>`;
        return;
      }
      const start = getCoordinatesForPercent(cumulativePercent);
      const end = getCoordinatesForPercent(cumulativePercent + pct);
      const largeArc = pct > 0.5 ? 1 : 0;
      const pathData = `M ${start[0]} ${start[1]} A 1 1 0 ${largeArc} 1 ${end[0]} ${end[1]} L 0 0`;
      svgPaths += `<path d="${pathData}" fill="${getFoodColor(c.name)}" class="pie-slice" ${hoverEvents} ${clickEvent}><title>${c.name}: ${(pct*100).toFixed(1)}% (${valStr} ${unit})</title></path>`;
      cumulativePercent += pct;
    });
    return `<div class="pie-wrapper"><div style="font-weight:600; color:var(--text); margin-bottom:4px; font-size:0.9rem;">${label}</div><div class="pie-svg-container"><svg viewBox="-1 -1 2 2">${svgPaths}</svg></div><div style="font-size:0.85rem; color:var(--text3); font-weight:700; margin-top:4px;">${unit === '€' ? totalVal.toFixed(2) : totalVal.toFixed(1)} ${unit}</div></div>`;
}

function generateChartHTML(contributors, totalVal, unit, label) {
    if (!contributors || contributors.length === 0 || Math.abs(totalVal) < 0.0001) return '';
    let chartHtml = `<div class="nutrient-chart-wrapper"><div class="nutrient-chart-label">${label}</div><div class="nutrient-chart-container">`;
    contributors.forEach(c => {
      const pct = (c.contrib / totalVal) * 100;
      if (pct < 0.5) return;
      const safeId = c.name.replace(/[^a-zA-Z0-9]/g, '_');
      const safeName = c.name.replace(/'/g, "\\'");
      chartHtml += `<div class="chart-segment" style="width: ${pct.toFixed(2)}%; background-color: ${getFoodColor(c.name)};"
        onmouseover="document.querySelectorAll('.row-${safeId}').forEach(r => r.classList.add('chart-hover-focus'))"
        onmouseout="document.querySelectorAll('.row-${safeId}').forEach(r => r.classList.remove('chart-hover-focus'))"
        onclick="showFoodAnalysis('${safeName}')"
      ><div class="chart-tooltip">${c.name}: ${pct.toFixed(1)}% (${c.contrib.toFixed(unit === '€' && c.contrib < 0.01 && c.contrib > 0 ? 4 : 2)} ${unit})</div></div>`;
    });
    chartHtml += `</div></div>`;
    return chartHtml;
}

function generateRangeBulletHTML(min, max, achieved) {
    let graphMax = max !== null ? Math.max(max * 1.2, achieved * 1.1) : Math.max(min * 1.5, achieved * 1.1);
    if (graphMax <= 0) graphMax = 1;
    let targetMinPct = min !== null ? (min / graphMax) * 100 : 0;
    let targetMaxPct = max !== null ? (max / graphMax) * 100 : 100;
    let achPct = Math.min((achieved / graphMax) * 100, 100);
    return `<div class="bullet-wrapper" title="Min: ${min!==null?min:'-'}, Max: ${max!==null?max:'-'}, Ist: ${achieved.toFixed(2)}">
        <div class="bullet-good-zone" style="left: ${targetMinPct}%; width: ${targetMaxPct - targetMinPct}%;"></div>
        <div class="bullet-value-bar" style="width: ${achPct}%;"></div>
        <div class="bullet-marker" style="left: ${targetMinPct}%;"></div>
        ${max !== null ? `<div class="bullet-marker" style="left: ${targetMaxPct}%;"></div>` : ''}
      </div>`;
}

function buildRatioTable(contributors, unit) {
    return `<table class="proof-contrib-table" style="margin-bottom:12px;">
        <thead><tr><th>Lebensmittel</th><th>Menge</th><th>Beitrag</th></tr></thead>
        <tbody>${contributors.map(c => {
          const safeId = c.name.replace(/[^a-zA-Z0-9]/g, '_');
          const safeName = c.name.replace(/'/g, "\\'");
          return `<tr class="row-${safeId}" style="background-color: ${getFoodColor(c.name, 0.15)}; cursor:pointer;"
            onmouseover="document.querySelectorAll('.row-${safeId}').forEach(r => r.classList.add('chart-hover-focus'))"
            onmouseout="document.querySelectorAll('.row-${safeId}').forEach(r => r.classList.remove('chart-hover-focus'))"
            onclick="showFoodAnalysis('${safeName}')"
          ><td>${c.name}</td><td>${formatQty(c.qty)} ${getFoodUnit(c.name)}</td><td>${c.contrib.toFixed(1).replace('.', ',')} ${unit}</td></tr>`;
        }).join('')}</tbody></table>`;
}

function generateFixedPieChart(contributors, totalVal, unit, label) {
    if (!contributors || contributors.length === 0 || Math.abs(totalVal) < 0.0001) return '';
    let svgPaths = '';
    let cumulativePercent = 0;
    contributors.forEach(c => {
      const pct = (c.contrib / totalVal);
      if (pct < 0.005) return;
      const start = getCoordinatesForPercent(cumulativePercent);
      const end = getCoordinatesForPercent(cumulativePercent + pct);
      const largeArc = pct > 0.5 ? 1 : 0;
      const pathData = `M ${start[0]} ${start[1]} A 1 1 0 ${largeArc} 1 ${end[0]} ${end[1]} L 0 0`;
      svgPaths += `<path d="${pathData}" fill="${getFoodColor(c.name)}" class="pie-slice">
        <title>${c.name}: ${(pct*100).toFixed(1)}% (${unit === '€' ? c.contrib.toFixed(2) : c.contrib.toFixed(1)} ${unit})</title></path>`;
      cumulativePercent += pct;
    });
    return `<div class="pie-wrapper"><div style="font-weight:600; color:var(--text); margin-bottom:4px; font-size:1.1rem;">${label}</div><div class="pie-svg-container"><svg viewBox="-1 -1 2 2">${svgPaths}</svg></div><div style="font-size:0.95rem; color:var(--text3); font-weight:700; margin-top:4px;">${unit === '€' ? totalVal.toFixed(2) : totalVal.toFixed(1)} ${unit}</div></div>`;
}


window.showFoodAnalysis = function(foodName) {
  if (!lastAnalysisData) return;
  const food = lastAnalysisData.foods.find(f => f.lebensmittel === foodName);
  const qty = lastAnalysisData.foodQtys[Object.keys(lastAnalysisData.foodQtys).find(k => lastAnalysisData.foods[parseInt(k.split('_')[1])].lebensmittel === foodName)];
  if (!food || !qty) return;

  const unit = getFoodUnit(foodName);
  const isCountable = unit !== 'g';
  const displayQty = isCountable ? qty : qty * 100;
  const qtyFormatted = isCountable ? displayQty.toFixed(2) : formatFoodQty(foodName, displayQty);
  
  let subText = "";
  if (isCountable) {
    const rhythm = getFoodRhythm(displayQty);
    const moon = (displayQty * 30.4375).toFixed(1);
    subText = `${rhythm ? ` – ${rhythm}` : ""} (~${moon} / Monat)`;
  }

  document.getElementById('analysis-title').innerHTML = `🔍 Analyse: <span style="color:var(--accent2)">${foodName}</span> (${qtyFormatted} ${unit}${subText})</span>`;
  document.getElementById('modal-food-analysis').style.display = 'flex';

  renderAnalysisTables(food, qty);
};

function renderAnalysisTables(food, qty) {
  const tableAData = [];
  for (let cKey in defaultConstraints) {
    if (!cKey.endsWith('_min')) continue;
    const c = defaultConstraints[cKey];
    const contrib = (food[c.field] || 0) * qty;
    if (contrib <= 0) continue;
    const pct = (contrib / c.value) * 100;
    tableAData.push({ label: c.label.replace(' min',''), val: contrib, unit: c.unit, target: c.value, pct: pct });
  }

  const tableBData = [];
  keysConfig.forEach(conf => {
    const contrib = (food[conf.key] || 0) * qty;
    if (contrib <= 0) return;
    
    // Compute total for this nutrient across the whole diet
    let total = 0;
    for (let varName in lastAnalysisData.foodQtys) {
      const idx = parseInt(varName.split('_')[1]);
      const dietFood = lastAnalysisData.foods[idx];
      total += (dietFood[conf.key] || 0) * lastAnalysisData.foodQtys[varName];
    }
    if (total <= 0) return;
    
    const pct = (contrib / total) * 100;
    tableBData.push({ label: conf.label, val: contrib, unit: conf.unit, total: total, pct: pct });
  });

  window.currentAnalysis = { tableAData, tableBData };
  updateAnalysisDOM();
}

function updateAnalysisDOM(sortKeyA = 'pct', sortDirA = -1, sortKeyB = 'pct', sortDirB = -1) {
  const container = document.getElementById('analysis-body');
  
  const sortData = (data, key, dir) => [...data].sort((a, b) => (a[key] > b[key] ? 1 : -1) * dir);
  const sortedA = sortData(window.currentAnalysis.tableAData, sortKeyA, sortDirA);
  const sortedB = sortData(window.currentAnalysis.tableBData, sortKeyB, sortDirB);

  const getHeader = (id, label, currentKey, currentDir, dataKey) => `
    <th class="sortable-th ${currentKey===dataKey ? (currentDir===1?'sort-asc':'sort-desc') : ''}" 
        onclick="updateAnalysisDOM('${id==='A'?dataKey:sortKeyA}', ${id==='A'?(currentKey===dataKey?-currentDir:-1):sortDirA}, '${id==='B'?dataKey:sortKeyB}', ${id==='B'?(currentKey===dataKey?-currentDir:-1):sortDirB})">
      ${label}
    </th>`;

  container.innerHTML = `
    <h4 style="margin-bottom:10px; color:var(--text2)">A. Beitrag zu deinen Mindest-Vorgaben (%)</h4>
    <table class="analysis-table">
      <thead><tr>
        ${getHeader('A', 'Nährstoff', sortKeyA, sortDirA, 'label')}
        ${getHeader('A', 'Beitrag (abs)', sortKeyA, sortDirA, 'val')}
        ${getHeader('A', 'Vorgabe (Min)', sortKeyA, sortDirA, 'target')}
        ${getHeader('A', 'Anteil an Vorgabe', sortKeyA, sortDirA, 'pct')}
      </tr></thead>
      <tbody>${sortedA.map(d => `<tr>
        <td>${d.label}</td>
        <td>${d.val.toFixed(2)} ${d.unit}</td>
        <td>${d.target} ${d.unit}</td>
        <td style="font-weight:700; color:var(--accent2)">${d.pct.toFixed(1)}% <div class="analysis-pct-bar" style="width:${Math.min(d.pct,100)}%"></div></td>
      </tr>`).join('')}</tbody>
    </table>

    <h4 style="margin-top:20px; margin-bottom:10px; color:var(--text2)">B. Anteil an der Gesamtsumme der Diät (%)</h4>
    <table class="analysis-table">
      <thead><tr>
        ${getHeader('B', 'Nährstoff', sortKeyB, sortDirB, 'label')}
        ${getHeader('B', 'Beitrag (abs)', sortKeyB, sortDirB, 'val')}
        ${getHeader('B', 'Diät Gesamt', sortKeyB, sortDirB, 'total')}
        ${getHeader('B', 'Anteil an Diät', sortKeyB, sortDirB, 'pct')}
      </tr></thead>
      <tbody>${sortedB.map(d => `<tr>
        <td>${d.label}</td>
        <td>${d.val.toFixed(2)} ${d.unit}</td>
        <td>${d.total.toFixed(2)} ${d.unit}</td>
        <td style="font-weight:700; color:var(--green)">${d.pct.toFixed(1)}% <div class="analysis-pct-bar" style="background:var(--green); width:${Math.min(d.pct,100)}%"></div></td>
      </tr>`).join('')}</tbody>
    </table>
  `;
}

window.updateAnalysisDOM = updateAnalysisDOM;

window.toggleAllCharts = function(btn) {
  const details = document.querySelectorAll('.proof-details');
  const isOpening = btn.textContent.includes('einblenden');
  details.forEach(d => d.open = isOpening);
  btn.innerHTML = isOpening ? '➖ Alle Diagramme ausblenden' : '📊 Alle Diagramme einblenden';
};

const FOOD_PACK_SIZES = {
  "Haferflocken": 500,
  "Magerquark": 500,
  "Sojaflocken": 500,
  "Dorschleber roh": 120,
  "Sprotte Konserve (70g) & Rapsöl (28,7g) Mix": 240,
  "Vitamin E Tropfen": 1700
};

// Sort state globals
let lastResultsSortState = { col: 'cost', dir: 1 };
let lastShoppingListSortState = { col: 'cost', dir: 1 };
let lastShoppingListFoods = null;
let lastShoppingListTextSort = { col: 'cost', dir: 1 };
let currentShoppingListView = 'table'; // 'table' or 'text'

window.sortResultsBy = function(col) {
  if (!lastAnalysisData) return;
  if (lastResultsSortState.col === col) {
    lastResultsSortState.dir *= -1;
  } else {
    lastResultsSortState.col = col;
    lastResultsSortState.dir = 1; // Default: name ascending, numbers descending
  }
  // Re-render results with the new sort
  const { result, model, slackInfo, paramMap } = lastAnalysisData._renderArgs || {};
  if (result) displayResults(result, model, slackInfo, paramMap);
};

window.sortShoppingListBy = function(col) {
  if (!lastShoppingListFoods) return;
  if (lastShoppingListSortState.col === col) {
    lastShoppingListSortState.dir *= -1;
  } else {
    lastShoppingListSortState.col = col;
    lastShoppingListSortState.dir = col === 'name' ? 1 : -1;
  }
  renderShoppingListTable();
};

window.setShoppingListView = function(mode) {
  currentShoppingListView = mode;
  document.getElementById('shopping-list-table-wrap').style.display = mode === 'table' ? 'block' : 'none';
  document.getElementById('shopping-list-text-wrap').style.display = mode === 'text' ? 'block' : 'none';
  document.getElementById('shop-text-actions').style.display = mode === 'text' ? 'flex' : 'none';
  
  document.getElementById('btn-shop-view-table').className = mode === 'table' ? 'btn btn-sm btn-accent' : 'btn btn-sm btn-secondary';
  document.getElementById('btn-shop-view-text').className = mode === 'text' ? 'btn btn-sm btn-accent' : 'btn btn-sm btn-secondary';
  
  if (mode === 'text') renderShoppingListText();
};

window.sortShoppingListText = function(col) {
  if (lastShoppingListTextSort.col === col) {
    lastShoppingListTextSort.dir *= -1;
  } else {
    lastShoppingListTextSort.col = col;
    // Default DESC for qty and cost, ASC for name
    lastShoppingListTextSort.dir = col === 'name' ? 1 : -1;
  }
  renderShoppingListText();
};

function renderShoppingListText() {
  if (!lastShoppingListFoods) return;
  const view = document.getElementById('shopping-list-text-view');
  
  // Sort
  const sorted = [...lastShoppingListFoods].sort((a,b) => {
    let va = a[lastShoppingListTextSort.col], vb = b[lastShoppingListTextSort.col];
    if (typeof va === 'string') return lastShoppingListTextSort.dir * va.localeCompare(vb);
    return lastShoppingListTextSort.dir * (va - vb);
  });

  const pad = (str, len) => (str + " ".repeat(Math.max(0, len - String(str).length)));
  const padL = (str, len) => (" ".repeat(Math.max(0, len - String(str).length)) + str);

  let out = `STIGLER OPTIMIZER - ERWEITERTE EINKAUFSLISTE\n`;
  out += `Generiert am: ${new Date().toLocaleString()}\n`;
  out += `====================================================================================\n\n`;

  const renderSection = (title, days) => {
    let sec = `[ ${title} ]\n`;
    sec += `------------------------------------------------------------------------------------\n`;
    sec += `${pad("Lebensmittel", 50)} | ${padL("Menge", 14)} | ${padL("Kosten", 12)}\n`;
    sec += `------------------------------------------------------------------------------------\n`;
    let totalCost = 0;
    let tKcal = 0, tP = 0, tC = 0, tF = 0, tFib = 0, tSalt = 0;

    sorted.forEach(f => {
      const isCountable = f.unit !== 'g';
      const q = f.qty * (isCountable ? 1 : 100) * days;
      const c = (f.cost / 100) * days;
      totalCost += c;
      
      const factor = f.qty * days; // qty is in 100g units usually, or pieces
      tKcal += f.kcal * factor;
      tP += f.p * factor;
      tC += f.c * factor;
      tF += f.f * factor;
      tFib += f.fib * factor;
      tSalt += f.salt * factor;

      sec += `${pad(f.name, 50)} | ${padL(q.toFixed(1).replace('.', ',') + " " + f.unit, 14)} | ${padL(c.toFixed(2).replace('.', ',') + " EUR", 12)}\n`;
    });
    sec += `------------------------------------------------------------------------------------\n`;
    sec += `${pad("GESAMTKOSTEN", 50)} | ${padL("", 14)} | ${padL(totalCost.toFixed(2).replace('.', ',') + " EUR", 12)}\n`;
    sec += `------------------------------------------------------------------------------------\n`;
    sec += `MAKROS GESAMT (Projektion):\n`;
    sec += `Energie: ${tKcal.toFixed(0).padStart(7)} kcal | Eiweiß:  ${tP.toFixed(1).replace('.', ',').padStart(7)} g | KH:   ${tC.toFixed(1).replace('.', ',').padStart(7)} g\n`;
    sec += `Fett:    ${tF.toFixed(1).replace('.', ',').padStart(7)} g    | Ballast:${tFib.toFixed(1).replace('.', ',').padStart(7)} g | Salz: ${tSalt.toFixed(1).replace('.', ',').padStart(7)} g\n`;
    sec += `====================================================================================\n\n`;
    return sec;
  };

  out += renderSection("TAGESBEDARF", 1);
  out += renderSection("WOCHENBEDARF (7 TAGE)", 7);
  out += renderSection("MONATSBEDARF (30 TAGE)", 30);
  out += renderSection("JAHRESBEDARF (365 TAGE)", 365);

  view.textContent = out;
}

window.downloadShoppingListText = function() {
  const text = document.getElementById('shopping-list-text-view').textContent;
  const blob = new Blob([text], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const ts = new Date().toISOString().slice(0,19).replace('T','_').replace(/:/g, '-');
  a.download = `Einkaufsliste_${ts}.txt`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

function getThIndicator(currentCol, thisCol, dir) {
  if (currentCol !== thisCol) return '↕';
  return dir === -1 ? '↓' : '↑';
}

window.printShoppingList = function() {
  window.print();
};

function generateShoppingList() {
  if (!lastAnalysisData) return;
  
  // Build food list from analysis data, excluding tap water
  lastShoppingListFoods = [];
  for (let key in lastAnalysisData.foodQtys) {
    const idx = parseInt(key.split('_')[1]);
    const food = lastAnalysisData.foods[idx];
    if (food.lebensmittel.toLowerCase().includes('leitungswasser')) continue;
    const qty = lastAnalysisData.foodQtys[key];
    const cost = qty * (food.preis_pro_100g_cent || 0);
    lastShoppingListFoods.push({
      name: food.lebensmittel,
      qty: qty,
      cost: cost,
      unit: getFoodUnit(food.lebensmittel),
      // Macros (per 100g)
      kcal: food.pro_100g_kcal || 0,
      p: food.eiweiss_g || 0,
      c: food.kohlenhydrate_g || 0,
      f: food.fett_g || 0,
      fib: food.ballaststoffe_g || 0,
      salt: food.salz_g || 0
    });
  }

  // Default sort: cost DESC (most expensive first)
  lastShoppingListSortState = { col: 'cost', dir: -1 };
  renderShoppingListTable();
  if (currentShoppingListView === 'text') renderShoppingListText();
  
  document.getElementById('modal-shopping-list').style.display = 'flex';
}

function renderShoppingListTable() {
  const container = document.getElementById('shopping-list-body');
  if (!lastShoppingListFoods) return;

  const foods = [...lastShoppingListFoods];
  const { col, dir } = lastShoppingListSortState;

  foods.sort((a, b) => {
    if (col === 'name') return dir * a.name.localeCompare(b.name);
    // Sort by cost: dir=-1 means DESC (expensive first), dir=1 means ASC
    return dir === -1 ? (b.cost - a.cost) : (a.cost - b.cost);
  });

  const getRow = (f, factor) => {
    const isCountable = f.unit !== 'g';
    const qRaw = isCountable ? f.qty * factor : f.qty * 100 * factor;
    const c = (f.cost * factor) / 100;
    const qStr = isCountable ? qRaw.toFixed(2) : formatFoodQty(f.name, qRaw);
    
    let packInfo = "";
    if (FOOD_PACK_SIZES[f.name]) {
      const pSize = FOOD_PACK_SIZES[f.name];
      const exact = qRaw / pSize;
      const lo = Math.floor(exact);
      const hi = Math.ceil(exact);
      let packLabel;
      if (Math.abs(exact - Math.round(exact)) < 0.001) {
        packLabel = `${Math.round(exact)} Pck`;
      } else if (lo === 0) {
        packLabel = `&lt; 1 Pck`;
      } else {
        packLabel = `${lo}\u2013${hi} Pck`;
      }
      packInfo = `<br/><span style="color:#666; font-size:0.75rem;">(${packLabel})</span>`;
    }

    return `<td>${qStr} ${f.unit}${packInfo}<br/><span class="shopping-list-price">${c.toFixed(c < 0.01 && c > 0 ? 4 : 2)} €</span></td>`;
  };

  function sortThStyle(thisCol) {
    const active = lastShoppingListSortState.col === thisCol;
    return `style="cursor:pointer; user-select:none; ${ active ? 'background:#e8f0ff;' : '' }"`;
  }

  const ind = (c) => getThIndicator(col, c, dir);

  const rowsHtml = foods.map((f, i) => `
    <tr>
      <td>${i + 1}. ${f.name}</td>
      ${getRow(f, 1)}
      ${getRow(f, 7)}
      ${getRow(f, 30.4375)}
      ${getRow(f, 365.25)}
    </tr>
  `).join('');

  const totals = {
    1: { kcal: 0, p: 0, c: 0, f: 0, fib: 0, salt: 0, cost: 0 },
    7: { kcal: 0, p: 0, c: 0, f: 0, fib: 0, salt: 0, cost: 0 },
    30.4375: { kcal: 0, p: 0, c: 0, f: 0, fib: 0, salt: 0, cost: 0 },
    365.25: { kcal: 0, p: 0, c: 0, f: 0, fib: 0, salt: 0, cost: 0 }
  };

  const timeFactors = [1, 7, 30.4375, 365.25];
  foods.forEach(f => {
    timeFactors.forEach(factor => {
      const qFactor = f.qty * factor;
      totals[factor].kcal += f.kcal * qFactor;
      totals[factor].p += f.p * qFactor;
      totals[factor].c += f.c * qFactor;
      totals[factor].f += f.f * qFactor;
      totals[factor].fib += f.fib * qFactor;
      totals[factor].salt += f.salt * qFactor;
      totals[factor].cost += (f.cost * factor) / 100;
    });
  });

  const getSummaryCell = (factor) => {
    const t = totals[factor];
    return `
      <td style="background:#f8f9fa; font-size:0.75rem; border-top:2px solid #000;">
        <b style="color:var(--accent2);">${t.cost.toFixed(2)} €</b><br/>
        <hr style="margin:4px 0; opacity:0.1;"/>
        ${t.kcal.toFixed(0)} kcal<br/>
        ${t.p.toFixed(1)}g P | ${t.c.toFixed(1)}g C<br/>
        ${t.f.toFixed(1)}g F | ${t.fib.toFixed(1)}g B
      </td>
    `;
  };

  container.innerHTML = `
    <table class="shopping-list-table">
      <thead>
        <tr>
          <th onclick="sortShoppingListBy('name')" ${sortThStyle('name')}>Lebensmittel ${ind('name')}</th>
          <th onclick="sortShoppingListBy('cost')" ${sortThStyle('cost')}>Tag ${ind('cost')}</th>
          <th onclick="sortShoppingListBy('cost')" ${sortThStyle('cost')}>Woche ${ind('cost')}</th>
          <th onclick="sortShoppingListBy('cost')" ${sortThStyle('cost')}>Monat ${ind('cost')}</th>
          <th onclick="sortShoppingListBy('cost')" ${sortThStyle('cost')}>Jahr ${ind('cost')}</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
      <tfoot>
        <tr style="font-weight:700; background:#eee;">
          <td style="border-top:2px solid #000;">MAKROS & KOSTEN GESAMT</td>
          ${getSummaryCell(1)}
          ${getSummaryCell(7)}
          ${getSummaryCell(30.4375)}
          ${getSummaryCell(365.25)}
        </tr>
      </tfoot>
    </table>
  `;
}

// =============================================
//  SENSITIVITY ANALYSIS ENGINE
// =============================================

let sensData = null;       // sweep results
let sensYMode = 'cost';    // 'cost' | 'weight'
let sensMode = 'abs';      // 'abs' | 'norm'
let sensFocusFood = null;  // food name for focus chart
let sensZoom = { xMin: 0, xMax: 1 }; // normalized [0..1] view window
let sensDragging = false;
let sensDragStart = null;
let sensDragDist = 0;
let sensDocListenersBound = false;
let sensChartState = { W: 900, H: 420, chartW: 825, chartH: 360, PAD: { top: 20, right: 20, bottom: 40, left: 55 }, hoveredFood: null };

function formatSensInputVal(v) {
  if (!Number.isFinite(v)) return '0';
  if (Math.abs(v) < 2) return Number(v.toFixed(2)).toString();
  if (Math.abs(v) < 20) return Number(v.toFixed(1)).toString();
  return String(Math.round(v));
}

function formatSensTick(v, span) {
  if (!Number.isFinite(v)) return '';
  if (span < 1) return v.toFixed(2);
  if (span < 20) return v.toFixed(1);
  return v.toFixed(0);
}

function computeSensSweepSync(cKey, from, to, steps, autoPair = true) {
  const results = [];
  const isRatio = cKey.startsWith('ratio:');
  const rawKey = isRatio ? cKey.slice(6) : cKey;
  const defObj = isRatio ? appState.ratios[rawKey] : appState.constraints[rawKey];
  const currentTargetVal = defObj ? Number(defObj.value) : null;

  for (let i = 0; i <= steps; i++) {
    const val = from + (to - from) * i / steps;
    const { result: res, violations } = buildAndSolveModel(cKey, val, { autoPair });
    if (!res || !res.feasible) {
      results.push({ paramVal: val, feasible: false, strictFeasible: false, violations: violations || [] });
      continue;
    }
    const composition = {};
    let totalCost = 0, totalWeight = 0, totalWeightExWater = 0;
    for (let key in res) {
      if (!key.startsWith('food_')) continue;
      const idx = parseInt(key.split('_')[1], 10);
      const food = appState.foods[idx];
      if (!food) continue;
      const qty100g = res[key];
      if (qty100g <= 1e-6) continue;
      const cost = qty100g * (food.preis_pro_100g_cent || 0) / 100;
      const isGram = getFoodUnit(food.lebensmittel) === 'g';
      const weight = isGram ? qty100g * 100 : 0;
      composition[food.lebensmittel] = { qty100g, cost, weight };
      totalCost += cost;
      totalWeight += weight;
      if (food.lebensmittel !== 'Dessauer Leitungswasser') totalWeightExWater += weight;
    }
    results.push({
      paramVal: val,
      feasible: true,
      strictFeasible: violations.length === 0,
      violations,
      composition,
      totalCost,
      totalWeight,
      totalWeightExWater
    });
  }
  return { results, cKey, from, to, steps, currentTargetVal };
}

function openSensitivityModal() {
  const sel = document.getElementById('sens-constraint');
  sel.innerHTML = '';

  const grpConstraints = document.createElement('optgroup');
  grpConstraints.label = 'Nährstoff-Constraints';
  for (let key in appState.constraints) {
    const c = appState.constraints[key];
    if (!c || !c.enabled) continue;
    const opt = document.createElement('option');
    opt.value = key;
    const typ = key.endsWith('_min') ? 'Min' : 'Max';
    opt.textContent = `${c.label} (${typ}, ${c.value} ${c.unit})`;
    grpConstraints.appendChild(opt);
  }
  if (grpConstraints.children.length) sel.appendChild(grpConstraints);

  const grpRatios = document.createElement('optgroup');
  grpRatios.label = 'Verhältnisse (Ratios)';
  for (let rKey in appState.ratios) {
    const r = appState.ratios[rKey];
    if (!r || !r.enabled) continue;
    const opt = document.createElement('option');
    opt.value = 'ratio:' + rKey;
    const typ = rKey.endsWith('_min') ? 'Min' : 'Max';
    opt.textContent = `${r.label} (${typ}, ${r.value} ${r.unit})`;
    grpRatios.appendChild(opt);
  }
  if (grpRatios.children.length) sel.appendChild(grpRatios);

  sel.onchange = () => {
    const valKey = sel.value || '';
    const isRatio = valKey.startsWith('ratio:');
    const rawKey = isRatio ? valKey.slice(6) : valKey;
    const c = isRatio ? appState.ratios[rawKey] : appState.constraints[rawKey];
    if (!c) return;
    const v = parseFloat(c.value);
    let lo, hi;
    if (!Number.isFinite(v) || v <= 0) {
      lo = 0; hi = 10;
    } else if (rawKey === 'energy_min') {
      lo = Math.max(1200, Math.min(1500, Math.round(v * 0.75)));
      hi = Math.max(2600, Math.round(v * 1.5));
    } else if (rawKey === 'fat_percent_max' || rawKey === 'sat_fat_percent_max' || rawKey === 'fat_percent_min' || rawKey === 'protein_percent_min') {
      lo = Math.max(5, Math.round(v * 0.7));
      hi = Math.min(80, Math.round(v * 1.3));
    } else {
      lo = v * 0.5;
      hi = v * 1.5;
    }
    document.getElementById('sens-from').value = formatSensInputVal(lo);
    document.getElementById('sens-to').value = formatSensInputVal(hi);
  };
  sel.dispatchEvent(new Event('change'));

  const hideWaterCb = document.getElementById('sens-hide-water');
  if (hideWaterCb && !hideWaterCb._sensBound) {
    hideWaterCb._sensBound = true;
    hideWaterCb.addEventListener('change', () => {
      if (sensData) renderSensitivityChart();
    });
  }

  sensData = null;
  sensFocusFood = null;
  sensZoom = { xMin: 0, xMax: 1 };
  sensDragging = false;
  sensDragStart = null;
  sensChartState.hoveredFood = null;
  window.setSensYMode(sensYMode);
  window.setSensMode(sensMode);

  const svgInit = document.getElementById('sens-svg');
  if (svgInit) {
    svgInit.setAttribute('viewBox', '0 0 900 420');
    svgInit.innerHTML = '<text x="50%" y="50%" fill="#9ca3b8" font-size="14" text-anchor="middle">Bereich wählen und „▶ Berechnen“ klicken</text>';
  }
  const hl = document.getElementById('sens-hover-label');
  if (hl) hl.style.display = 'none';
  const sumBar = document.getElementById('sens-summary-bar');
  if (sumBar) { sumBar.style.display = 'none'; sumBar.innerHTML = ''; }
  document.getElementById('sens-inspector').style.display = 'none';
  document.getElementById('sens-focus-wrap').style.display = 'none';
  document.getElementById('sens-legend').innerHTML = '';
  document.getElementById('btn-sens-zoom-reset').style.display = 'none';
  document.getElementById('modal-sensitivity').style.display = 'flex';
}

window.setSensYMode = function(mode) {
  sensYMode = mode;
  document.getElementById('sens-y-cost').style.background = mode === 'cost' ? 'var(--accent)' : 'var(--bg)';
  document.getElementById('sens-y-cost').style.color = mode === 'cost' ? '#000' : 'var(--text)';
  document.getElementById('sens-y-cost').style.fontWeight = mode === 'cost' ? '700' : '400';
  document.getElementById('sens-y-weight').style.background = mode === 'weight' ? 'var(--accent)' : 'var(--bg)';
  document.getElementById('sens-y-weight').style.color = mode === 'weight' ? '#000' : 'var(--text)';
  document.getElementById('sens-y-weight').style.fontWeight = mode === 'weight' ? '700' : '400';
  if (sensData) renderSensitivityChart();
};

window.setSensMode = function(mode) {
  sensMode = mode;
  document.getElementById('sens-m-abs').style.background = mode === 'abs' ? 'var(--accent)' : 'var(--bg)';
  document.getElementById('sens-m-abs').style.color = mode === 'abs' ? '#000' : 'var(--text)';
  document.getElementById('sens-m-abs').style.fontWeight = mode === 'abs' ? '700' : '400';
  document.getElementById('sens-m-norm').style.background = mode === 'norm' ? 'var(--accent)' : 'var(--bg)';
  document.getElementById('sens-m-norm').style.color = mode === 'norm' ? '#000' : 'var(--text)';
  document.getElementById('sens-m-norm').style.fontWeight = mode === 'norm' ? '700' : '400';
  if (sensData) renderSensitivityChart();
};

window.sensZoomReset = function() {
  sensZoom = { xMin: 0, xMax: 1 };
  document.getElementById('btn-sens-zoom-reset').style.display = 'none';
  if (sensData) renderSensitivityChart();
};

// Build LP model for a single constraint or ratio value (internal, no UI)
function buildAndSolveModel(constraintKey, constraintValue, opts = {}) {
  const autoPair = opts.autoPair !== false;
  const isRatioSweep = constraintKey.startsWith('ratio:');
  const ratioSweepKey = isRatioSweep ? constraintKey.slice(6) : null;

  const paramMap = {
    "energy": "pro_100g_kcal", "protein": "eiweiss_g", "fiber": "ballaststoffe_g", "sugar": "zucker_g",
    "epa_dha": "o3epa_dha", "lysin": "lysin_mg", "methionin": "methionin_mg", "leucin": "leucin_mg",
    "vit_a": "vitamin_a_ug", "vit_d": "vitamin_d_ug", "vit_e": "vitamin_e_ug", "vit_k": "vitamin_k_ug",
    "vit_b1": "vitamin_b1_ug", "vit_b2": "vitamin_b2_ug", "niacin": "vitamin_b3_ug", "vit_b5": "vitamin_b5_ug",
    "vit_b6": "vitamin_b6_ug", "biotin": "vitamin_b7_ug", "folat": "vitamin_b9_ug", "vit_b12": "vitamin_b12_ug",
    "vit_c": "vitamin_c_ug", "calcium": "calcium_mg", "magnesium": "magnesium_mg", "kalium": "kalium_mg",
    "natrium": "natrium_mg", "chlorid": "chlorid_mg", "eisen": "eisen_ug", "zink": "zink_ug",
    "selen": "selen_ug", "jod": "iodid_ug", "kupfer": "kupfer_ug", "mangan": "mangan_ug",
    "fluorid": "fluorid_ug", "phosphor": "phosphor_mg", "uric_acid": "harnsaeure_aequiv_mg"
  };
  const model = { optimize: "cost", opType: "min", constraints: {}, variables: {} };
  const slackMeta = {};

  let currentEnergyMin = appState.constraints.energy_min ? appState.constraints.energy_min.value : 2000;
  if (constraintKey === 'energy_min') currentEnergyMin = constraintValue;
  else if (constraintKey === 'energy_max' && autoPair && appState.constraints.energy_min && appState.constraints.energy_min.enabled) {
    currentEnergyMin = Math.min(currentEnergyMin, Math.max(0, constraintValue - 20));
  }

  const origEnergyMin = appState.constraints.energy_min ? appState.constraints.energy_min.value : 2000;
  const origEnergyMax = appState.constraints.energy_max ? appState.constraints.energy_max.value : origEnergyMin + 20;
  const energyWin = Math.max(20, origEnergyMax - origEnergyMin);

  const athleteScale = Math.max(1, currentEnergyMin / 2500);
  const scaleFields = ['natrium_mg', 'chlorid_mg', 'phosphor_mg', 'calcium_mg', 'magnesium_mg', 'eisen_ug', 'zink_ug', 'kupfer_ug', 'mangan_ug', 'vitamin_b3_ug', 'vitamin_b6_ug', 'vitamin_c_ug'];

  for (let key in appState.constraints) {
    const c = appState.constraints[key];
    if (!c || !c.enabled) continue;
    const parts = key.split('_');
    const type = parts.pop();
    const baseKey = parts.join('_');

    let limitValue = Number(c.value);
    if (!isRatioSweep && key === constraintKey) {
      limitValue = constraintValue;
    } else if (!isRatioSweep && autoPair) {
      if (constraintKey === 'energy_min' && key === 'energy_max') {
        limitValue = constraintValue + energyWin;
      } else if (constraintKey === 'energy_max' && key === 'energy_min') {
        limitValue = Math.min(limitValue, Math.max(0, constraintValue - 20));
      } else {
        const sweepParts = constraintKey.split('_');
        const sweepType = sweepParts.pop();
        const sweepBase = sweepParts.join('_');
        if (sweepBase === baseKey && sweepType !== type) {
          if (sweepType === 'min' && type === 'max') limitValue = Math.max(limitValue, constraintValue);
          if (sweepType === 'max' && type === 'min') limitValue = Math.min(limitValue, constraintValue);
        }
      }
    }

    if (key !== constraintKey && (key === 'sugar_max' || (c.field === 'zucker_g' && type === 'max'))) {
      limitValue = window.NutritionOptCore ? window.NutritionOptCore.getSugarMaxForCalories(currentEnergyMin, limitValue) : limitValue;
    } else if (key !== constraintKey && (key === 'uric_acid_max' || (c.field === 'harnsaeure_aequiv_mg' && type === 'max'))) {
      limitValue = window.NutritionOptCore ? window.NutritionOptCore.getUricMaxForCalories(currentEnergyMin, limitValue) : limitValue;
    } else if (key !== constraintKey && type === 'max' && scaleFields.includes(c.field) && !(constraintKey === 'energy_min' && baseKey === 'energy')) {
      limitValue *= athleteScale;
    }

    if (!model.constraints[baseKey]) model.constraints[baseKey] = {};
    model.constraints[baseKey][type] = limitValue;

    const sk = `slack_${key}`;
    model.variables[sk] = { cost: penaltyBase / (c.priority || 3) };
    model.variables[sk][baseKey] = (type === 'min') ? 1 : -1;
    slackMeta[sk] = { key, label: c.label, unit: c.unit, type, limit: limitValue };
  }

  const ratioKeysList = ['fat_percent_min','fat_percent_max','sat_fat_percent_max','omega_ratio_max','ph_ca_min','ph_ca_max','zn_cu_min','zn_cu_max','vit_e_pufa_min', 'vit_b1_kcal_min', 'vit_b2_kcal_min', 'vit_b3_kcal_min', 'protein_percent_min', 'k_na_min', 'wasser_kcal_min', 'fiber_kcal_min'];

  appState.foods.forEach((food, index) => {
    if (!food.enabled) return;
    const varName = `food_${index}`;
    model.variables[varName] = { cost: food.preis_pro_100g_cent || 0 };

    let foodMax = (food.max_qty !== undefined) ? food.max_qty : 10;
    if (food.lebensmittel === "Dessauer Leitungswasser") {
      const r1 = 1.0, r2 = 0.7, r3 = 0.5;
      let physiologicWaterNeededG = currentEnergyMin <= 2000 ? currentEnergyMin * r1 :
                                    currentEnergyMin <= 4000 ? 2000 * r1 + (currentEnergyMin - 2000) * r2 :
                                    2000 * r1 + 2000 * r2 + (currentEnergyMin - 4000) * r3;
      const minNeededUnits = Math.ceil(physiologicWaterNeededG / 100);
      if (foodMax < minNeededUnits) foodMax = minNeededUnits;
    }

    model.constraints[`${varName}_qty`] = { min: food.min_qty || 0, max: foodMax };
    model.variables[varName][`${varName}_qty`] = 1;
    for (let p in paramMap) {
      if (model.constraints[p]) {
        model.variables[varName][p] = p === 'niacin'
          ? (food.vitamin_b3_ug || 0) + (food.eiweiss_g || 0) * 180
          : (food[paramMap[p]] || 0);
      }
    }

    ratioKeysList.forEach(rk => {
      const ratioDef = appState.ratios[rk];
      const isThisSweep = isRatioSweep && ratioSweepKey === rk;
      if ((!ratioDef || !ratioDef.enabled) && !isThisSweep) return;
      let r = isThisSweep ? constraintValue : Number(ratioDef.value);
      if (!isThisSweep && isRatioSweep && autoPair) {
        if (ratioSweepKey === 'fat_percent_min' && rk === 'fat_percent_max') r = Math.max(r, constraintValue);
        if (ratioSweepKey === 'fat_percent_max' && rk === 'fat_percent_min') r = Math.min(r, constraintValue);
        if (ratioSweepKey === 'ph_ca_min' && rk === 'ph_ca_max') r = Math.max(r, constraintValue);
        if (ratioSweepKey === 'ph_ca_max' && rk === 'ph_ca_min') r = Math.min(r, constraintValue);
        if (ratioSweepKey === 'zn_cu_min' && rk === 'zn_cu_max') r = Math.max(r, constraintValue);
        if (ratioSweepKey === 'zn_cu_max' && rk === 'zn_cu_min') r = Math.min(r, constraintValue);
      }
      if (rk === 'fat_percent_min') model.variables[varName].fat_min_ratio = (food.fett_g||0)*9 - (r/100)*(food.pro_100g_kcal||0);
      if (rk === 'fat_percent_max') model.variables[varName].fat_max_ratio = (food.fett_g||0)*9 - (r/100)*(food.pro_100g_kcal||0);
      if (rk === 'sat_fat_percent_max') model.variables[varName].sat_fat_ratio = (food.ges_fett_g||0) - (r/100)*(food.fett_g||0);
      if (rk === 'omega_ratio_max') model.variables[varName].omega_ratio = (food.o6||0) - r*((food.o3ala||0)+(food.o3epa_dha||0));
      if (rk === 'ph_ca_min') model.variables[varName].ph_ca_min_ratio = (food.phosphor_mg||0) - r*(food.calcium_mg||0);
      if (rk === 'ph_ca_max') model.variables[varName].ph_ca_max_ratio = (food.phosphor_mg||0) - r*(food.calcium_mg||0);
      if (rk === 'zn_cu_min') model.variables[varName].zn_cu_min_ratio = (food.zink_ug||0) - r*(food.kupfer_ug||0);
      if (rk === 'zn_cu_max') model.variables[varName].zn_cu_max_ratio = (food.zink_ug||0) - r*(food.kupfer_ug||0);
      if (rk === 'vit_e_pufa_min') {
        const pufaInGrams = (food.o6 || 0) + (food.o3ala || 0) + (food.o3epa_dha || 0);
        model.variables[varName].vit_e_pufa_ratio = (food.vitamin_e_ug || 0) - (r * 1000) * pufaInGrams;
      }
      if (rk === 'vit_b1_kcal_min') model.variables[varName].vit_b1_kcal_ratio = (food.vitamin_b1_ug || 0) - r*(food.pro_100g_kcal || 0);
      if (rk === 'vit_b2_kcal_min') model.variables[varName].vit_b2_kcal_ratio = (food.vitamin_b2_ug || 0) - r*(food.pro_100g_kcal || 0);
      if (rk === 'vit_b3_kcal_min') model.variables[varName].vit_b3_kcal_ratio = ((food.vitamin_b3_ug || 0) + (food.eiweiss_g || 0) * 180) - r*(food.pro_100g_kcal || 0);
      if (rk === 'protein_percent_min') model.variables[varName].protein_pct_ratio = (food.eiweiss_g || 0)*4.1 - (r/100)*(food.pro_100g_kcal || 0);
      if (rk === 'k_na_min') model.variables[varName].k_na_ratio = (food.kalium_mg || 0) - r*(food.natrium_mg || 0);
      if (rk === 'wasser_kcal_min') {
        let effectiveRatio;
        if (isThisSweep) {
          effectiveRatio = r;
        } else {
          const r1 = 1.0, r2 = 0.7, r3 = 0.5;
          const totalWaterNeeded = currentEnergyMin <= 2000 ? currentEnergyMin * r1 :
                                   currentEnergyMin <= 4000 ? 2000 * r1 + (currentEnergyMin - 2000) * r2 :
                                   2000 * r1 + 2000 * r2 + (currentEnergyMin - 4000) * r3;
          effectiveRatio = totalWaterNeeded / currentEnergyMin;
        }
        const wG = food.wasser_g !== undefined
          ? (food.wasser_g || 0)
          : Math.max(0, 100 - ((food.eiweiss_g || 0) + (food.kohlenhydrate_g || 0) + (food.fett_g || 0) + (food.ballaststoffe_g || 0) + (food.salz_g || 0)));
        model.variables[varName].wasser_kcal_ratio = wG - effectiveRatio * (food.pro_100g_kcal || 0);
      }
      if (rk === 'fiber_kcal_min') {
        const totalFiberNeeded = currentEnergyMin <= 2000 ? (r / 1000) * currentEnergyMin :
                                 (r / 1000) * 2000 + (currentEnergyMin - 2000) * (r * 0.5 / 1000);
        const effectiveRatio = totalFiberNeeded / currentEnergyMin;
        model.variables[varName].fiber_kcal_ratio = (food.ballaststoffe_g || 0) - effectiveRatio * (food.pro_100g_kcal || 0);
      }
    });
  });

  const addRatioSens = (key, modelKey, type) => {
    const c = appState.ratios[key];
    const isThisSweep = isRatioSweep && ratioSweepKey === key;
    if ((!c || !c.enabled) && !isThisSweep) return;
    const prio = (c && c.priority) ? c.priority : 3;
    const limitVal = isThisSweep ? constraintValue : (c ? c.value : 0);
    model.constraints[modelKey] = { [type]: 0 };
    const sk = `slack_ratio_${key}`;
    model.variables[sk] = { cost: penaltyBase / prio };
    model.variables[sk][modelKey] = (type === 'min') ? 1 : -1;
    slackMeta[sk] = { key, label: c ? c.label : key, unit: c ? c.unit : '', type, limit: limitVal, isRatio: true };
  };
  addRatioSens('fat_percent_min',   'fat_min_ratio',    'min');
  addRatioSens('fat_percent_max',   'fat_max_ratio',    'max');
  addRatioSens('sat_fat_percent_max','sat_fat_ratio',    'max');
  addRatioSens('omega_ratio_max',   'omega_ratio',       'max');
  addRatioSens('ph_ca_min',         'ph_ca_min_ratio',   'min');
  addRatioSens('ph_ca_max',         'ph_ca_max_ratio',   'max');
  addRatioSens('zn_cu_min',         'zn_cu_min_ratio',   'min');
  addRatioSens('zn_cu_max',         'zn_cu_max_ratio',   'max');
  addRatioSens('vit_e_pufa_min',    'vit_e_pufa_ratio',  'min');
  addRatioSens('vit_b1_kcal_min',   'vit_b1_kcal_ratio', 'min');
  addRatioSens('vit_b2_kcal_min',   'vit_b2_kcal_ratio', 'min');
  addRatioSens('vit_b3_kcal_min',   'vit_b3_kcal_ratio', 'min');
  addRatioSens('protein_percent_min','protein_pct_ratio','min');
  addRatioSens('k_na_min',          'k_na_ratio',        'min');
  addRatioSens('wasser_kcal_min',   'wasser_kcal_ratio', 'min');
  addRatioSens('fiber_kcal_min',    'fiber_kcal_ratio',  'min');

  try {
    const res = solver.Solve(model);
    const violations = [];
    if (res && res.feasible) {
      for (const sk in slackMeta) {
        const slk = res[sk];
        if (typeof slk === 'number' && slk > 0.01) {
          violations.push({ ...slackMeta[sk], amount: slk });
        }
      }
    }
    return { result: res, violations };
  } catch (e) {
    return { result: { feasible: false }, violations: [] };
  }
}

window.runSensitivityAnalysis = function() {
  const cKey = document.getElementById('sens-constraint').value;
  const from = parseFloat(document.getElementById('sens-from').value);
  const to = parseFloat(document.getElementById('sens-to').value);
  let steps = parseInt(document.getElementById('sens-steps').value, 10);
  if (!cKey || isNaN(from) || isNaN(to) || from >= to) {
    alert('Bitte gültige Von/Bis-Werte eingeben (Von < Bis).');
    return;
  }
  if (!Number.isFinite(steps) || steps < 2 || steps > 200) {
    alert('Bitte eine Schrittanzahl zwischen 2 und 200 eingeben.');
    return;
  }
  const autoPair = document.getElementById('sens-auto-pair') ? document.getElementById('sens-auto-pair').checked : true;

  const loading = document.getElementById('sens-loading');
  loading.style.display = 'flex';
  sensData = null;

  setTimeout(() => {
    sensData = computeSensSweepSync(cKey, from, to, steps, autoPair);
    sensZoom = { xMin: 0, xMax: 1 };
    document.getElementById('btn-sens-zoom-reset').style.display = 'none';
    loading.style.display = 'none';
    renderSensitivityChart();
  }, 30);
};

function getAllFoods() {
  if (!sensData || !sensData.results) return [];
  const foods = new Set();
  sensData.results.forEach(r => { if (r.feasible) Object.keys(r.composition).forEach(f => foods.add(f)); });
  return [...foods];
}

function bindGlobalSensDocListeners() {
  if (sensDocListenersBound) return;
  sensDocListenersBound = true;
  document.addEventListener('mousemove', e => {
    if (!sensDragging || !sensDragStart || !sensData) return;
    const dxPx = e.clientX - sensDragStart.x;
    sensDragDist = Math.max(sensDragDist, Math.abs(dxPx));
    const dx = dxPx / (sensChartState.chartW || 800);
    const range = sensDragStart.zoom.xMax - sensDragStart.zoom.xMin;
    let newMin = sensDragStart.zoom.xMin - dx * range;
    let newMax = sensDragStart.zoom.xMax - dx * range;
    if (newMin < 0) { newMax -= newMin; newMin = 0; }
    if (newMax > 1) { newMin -= (newMax - 1); newMax = 1; }
    sensZoom = { xMin: Math.max(0, newMin), xMax: Math.min(1, newMax) };
    const isZoomed = Math.abs(sensZoom.xMin) > 0.001 || Math.abs(sensZoom.xMax - 1) > 0.001;
    const resetBtn = document.getElementById('btn-sens-zoom-reset');
    if (resetBtn) resetBtn.style.display = isZoomed ? 'inline-block' : 'none';
    renderSensitivityChart();
  });
  document.addEventListener('mouseup', () => {
    sensDragging = false;
    sensDragStart = null;
  });
}

function renderSensitivityChart() {
  const wrap = document.getElementById('sens-chart-wrap');
  const svgEl = document.getElementById('sens-svg');
  const sumBar = document.getElementById('sens-summary-bar');
  if (!svgEl || !sensData) return;

  bindGlobalSensDocListeners();

  const hideWater = !!(document.getElementById('sens-hide-water') && document.getElementById('sens-hide-water').checked);
  const getPointTotal = r => {
    if (!r || !r.feasible) return 0;
    if (sensYMode === 'cost') return r.totalCost;
    return (hideWater ? r.totalWeightExWater : r.totalWeight) / 1000;
  };

  const allRawFoods = getAllFoods();
  const visibleFoods = allRawFoods.filter(f => !(sensYMode === 'weight' && hideWater && f === 'Dessauer Leitungswasser'));
  const feasible = sensData.results.filter(r => r.feasible);

  if (sumBar) {
    const strictCount = sensData.results.filter(r => r.feasible && r.strictFeasible).length;
    const totCount = sensData.results.length;
    const minV = feasible.length ? Math.min(...feasible.map(getPointTotal)) : 0;
    const maxV = feasible.length ? Math.max(...feasible.map(getPointTotal)) : 0;
    const unitLbl = sensYMode === 'cost' ? '€' : 'kg';
    const curLbl = sensData.currentTargetVal !== null ? `Aktuell: <b>${sensData.currentTargetVal}</b> · ` : '';
    const violColor = strictCount === totCount ? '#22c55e' : '#f59e0b';
    sumBar.style.display = 'block';
    sumBar.innerHTML = `${curLbl}Streng erfüllt: <b style="color:${violColor};">${strictCount}/${totCount}</b> Punkte · Spannweite: <b>${minV.toFixed(2)}–${maxV.toFixed(2)} ${unitLbl}/Tag</b>${sensYMode === 'weight' && hideWater ? ' (ohne Leitungswasser)' : ''} · <span style="color:var(--text3);">Mausrad = Zoom · Ziehen = Verschieben · Klick auf Fläche = Lebensmittel-Detail</span>`;
  }

  const W = wrap.clientWidth || svgEl.clientWidth || 900;
  const H = 420;
  svgEl.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svgEl.setAttribute('height', H);
  const PAD = { top: 24, right: 20, bottom: 40, left: 58 };
  const chartW = Math.max(100, W - PAD.left - PAD.right);
  const chartH = Math.max(80, H - PAD.top - PAD.bottom);
  sensChartState.W = W;
  sensChartState.H = H;
  sensChartState.chartW = chartW;
  sensChartState.chartH = chartH;
  sensChartState.PAD = PAD;

  if (feasible.length === 0) {
    svgEl.innerHTML = '<text x="50%" y="50%" fill="#fff" text-anchor="middle">Keine machbare Lösung in diesem Bereich.</text>';
    renderSensLegend([]);
    return;
  }

  const xFrom = sensData.from + sensZoom.xMin * (sensData.to - sensData.from);
  const xTo   = sensData.from + sensZoom.xMax * (sensData.to - sensData.from);
  const xSpan = Math.max(1e-6, xTo - xFrom);
  const visData = sensData.results.filter(r => r.paramVal >= xFrom - 1e-6 && r.paramVal <= xTo + 1e-6);
  const visFeasible = visData.filter(r => r.feasible);

  if (visFeasible.length === 0) {
    svgEl.innerHTML = '<text x="50%" y="50%" fill="#fff" text-anchor="middle">Keine Datenpunkte im gezoomten Ausschnitt.</text>';
    return;
  }

  // Sort foods by average contribution descending for stable visual stacking
  const avgScore = {};
  visibleFoods.forEach(f => {
    let sum = 0;
    visFeasible.forEach(r => {
      const val = sensYMode === 'cost' ? (r.composition[f]?.cost || 0) : (r.composition[f]?.weight || 0) / 1000;
      sum += val;
    });
    avgScore[f] = sum / visFeasible.length;
  });
  const sortedFoods = [...visibleFoods].sort((a, b) => avgScore[b] - avgScore[a]);

  let yMax = 0;
  visFeasible.forEach(r => {
    const total = getPointTotal(r);
    if (total > yMax) yMax = total;
  });
  if (yMax <= 0) yMax = 1;
  if (sensMode === 'norm') yMax = 1;

  const xScale = v => PAD.left + ((v - xFrom) / xSpan) * chartW;
  const yScale = v => PAD.top + chartH - (v / yMax) * chartH;

  let svg = '';

  // Shaded red bands where constraints were relaxed/violated (honesty overlay)
  const stepHalf = sensData.results.length > 1
    ? ((sensData.to - sensData.from) / (sensData.results.length - 1)) * 0.5
    : 0;
  visData.forEach(r => {
    if (!r.feasible || !r.strictFeasible) {
      const bx1 = Math.max(PAD.left, xScale(r.paramVal - stepHalf));
      const bx2 = Math.min(PAD.left + chartW, xScale(r.paramVal + stepHalf));
      if (bx2 > bx1) {
        svg += `<rect x="${bx1.toFixed(1)}" y="${PAD.top}" width="${(bx2 - bx1).toFixed(1)}" height="${chartH}" fill="rgba(239,68,68,0.16)" pointer-events="none"/>`;
      }
    }
  });

  // Grid & Y-axis ticks
  const yTicks = 5;
  svg += `<g opacity="0.4">`;
  for (let i = 0; i <= yTicks; i++) {
    const yv = (yMax * i / yTicks);
    const yp = yScale(yv);
    const lbl = sensMode === 'norm'
      ? `${Math.round(yv * 100)}%`
      : (sensYMode === 'cost' ? `${yv.toFixed(2)}€` : `${yv.toFixed(2)}kg`);
    svg += `<line x1="${PAD.left}" y1="${yp}" x2="${PAD.left+chartW}" y2="${yp}" stroke="#888" stroke-dasharray="4,4"/>`;
    svg += `<text x="${PAD.left-6}" y="${yp+4}" text-anchor="end" fill="#cbd5e1" font-size="10">${lbl}</text>`;
  }
  svg += `</g>`;

  // Stacked areas
  const stackedAreas = {};
  sortedFoods.forEach(f => stackedAreas[f] = []);

  visFeasible.forEach(r => {
    let cumulative = 0;
    const stepTotal = getPointTotal(r);
    sortedFoods.forEach(f => {
      const raw = sensYMode === 'cost'
        ? (r.composition[f]?.cost || 0)
        : (r.composition[f]?.weight || 0) / 1000;
      const val = (sensMode === 'norm') ? (stepTotal > 0 ? raw / stepTotal : 0) : raw;
      stackedAreas[f].push({ x: r.paramVal, y0: cumulative, y1: cumulative + val });
      cumulative += val;
    });
  });

  if (visFeasible.length >= 2) {
    [...sortedFoods].reverse().forEach(f => {
      const pts = stackedAreas[f];
      const top = pts.map(p => `${xScale(p.x).toFixed(1)},${yScale(p.y1).toFixed(1)}`).join(' ');
      const bot = [...pts].reverse().map(p => `${xScale(p.x).toFixed(1)},${yScale(p.y0).toFixed(1)}`).join(' ');
      const color = getFoodColor(f);
      svg += `<polygon points="${top} ${bot}" fill="${color}" opacity="0.86" />`;
    });
  } else if (visFeasible.length === 1) {
    const bw = Math.min(40, chartW * 0.25);
    const xp = xScale(visFeasible[0].paramVal);
    [...sortedFoods].reverse().forEach(f => {
      const p = stackedAreas[f][0];
      const yTop = yScale(p.y1), yBot = yScale(p.y0);
      svg += `<rect x="${(xp - bw / 2).toFixed(1)}" y="${yTop.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(0, yBot - yTop).toFixed(1)}" fill="${getFoodColor(f)}" opacity="0.86"/>`;
    });
  }

  // Entry/exit markers
  const stepsBefore = new Set();
  const changePoints = [];
  sensData.results.forEach((r, i) => {
    if (!r.feasible) return;
    const cur = new Set(Object.keys(r.composition).filter(f => (r.composition[f]?.qty100g || 0) > 0.0001));
    if (i > 0) {
      const entered = [...cur].filter(f => !stepsBefore.has(f));
      const left = [...stepsBefore].filter(f => !cur.has(f));
      if ((entered.length + left.length) > 0 && r.paramVal >= xFrom && r.paramVal <= xTo) {
        changePoints.push({ paramVal: r.paramVal, entered, left });
      }
    }
    stepsBefore.clear(); cur.forEach(f => stepsBefore.add(f));
  });

  changePoints.forEach(cp => {
    const xp = xScale(cp.paramVal);
    svg += `<line x1="${xp}" y1="${PAD.top}" x2="${xp}" y2="${PAD.top+chartH}" stroke="rgba(255,255,255,0.45)" stroke-width="1" stroke-dasharray="4,4"/>`;
    svg += `<polygon points="${xp},${PAD.top} ${xp-5},${PAD.top-8} ${xp+5},${PAD.top-8}" fill="rgba(255,255,255,0.75)"/>`;
    const count = cp.entered.length + cp.left.length;
    svg += `<text x="${xp}" y="${PAD.top-10}" text-anchor="middle" fill="rgba(255,255,255,0.8)" font-size="9" font-weight="700">Δ${count}</text>`;
  });

  // Current value reference marker
  if (sensData.currentTargetVal !== null && sensData.currentTargetVal >= xFrom && sensData.currentTargetVal <= xTo) {
    const cx = xScale(sensData.currentTargetVal);
    svg += `<line x1="${cx.toFixed(1)}" y1="${PAD.top}" x2="${cx.toFixed(1)}" y2="${PAD.top+chartH}" stroke="#22d3ee" stroke-width="2" stroke-dasharray="5,3"/>`;
    svg += `<text x="${cx.toFixed(1)}" y="${PAD.top+11}" text-anchor="middle" fill="#22d3ee" font-size="9" font-weight="700">Aktuell</text>`;
  }

  // Overlay total line in abs mode
  if (sensMode === 'abs' && visFeasible.length >= 2) {
    const pts = visFeasible.map(r => `${xScale(r.paramVal).toFixed(1)},${yScale(getPointTotal(r)).toFixed(1)}`).join(' ');
    if (pts) svg += `<polyline points="${pts}" fill="none" stroke="#fff" stroke-width="2.2" opacity="0.9"/>`;
  }

  // X axis
  const xTicks = Math.max(1, Math.min(6, visFeasible.length));
  svg += `<line x1="${PAD.left}" y1="${PAD.top+chartH}" x2="${PAD.left+chartW}" y2="${PAD.top+chartH}" stroke="#888"/>`;
  for (let i = 0; i <= xTicks; i++) {
    const v = xFrom + xSpan * i / xTicks;
    const xp = xScale(v);
    svg += `<line x1="${xp}" y1="${PAD.top+chartH}" x2="${xp}" y2="${PAD.top+chartH+4}" stroke="#888"/>`;
    svg += `<text x="${xp}" y="${PAD.top+chartH+16}" text-anchor="middle" fill="#cbd5e1" font-size="10">${formatSensTick(v, xSpan)}</text>`;
  }

  // Inspector cursor & invisible mouse overlay
  svg += `<rect id="sens-mouse-zone" x="${PAD.left}" y="${PAD.top}" width="${chartW}" height="${chartH}" fill="transparent" style="cursor:crosshair;"/>`;
  svg += `<line id="sens-cursor-line" x1="-1" y1="${PAD.top}" x2="-1" y2="${PAD.top+chartH}" stroke="#fff" stroke-width="1.5" opacity="0.7" pointer-events="none"/>`;

  svgEl.innerHTML = svg;

  const zone = document.getElementById('sens-mouse-zone');
  const cursor = document.getElementById('sens-cursor-line');

  const updateHoverAtEvent = (e) => {
    const rect = svgEl.getBoundingClientRect();
    const scaleX = W / (rect.width || W);
    const scaleY = H / (rect.height || H);
    const mx = (e.clientX - rect.left) * scaleX;
    const my = (e.clientY - rect.top) * scaleY;
    const relX = (mx - PAD.left) / chartW;
    const paramVal = xFrom + relX * xSpan;

    let nearest = null, nearestIdx = -1, nearestDist = Infinity;
    visFeasible.forEach((r, i) => {
      const d = Math.abs(r.paramVal - paramVal);
      if (d < nearestDist) { nearest = r; nearestIdx = i; nearestDist = d; }
    });

    if (!nearest) return;
    const prevNearest = nearestIdx > 0 ? visFeasible[nearestIdx - 1] : null;
    const xp = xScale(nearest.paramVal);
    cursor.setAttribute('x1', xp); cursor.setAttribute('x2', xp);
    showSensInspector(nearest, changePoints, prevNearest);

    let hoveredFood = null;
    sortedFoods.forEach(f => {
      const pts = stackedAreas[f];
      if (!pts || pts.length === 0) return;
      const pt = pts.reduce((best, p) => Math.abs(p.x - nearest.paramVal) < Math.abs(best.x - nearest.paramVal) ? p : best, pts[0]);
      const yTop = yScale(pt.y1);
      const yBot = yScale(pt.y0);
      if (my >= yTop - 1 && my <= yBot + 1) hoveredFood = f;
    });
    sensChartState.hoveredFood = hoveredFood;

    let hoverLabel = document.getElementById('sens-hover-label');
    if (!hoverLabel) {
      hoverLabel = document.createElement('div');
      hoverLabel.id = 'sens-hover-label';
      hoverLabel.style.cssText = 'position:absolute; top:6px; left:50%; transform:translateX(-50%); background:rgba(0,0,0,0.8); color:#fff; padding:3px 14px; border-radius:20px; font-size:0.85rem; font-weight:700; pointer-events:none; z-index:10; white-space:nowrap; border: 1px solid rgba(255,255,255,0.2);';
      wrap.appendChild(hoverLabel);
    }
    if (hoveredFood) {
      hoverLabel.style.display = 'block';
      hoverLabel.style.borderColor = getFoodColor(hoveredFood, 0.8);
      hoverLabel.textContent = hoveredFood + ' (Klick für Detail-Verlauf)';
    } else {
      hoverLabel.style.display = 'none';
    }
  };

  zone.addEventListener('mousemove', e => {
    if (!sensDragging) updateHoverAtEvent(e);
  });

  zone.addEventListener('click', e => {
    if (sensDragDist > 6) return;
    updateHoverAtEvent(e);
    if (sensChartState.hoveredFood) {
      window.sensFocusOn(sensChartState.hoveredFood);
    } else if (sortedFoods.length > 0 && e.detail >= 1 && !sensFocusFood) {
      // Fallback: if clicked slightly above stacked area, do nothing
    }
  });

  zone.addEventListener('mouseleave', () => {
    const hl = document.getElementById('sens-hover-label');
    if (hl) hl.style.display = 'none';
    cursor.setAttribute('x1', -1); cursor.setAttribute('x2', -1);
  });

  zone.addEventListener('wheel', e => {
    e.preventDefault();
    const rect = svgEl.getBoundingClientRect();
    const scaleX = W / (rect.width || W);
    const mx = (e.clientX - rect.left) * scaleX;
    const pivot = Math.max(0, Math.min(1, (mx - PAD.left) / chartW));
    const span = sensZoom.xMax - sensZoom.xMin;
    const pivotVal = sensZoom.xMin + pivot * span;
    // deltaY < 0 (scroll up) zooms IN (shrinks span); deltaY > 0 (scroll down) zooms OUT
    const scale = e.deltaY < 0 ? 0.8 : 1.25;
    const newSpan = Math.max(0.02, Math.min(1, span * scale));
    let newMin = pivotVal - pivot * newSpan;
    let newMax = pivotVal + (1 - pivot) * newSpan;
    if (newMin < 0) { newMax = Math.min(1, newMax - newMin); newMin = 0; }
    if (newMax > 1) { newMin = Math.max(0, newMin - (newMax - 1)); newMax = 1; }
    sensZoom = { xMin: newMin, xMax: newMax };
    const isZoomed = Math.abs(sensZoom.xMin) > 0.001 || Math.abs(sensZoom.xMax - 1) > 0.001;
    document.getElementById('btn-sens-zoom-reset').style.display = isZoomed ? 'inline-block' : 'none';
    renderSensitivityChart();
  }, { passive: false });

  zone.addEventListener('mousedown', e => {
    sensDragging = true;
    sensDragDist = 0;
    sensDragStart = { x: e.clientX, zoom: { ...sensZoom } };
  });

  renderSensLegend(sortedFoods);
  if (sensFocusFood) renderFocusChart(sensFocusFood);

  if (visFeasible.length > 0) {
    document.getElementById('sens-inspector').style.display = 'block';
    showSensInspector(visFeasible[0], changePoints, null);
  }
}

function showSensInspector(r, changePoints, prevR) {
  const panel = document.getElementById('sens-inspector');
  const content = document.getElementById('sens-inspector-content');
  panel.style.display = 'block';
  const isRatio = sensData.cKey.startsWith('ratio:');
  const rawKey = isRatio ? sensData.cKey.slice(6) : sensData.cKey;
  const cObj = isRatio ? appState.ratios[rawKey] : appState.constraints[rawKey];
  const cLabel = cObj ? cObj.label : sensData.cKey;
  const cUnit = cObj ? cObj.unit : '';
  const paramStr = formatSensTick(r.paramVal, sensData.to - sensData.from);
  const weightKg = ((document.getElementById('sens-hide-water')?.checked ? r.totalWeightExWater : r.totalWeight) / 1000).toFixed(2);
  let html = `<b style="color:var(--accent2);">${cLabel}: ${paramStr} ${cUnit}</b> &mdash; Preis: <b>${r.totalCost.toFixed(3)} €/Tag</b> · Gewicht: <b>${weightKg} kg</b>`;

  if (r.violations && r.violations.length > 0) {
    const vTxt = r.violations.map(v => `${v.label} (${v.type === 'min' ? '-' : '+'}${v.amount.toFixed(1)} ${v.unit})`).join(', ');
    html += `<div style="margin-top:4px; padding:4px 8px; border-radius:4px; background:rgba(239,68,68,0.16); color:#fca5a5; font-size:0.8rem;">⚠️ <b>Nicht streng lösbar — gelockert:</b> ${vTxt}</div>`;
  } else {
    html += ` &nbsp;<span style="color:#22c55e; font-size:0.8rem; font-weight:700;">✅ Alle Constraints erfüllt</span>`;
  }

  if (changePoints && changePoints.length > 0) {
    const stepSize = (sensData.to - sensData.from) / (sensData.results.length - 1 || 1);
    const nearChange = changePoints.filter(cp => Math.abs(cp.paramVal - r.paramVal) <= stepSize * 1.5);
    if (nearChange.length > 0) {
      const entered = nearChange.flatMap(cp => cp.entered);
      const left = nearChange.flatMap(cp => cp.left);
      html += `<div style="margin-top:4px; font-size:0.78rem; background:rgba(255,255,255,0.06); border-radius:4px; padding:2px 8px;">`;
      if (entered.length) html += entered.map(f => `<span style="color:#7fff7f;">+${f}</span>`).join(' ');
      if (left.length) html += ' ' + left.map(f => `<span style="color:#ff9999;">−${f}</span>`).join(' ');
      html += `</div>`;
    }
  }

  const newlyEntered = new Set();
  if (prevR) {
    Object.entries(r.composition).forEach(([name, d]) => {
      if (d.qty100g < 0.0001) return;
      const prevQty = prevR.composition[name]?.qty100g || 0;
      if (prevQty < 0.0001) newlyEntered.add(name);
    });
  }

  html += `<div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:6px;">`;
  const allSweepFoods = getAllFoods();
  const active = Object.entries(r.composition)
    .filter(([, d]) => d.qty100g >= 0.0001)
    .sort(([, a], [, b]) => b.cost - a.cost);
  const activeNames = new Set(active.map(([n]) => n));
  const absent = allSweepFoods.filter(f => !activeNames.has(f)).sort();

  active.forEach(([name, d]) => {
    const unit = getFoodUnit(name);
    const qty = unit !== 'g' ? d.qty100g.toFixed(2) : formatQty(d.qty100g * 100);
    const isNew = newlyEntered.has(name);
    const border = isNew ? '2px solid gold' : `1px solid ${getFoodColor(name)}`;
    const bg = isNew ? 'rgba(255,215,0,0.15)' : getFoodColor(name, 0.2);
    const prefix = isNew ? '<span style="color:gold; margin-right:3px;">&#10022;</span>' : '';
    html += `<span style="background:${bg}; border:${border}; border-radius:4px; padding:2px 7px; font-size:0.78rem; color:var(--text);">
      ${prefix}${name} <b>${qty} ${unit}</b>
    </span>`;
  });

  absent.forEach(name => {
    html += `<span style="background:transparent; border:1px solid rgba(128,128,128,0.3); border-radius:4px; padding:2px 7px; font-size:0.78rem; color:var(--text3); opacity:0.5;">
      ${name} <b>0</b>
    </span>`;
  });

  html += `</div>`;
  content.innerHTML = html;
}

function renderSensLegend(foods) {
  const legendEl = document.getElementById('sens-legend');
  if (!legendEl) return;
  legendEl.innerHTML = (foods || []).map(f => {
    const safeF = f.replace(/'/g, "\\'").replace(/"/g, '&quot;');
    const isFocus = sensFocusFood === f;
    return `<span onclick="window.sensFocusOn('${safeF}')" style="cursor:pointer; display:flex; align-items:center; gap:5px; padding:3px 8px; border-radius:5px; font-size:0.78rem; border:1px solid ${getFoodColor(f)}; background:${isFocus ? getFoodColor(f, 0.3) : 'transparent'}; color:var(--text);">
      <span style="width:10px; height:10px; border-radius:2px; background:${getFoodColor(f)}; flex-shrink:0;"></span>${f}
    </span>`;
  }).join('');
}

window.sensFocusOn = function(foodName) {
  if (sensFocusFood === foodName) {
    sensFocusFood = null;
    document.getElementById('sens-focus-wrap').style.display = 'none';
  } else {
    sensFocusFood = foodName;
    renderFocusChart(foodName);
  }
  if (sensData) renderSensLegend(getAllFoods().filter(f => !(sensYMode === 'weight' && document.getElementById('sens-hide-water')?.checked && f === 'Dessauer Leitungswasser')));
};

function renderFocusChart(foodName) {
  const wrap = document.getElementById('sens-focus-wrap');
  const mainWrap = document.getElementById('sens-chart-wrap');
  wrap.style.display = 'block';

  const W = (mainWrap && mainWrap.clientWidth) || wrap.clientWidth || 900;
  const H = 135;
  const PAD = { top: 14, right: 20, bottom: 28, left: 58 };
  const chartW = Math.max(100, W - PAD.left - PAD.right);
  const chartH = Math.max(40, H - PAD.top - PAD.bottom);

  const xMin = sensData.from + sensZoom.xMin * (sensData.to - sensData.from);
  const xMax = sensData.from + sensZoom.xMax * (sensData.to - sensData.from);
  const xSpan = Math.max(1e-6, xMax - xMin);
  const feasible = sensData.results.filter(r => r.feasible && r.paramVal >= xMin - 1e-6 && r.paramVal <= xMax + 1e-6);

  if (feasible.length === 0) {
    wrap.innerHTML = `<h5 id="sens-focus-title" style="margin-bottom:6px;">Detail: ${foodName} (keine Daten im Ausschnitt)</h5><svg id="sens-focus-svg" width="100%" height="${H}"></svg>`;
    return;
  }

  const unit = getFoodUnit(foodName);
  const vals = feasible.map(r => {
    const d = r.composition[foodName];
    if (!d) return { x: r.paramVal, y: 0 };
    return { x: r.paramVal, y: unit !== 'g' ? d.qty100g : d.qty100g * 100 };
  });

  const yMax = Math.max(...vals.map(v => v.y), 0.0001);
  const xs = v => PAD.left + ((v - xMin) / xSpan) * chartW;
  const ys = v => PAD.top + chartH - (v / yMax) * chartH;

  const color = getFoodColor(foodName);
  let svg = `<svg id="sens-focus-svg" width="100%" height="${H}" viewBox="0 0 ${W} ${H}" style="display:block; border:1px solid var(--border); border-radius:8px;">`;
  svg += `<rect width="${W}" height="${H}" rx="8" fill="var(--bg2)"/>`;
  svg += `<line x1="${PAD.left}" y1="${PAD.top}" x2="${PAD.left+chartW}" y2="${PAD.top}" stroke="#444" stroke-dasharray="3,3"/>`;
  svg += `<line x1="${PAD.left}" y1="${(PAD.top+chartH/2).toFixed(1)}" x2="${PAD.left+chartW}" y2="${(PAD.top+chartH/2).toFixed(1)}" stroke="#333" stroke-dasharray="3,3"/>`;

  if (vals.length >= 2) {
    const pts = vals.map(v => `${xs(v.x).toFixed(1)},${ys(v.y).toFixed(1)}`).join(' ');
    const fillPts = `${xs(vals[0].x).toFixed(1)},${ys(0).toFixed(1)} ${pts} ${xs(vals[vals.length - 1].x).toFixed(1)},${ys(0).toFixed(1)}`;
    svg += `<polygon points="${fillPts}" fill="${color}" opacity="0.25"/>`;
    svg += `<polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2.5"/>`;
  }
  vals.forEach(v => {
    if (v.y > 0.0001) svg += `<circle cx="${xs(v.x).toFixed(1)}" cy="${ys(v.y).toFixed(1)}" r="3.5" fill="${color}"/>`;
  });

  const fmtY = yv => unit === 'g' ? (yMax < 5 ? yv.toFixed(1) : yv.toFixed(0)) : yv.toFixed(2);
  svg += `<text x="${PAD.left-6}" y="${PAD.top+9}" text-anchor="end" fill="#cbd5e1" font-size="9">${fmtY(yMax)} ${unit}</text>`;
  svg += `<text x="${PAD.left-6}" y="${PAD.top+chartH/2+3}" text-anchor="end" fill="#94a3b8" font-size="9">${fmtY(yMax/2)}</text>`;
  svg += `<text x="${PAD.left-6}" y="${PAD.top+chartH}" text-anchor="end" fill="#94a3b8" font-size="9">0</text>`;

  [0, 0.25, 0.5, 0.75, 1].forEach(p => {
    const v = xMin + xSpan * p;
    svg += `<text x="${xs(v).toFixed(1)}" y="${H-6}" text-anchor="middle" fill="#cbd5e1" font-size="9">${formatSensTick(v, xSpan)}</text>`;
  });
  svg += '</svg>';

  wrap.innerHTML = `<h5 id="sens-focus-title" style="margin-bottom:6px; color:${color};">Detail-Verlauf: ${foodName} (${unit}/Tag)</h5>` + svg;
}

// === STRUCTURED AI & AUTOMATION API (window.NutritionOpt) ===
window.NutritionOpt = {
  version: '2.0.0',

  getState() {
    return JSON.parse(JSON.stringify(appState));
  },

  setState(patch, { render = true } = {}) {
    if (!patch || typeof patch !== 'object') return this.getState();
    if (Array.isArray(patch.foods)) appState.foods = JSON.parse(JSON.stringify(patch.foods));
    if (patch.constraints) Object.assign(appState.constraints, JSON.parse(JSON.stringify(patch.constraints)));
    if (patch.ratios) Object.assign(appState.ratios, JSON.parse(JSON.stringify(patch.ratios)));
    if (typeof migrateAppStateToV2 === 'function') migrateAppStateToV2(appState);
    saveState();
    if (render) {
      renderFoodsTable();
      renderConstraints();
      if (typeof syncKcalSliders === 'function') syncKcalSliders();
    }
    return this.getState();
  },

  findFood(query) {
    const q = String(query || '').toLowerCase();
    return appState.foods
      .filter(f => (f.id && f.id.toLowerCase().includes(q)) || (f.lebensmittel && f.lebensmittel.toLowerCase().includes(q)))
      .map(f => JSON.parse(JSON.stringify(f)));
  },

  addFood(foodObj) {
    if (!foodObj || !foodObj.lebensmittel) throw new Error('foodObj.lebensmittel required');
    const copy = JSON.parse(JSON.stringify(foodObj));
    if (!copy.id && window.NutritionOptCore) {
      copy.id = window.NutritionOptCore.slugifyFoodId(copy.lebensmittel);
    }
    const existingIdx = appState.foods.findIndex(f => f.id === copy.id || f.lebensmittel === copy.lebensmittel);
    if (existingIdx >= 0) {
      Object.assign(appState.foods[existingIdx], copy);
    } else {
      appState.foods.push(copy);
    }
    saveState();
    renderFoodsTable();
    return JSON.parse(JSON.stringify(existingIdx >= 0 ? appState.foods[existingIdx] : copy));
  },

  setPlan(mapOfIdOrNameToQtyOrBounds) {
    if (!mapOfIdOrNameToQtyOrBounds || typeof mapOfIdOrNameToQtyOrBounds !== 'object') return false;
    const byId = {};
    Object.keys(mapOfIdOrNameToQtyOrBounds).forEach(k => {
      const slug = window.NutritionOptCore ? window.NutritionOptCore.slugifyFoodId(k) : k;
      byId[k] = mapOfIdOrNameToQtyOrBounds[k];
      byId[slug] = mapOfIdOrNameToQtyOrBounds[k];
    });
    appState.foods.forEach(f => {
      const id = f.id || (window.NutritionOptCore ? window.NutritionOptCore.slugifyFoodId(f.lebensmittel) : f.lebensmittel);
      const spec = byId[id] !== undefined ? byId[id] : byId[f.lebensmittel];
      if (spec !== undefined) {
        f.enabled = true;
        if (typeof spec === 'number') {
          f.min_qty = spec;
          f.max_qty = spec;
        } else if (Array.isArray(spec)) {
          f.min_qty = Number(spec[0]) || 0;
          f.max_qty = Number(spec[1]) || 0;
        } else if (typeof spec === 'object') {
          if (spec.enabled !== undefined) f.enabled = !!spec.enabled;
          if (spec.min !== undefined) f.min_qty = Number(spec.min);
          if (spec.max !== undefined) f.max_qty = Number(spec.max);
        }
      } else {
        f.enabled = false;
        f.min_qty = 0;
        f.max_qty = 0;
      }
    });
    saveState();
    renderFoodsTable();
    return true;
  },

  setConstraints(patch) {
    if (!patch || typeof patch !== 'object') return this.getState().constraints;
    Object.keys(patch).forEach(k => {
      if (!appState.constraints[k]) return;
      if (typeof patch[k] === 'number') {
        appState.constraints[k].enabled = true;
        appState.constraints[k].value = patch[k];
      } else if (typeof patch[k] === 'object') {
        Object.assign(appState.constraints[k], patch[k]);
      }
    });
    saveState();
    renderConstraints();
    if (typeof syncKcalSliders === 'function') syncKcalSliders();
    return JSON.parse(JSON.stringify(appState.constraints));
  },

  setRatios(patch) {
    if (!patch || typeof patch !== 'object') return this.getState().ratios;
    Object.keys(patch).forEach(k => {
      if (!appState.ratios[k]) return;
      if (typeof patch[k] === 'number') {
        appState.ratios[k].enabled = true;
        appState.ratios[k].value = patch[k];
      } else if (typeof patch[k] === 'object') {
        Object.assign(appState.ratios[k], patch[k]);
      }
    });
    saveState();
    renderConstraints();
    return JSON.parse(JSON.stringify(appState.ratios));
  },

  applyPreset(presetId, kcal) {
    const ok = typeof applyNutritionPreset === 'function' ? applyNutritionPreset(presetId, kcal) : false;
    return ok ? this.getState() : null;
  },

  solve(options = {}) {
    const opts = Object.assign({ useNiacinEquivalents: true, hardMode: false, updateUI: true }, options);
    const coreRes = window.NutritionOptCore
      ? window.NutritionOptCore.solve(appState, solver, opts)
      : null;
    if (opts.updateUI !== false && typeof runOptimization === 'function') {
      runOptimization();
    }
    if (coreRes) window.__lastResult = coreRes;
    return coreRes || window.__lastResult || null;
  },

  audit(quantitiesMap, options = {}) {
    if (!window.NutritionOptCore) return null;
    return window.NutritionOptCore.audit(appState, quantitiesMap, Object.assign({ useNiacinEquivalents: true }, options));
  },

  diagnose(quantitiesMapOrOptions, options = {}) {
    if (!window.NutritionOptCore) return [];
    if (quantitiesMapOrOptions && typeof quantitiesMapOrOptions === 'object' && !('hardMode' in quantitiesMapOrOptions) && !('useNiacinEquivalents' in quantitiesMapOrOptions)) {
      const res = window.NutritionOptCore.audit(appState, quantitiesMapOrOptions, Object.assign({ useNiacinEquivalents: true }, options));
      return res ? res.violations : [];
    }
    return window.NutritionOptCore.diagnose(appState, solver, Object.assign({ useNiacinEquivalents: true }, quantitiesMapOrOptions || options));
  },

  solveCalorieSweep(from = 1500, to = 3000, step = 100, options = {}) {
    if (!window.NutritionOptCore) return [];
    return window.NutritionOptCore.solveCalorieSweep(appState, Object.assign({ from, to, step, useNiacinEquivalents: true, hardMode: true }, options), solver);
  },

  combineRotation(planResults, weights, options = {}) {
    if (!window.NutritionOptCore) return null;
    if (Array.isArray(planResults) && planResults.length && planResults[0] && planResults[0].result) {
      const resArr = planResults.map(p => p.result);
      const wArr = planResults.map(p => p.weight || 1);
      return window.NutritionOptCore.combineRotation(appState, resArr, wArr, Object.assign({ useNiacinEquivalents: true }, weights || options));
    }
    return window.NutritionOptCore.combineRotation(appState, planResults, weights || [], Object.assign({ useNiacinEquivalents: true }, options));
  },

  exportShareURL() {
    return typeof exportShareURL === 'function' ? exportShareURL() : window.location.href;
  },

  loadFromURL(hashOrUrl, opts) {
    return typeof loadFromURL === 'function' ? loadFromURL(hashOrUrl, opts) : false;
  },

  getLastResult() {
    return window.__lastResult ? JSON.parse(JSON.stringify(window.__lastResult)) : null;
  },

  runSensitivity(cKey, opts = {}) {
    const from = opts.from !== undefined ? Number(opts.from) : 0;
    const to = opts.to !== undefined ? Number(opts.to) : 10;
    const steps = Math.max(2, Math.min(200, parseInt(opts.steps ?? 20, 10)));
    const autoPair = opts.autoPair !== false;
    const sweep = computeSensSweepSync(cKey, from, to, steps, autoPair);
    if (opts.updateUI) {
      sensData = sweep;
      sensZoom = { xMin: 0, xMax: 1 };
      renderSensitivityChart();
    }
    return {
      cKey: sweep.cKey,
      from: sweep.from,
      to: sweep.to,
      steps: sweep.steps,
      strictCount: sweep.results.filter(r => r.feasible && r.strictFeasible).length,
      totalCount: sweep.results.length,
      results: sweep.results
    };
  }
};

initApp();
