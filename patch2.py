import re
import json
import os

with open('index.html', 'r', encoding='utf-8') as f:
    html = f.read()

# Make sure buttons aren't already moved
if 'btn-foods-undo' not in html:
    html = re.sub(r'<button [^>]*id="btn-constraints-undo"[^>]*>.*?</button>', '', html)
    html = re.sub(r'<button [^>]*id="btn-constraints-redo"[^>]*>.*?</button>', '', html)
    html = re.sub(r'<button [^>]*id="btn-disable-all-min"[^>]*>.*?</button>', '', html)
    html = re.sub(r'<button [^>]*id="btn-disable-all-max"[^>]*>.*?</button>', '', html)

    foods_actions_regex = r'(<section id="tab-foods".*?<div class="panel-actions">)'
    new_buttons = '''
          <button id="btn-foods-undo" class="btn btn-secondary" title="Rückgängig (Strg+Z)" disabled>↩️ Undo</button>
          <button id="btn-foods-redo" class="btn btn-secondary" title="Wiederherstellen (Strg+Y)" disabled>↪️ Redo</button>
          <button id="btn-foods-disable-min" class="btn btn-secondary">🔻 Alle Min aus</button>
          <button id="btn-foods-disable-max" class="btn btn-secondary">🔺 Alle Max aus</button>'''
    
    html = re.sub(foods_actions_regex, r'\1' + new_buttons, html, flags=re.DOTALL)
    with open('index.html', 'w', encoding='utf-8') as f:
        f.write(html)
    print("Updated index.html")

with open('app.js', 'r', encoding='utf-8') as f:
    appjs = f.read()

if 'btn-foods-undo' not in appjs:
    # We replace undoConstraints with undoHistory, etc.
    appjs = appjs.replace('undoConstraints', 'undoHistory')
    appjs = appjs.replace('redoConstraints', 'redoHistory')
    appjs = appjs.replace('btn-constraints-undo', 'btn-foods-undo')
    appjs = appjs.replace('btn-constraints-redo', 'btn-foods-redo')
    
    appjs = appjs.replace('disableAllMin', 'disableAllFoodMin')
    appjs = appjs.replace('disableAllMax', 'disableAllFoodMax')
    appjs = appjs.replace('btn-disable-all-min', 'btn-foods-disable-min')
    appjs = appjs.replace('btn-disable-all-max', 'btn-foods-disable-max')
    
    # Redefine what disableAllFoodMin and disableAllFoodMax do
    # we'll inject the logic using re.sub
    max_logic = '''function disableAllFoodMax() {
  saveConstraintState();
  let changed = false;
  appState.foods.forEach(f => {
    if (f.max_qty !== undefined) {
      delete f.max_qty;
      changed = true;
    }
  });
  if (changed) { saveConstraintState(); renderFoodsTable(); saveState(); } else { appStateHistory.pop(); appStateHistoryIndex--; }
}'''
    min_logic = '''function disableAllFoodMin() {
  saveConstraintState();
  let changed = false;
  appState.foods.forEach(f => {
    if (f.min_qty > 0) {
      f.min_qty = 0;
      changed = true;
    }
  });
  if (changed) { saveConstraintState(); renderFoodsTable(); saveState(); } else { appStateHistory.pop(); appStateHistoryIndex--; }
}'''
    appjs = re.sub(r'function disableAllFoodMax\(\) \{.*?\n\}\n', max_logic + '\n', appjs, flags=re.DOTALL)
    appjs = re.sub(r'function disableAllFoodMin\(\) \{.*?\n\}\n', min_logic + '\n', appjs, flags=re.DOTALL)
    
    # We also need to change appStateHistory to track EVERYTHING, because if we only track foods, we lose constraint values if they're not saved.
    # Actually, tracking EVERYTHING is safest.
    global_save = '''function saveConstraintState() {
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
}'''
    appjs = re.sub(r'function saveConstraintState\(\) \{.*?\n\}\n', global_save + '\n', appjs, flags=re.DOTALL)
    
    global_undo = '''function undoHistory() {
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
}'''
    global_redo = '''function redoHistory() {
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
}'''
    appjs = re.sub(r'function undoHistory\(\) \{.*?\n\}\n', global_undo + '\n', appjs, flags=re.DOTALL)
    appjs = re.sub(r'function redoHistory\(\) \{.*?\n\}\n', global_redo + '\n', appjs, flags=re.DOTALL)

    # Make keyboard shortcuts apply when in tab-foods
    # This was already defined previously, but we'll leave it as is if it's there.
    # Now we need to save state when updateFood triggers
    appjs = appjs.replace('function updateFood(index, key, value) {\n  appState.foods', 'function updateFood(index, key, value) {\n  saveConstraintState();\n  appState.foods')

    with open('app.js', 'w', encoding='utf-8') as f:
        f.write(appjs)
    print("Updated app.js")

with open('initial_state.js', 'r', encoding='utf-8') as f:
    content = f.read()

broccoli = {
  "lebensmittel": "Brokkoli tiefgefroren",
  "pro_100g_kcal": 31,
  "preis_pro_100g_cent": 24,
  "eiweiss_g": 4,
  "ballaststoffe_g": 3,
  "salz_g": 0.1,
  "kohlenhydrate_g": 3,
  "zucker_g": 2,
  "fett_g": 0.22,
  "ges_fett_g": 0.04,
  "einfach_ungesaettigt_g": 0.016,
  "o6": 0.022,
  "o3ala": 0.098,
  "o3epa_dha": 0,
  "lysin_mg": 199,
  "methionin_mg": 66,
  "leucin_mg": 212,
  "vitamin_a_ug": 148,
  "vitamin_b1_ug": 90,
  "vitamin_b2_ug": 176,
  "vitamin_b3_ug": 990,
  "vitamin_b5_ug": 1348,
  "vitamin_b6_ug": 246,
  "vitamin_b7_ug": 1,
  "vitamin_b9_ug": 30,
  "vitamin_b12_ug": 0,
  "vitamin_c_ug": 72372,
  "vitamin_d_ug": 0,
  "vitamin_e_ug": 668,
  "vitamin_k_ug": 197,
  "natrium_mg": 23,
  "kalium_mg": 254,
  "calcium_mg": 57,
  "magnesium_mg": 18,
  "phosphor_mg": 62,
  "chlorid_mg": 77,
  "eisen_ug": 815,
  "zink_ug": 459,
  "kupfer_ug": 55,
  "mangan_ug": 464,
  "fluorid_ug": 10,
  "iodid_ug": 15,
  "harnsaeure_aequiv_mg": 89,
  "oxalsaeure_mg": 0,
  "nitrat_mg": 0
}

m = re.search(r'window\.INITIAL_APP_STATE\s*=\s*(.*);', content, flags=re.DOTALL)
if m:
    data = json.loads(m.group(1))
    has_b = any(f['lebensmittel'] == 'Brokkoli tiefgefroren' for f in data['foods'])
    if not has_b:
        data['foods'].append(broccoli)
        new_content = content[:m.start(1)] + json.dumps(data, indent=2) + content[m.end(1):]
        with open('initial_state.js', 'w', encoding='utf-8') as f:
            f.write(new_content)
        print("Added Brokkoli.")

with open('style.css', 'r', encoding='utf-8') as f:
    css = f.read()

if 'white-space: normal' not in css:
    css += '\\n\\n#matrix-tbody td:first-child { white-space: normal; min-width: 150px; }\\n'
    with open('style.css', 'w', encoding='utf-8') as f:
        f.write(css)
    print("Patched style.css")
