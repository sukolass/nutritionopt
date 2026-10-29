import re

with open('solver_logic.js', 'r', encoding='utf-8') as f:
    c = f.read()

# Fix export
c = c.replace('URL.revokeObjectURL(url);', 'setTimeout(() => URL.revokeObjectURL(url), 1000);')

# Fix Âµ
c = c.replace('Âµ', 'µ')

# Add matrix sorting globals
if 'let matrixSortCol' not in c:
    c = c.replace('function renderEfficiencyMatrix', 'let matrixSortCol = "preis_pro_100g_cent";\nlet matrixSortDir = -1;\n\nwindow.sortEfficiencyMatrix = function(col) {\n  if (matrixSortCol === col) matrixSortDir *= -1;\n  else { matrixSortCol = col; matrixSortDir = -1; }\n  if (window.lastResult) { renderEfficiencyMatrix(window.lastResult, window.lastModel, window.lastSlackInfo); }\n}\n\nfunction renderEfficiencyMatrix')

# Store args for re-rendering
c = c.replace('function renderEfficiencyMatrix(result, model, slackInfo) {', 'function renderEfficiencyMatrix(result, model, slackInfo) {\n    window.lastResult = result; window.lastModel = model; window.lastSlackInfo = slackInfo;')

# Inject sorting into activeFoodIndices
sort_logic = '''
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
'''
c = re.sub(r'const activeFoodIndices = Object\.keys\(foodQtys\)\.filter\([^;]+\;', lambda m: m.group(0) + sort_logic, c, count=1)

# Modify header generation
header_gen_old = "let headerHtml = `<tr><th style=\"min-width:140px; text-align:left;\">Lebensmittel</th><th>Menge</th>`;\n    keysConfig.forEach(cfg => { headerHtml += `<th>${cfg.label}<br/><small>${cfg.unit}</small></th>`; });"
header_gen_new = "const getSortArrow = (col) => matrixSortCol === col ? (matrixSortDir === 1 ? '▲' : '▼') : '';\n    let headerHtml = `<tr><th style=\"min-width:140px; text-align:left; cursor:pointer;\" onclick=\"sortEfficiencyMatrix('lebensmittel')\">Lebensmittel ${getSortArrow('lebensmittel')}</th><th style=\"cursor:pointer;\" onclick=\"sortEfficiencyMatrix('Menge')\">Menge ${getSortArrow('Menge')}</th>`;\n    keysConfig.forEach(cfg => { headerHtml += `<th style=\"cursor:pointer;\" onclick=\"sortEfficiencyMatrix('${cfg.key}')\">${cfg.label} ${getSortArrow(cfg.key)}<br/><small>${cfg.unit}</small></th>`; });"
c = c.replace(header_gen_old, header_gen_new)

with open('solver_logic.js', 'w', encoding='utf-8') as f:
    f.write(c)

print("Patch applied to solver_logic.js")
