/**
 * solver_core.js — DOM-free linear programming core for NutritionOpt.
 * Works identically in Node.js (require('./solver_core.js')) and Browser (window.NutritionOptCore).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.NutritionOptCore = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const PARAM_MAP = {
    energy: 'pro_100g_kcal',
    protein: 'eiweiss_g',
    fiber: 'ballaststoffe_g',
    sugar: 'zucker_g',
    epa_dha: 'o3epa_dha',
    lysin: 'lysin_mg',
    methionin: 'methionin_mg',
    leucin: 'leucin_mg',
    vit_a: 'vitamin_a_ug',
    vit_d: 'vitamin_d_ug',
    vit_e: 'vitamin_e_ug',
    vit_k: 'vitamin_k_ug',
    vit_b1: 'vitamin_b1_ug',
    vit_b2: 'vitamin_b2_ug',
    niacin: 'vitamin_b3_ug',
    vit_b5: 'vitamin_b5_ug',
    vit_b6: 'vitamin_b6_ug',
    biotin: 'vitamin_b7_ug',
    folat: 'vitamin_b9_ug',
    vit_b12: 'vitamin_b12_ug',
    vit_c: 'vitamin_c_ug',
    calcium: 'calcium_mg',
    magnesium: 'magnesium_mg',
    kalium: 'kalium_mg',
    natrium: 'natrium_mg',
    chlorid: 'chlorid_mg',
    eisen: 'eisen_ug',
    zink: 'zink_ug',
    selen: 'selen_ug',
    jod: 'iodid_ug',
    kupfer: 'kupfer_ug',
    mangan: 'mangan_ug',
    fluorid: 'fluorid_ug',
    phosphor: 'phosphor_mg',
    uric_acid: 'harnsaeure_aequiv_mg'
  };

  const SCALE_MAX_FIELDS = new Set([
    'natrium_mg', 'chlorid_mg', 'phosphor_mg', 'calcium_mg', 'magnesium_mg',
    'eisen_ug', 'zink_ug', 'kupfer_ug', 'mangan_ug',
    'vitamin_b3_ug', 'vitamin_b6_ug', 'vitamin_c_ug'
  ]);

  function slugifyFoodId(name) {
    return String(name || '')
      .toLowerCase()
      .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
      .replace(/\[neu\]\s*/g, 'neu_')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
  }

  function ensureFoodIds(foods) {
    const used = new Set();
    (foods || []).forEach(f => {
      if (!f.id) {
        const base = slugifyFoodId(f.lebensmittel);
        let candidate = base || 'food';
        let n = 2;
        while (used.has(candidate)) candidate = `${base}_${n++}`;
        f.id = candidate;
      }
      used.add(f.id);
    });
    return foods;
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

  function getWaterTargetForCalories(kcal) {
    const r1 = 1.0, r2 = 0.7, r3 = 0.5;
    if (kcal <= 2000) return kcal * r1;
    if (kcal <= 4000) return 2000 * r1 + (kcal - 2000) * r2;
    return 2000 * r1 + 2000 * r2 + (kcal - 4000) * r3;
  }

  function getFiberTargetForCalories(kcal, ratioPer1000) {
    if (kcal <= 2000) return (ratioPer1000 / 1000) * kcal;
    return (ratioPer1000 / 1000) * 2000 + (kcal - 2000) * (ratioPer1000 * 0.5 / 1000);
  }

  function getSugarMaxForCalories(kcal, baseMax = 40) {
    const b = Number(baseMax) || 40;
    if (!Number.isFinite(kcal) || kcal <= 2000) return b;
    // Damped calorie scaling above 2000 kcal: +35% of baseMax per +1000 kcal, capped at 2.0x baseMax
    const scale = Math.min(2.0, 1 + 0.35 * ((kcal - 2000) / 1000));
    return Math.round(b * scale * 10) / 10;
  }

  function getUricMaxForCalories(kcal, baseMax = 500) {
    const b = Number(baseMax) || 500;
    if (!Number.isFinite(kcal) || kcal <= 2000) return b;
    // Damped calorie scaling above 2000 kcal: +30% of baseMax per +1000 kcal, capped at 1.6x baseMax (500 -> 575 @ 2500 -> 650 @ 3000 -> max 800)
    const scale = Math.min(1.6, 1 + 0.30 * ((kcal - 2000) / 1000));
    return Math.round(b * scale * 10) / 10;
  }

  function getNutrientValue(food, baseKey, options) {
    const field = PARAM_MAP[baseKey];
    let val = Number(food[field]) || 0;
    if (baseKey === 'niacin' && (!options || options.useNiacinEquivalents !== false)) {
      // ~1.1% of dietary protein is tryptophan; 60 mg tryptophan = 1 mg NE => 180 ug NE per g protein
      val += (Number(food.eiweiss_g) || 0) * 180;
    }
    return val;
  }

  function buildModel(state, options = {}) {
    const foods = state.foods || [];
    const constraints = state.constraints || {};
    const ratios = state.ratios || {};
    const hardMode = !!options.hardMode;
    const enforceRatios = options.enforceRatios !== false;
    const penaltyBase = options.penaltyBase || 1e6;
    const useNiacinEquivalents = options.useNiacinEquivalents !== false;

    const model = {
      optimize: 'cost',
      opType: 'min',
      constraints: {},
      variables: {},
      ints: {}
    };
    const slackInfo = {};

    const targetCalories = constraints.energy_min ? Number(constraints.energy_min.value) : 2000;
    const athleteScale = Math.max(1, targetCalories / 2500);

    // 1. Standard Constraints
    for (const key of Object.keys(constraints)) {
      const c = constraints[key];
      if (!c || !c.enabled) continue;
      const parts = key.split('_');
      const type = parts.pop();
      const baseKey = parts.join('_');

      let limitValue = Number(c.value);
      if (key === 'sugar_max' || (c.field === 'zucker_g' && type === 'max')) {
        limitValue = getSugarMaxForCalories(targetCalories, limitValue);
      } else if (key === 'uric_acid_max' || (c.field === 'harnsaeure_aequiv_mg' && type === 'max')) {
        limitValue = getUricMaxForCalories(targetCalories, limitValue);
      } else if (type === 'max' && SCALE_MAX_FIELDS.has(c.field)) {
        limitValue *= athleteScale;
      }

      if (!model.constraints[baseKey]) model.constraints[baseKey] = {};
      model.constraints[baseKey][type] = limitValue;

      if (!hardMode) {
        const prio = c.priority || 3;
        model.variables[`slack_${key}`] = { cost: penaltyBase / prio };
        model.variables[`slack_${key}`][baseKey] = (type === 'min') ? 1 : -1;
        slackInfo[`slack_${key}`] = { label: c.label, unit: c.unit, type, value: limitValue, baseKey };
      }
    }

    // 2. Ratio Constraints
    const ratioDefs = [
      ['fat_percent_min', 'fat_min_ratio', 'min'],
      ['fat_percent_max', 'fat_max_ratio', 'max'],
      ['sat_fat_percent_max', 'sat_fat_ratio', 'max'],
      ['omega_ratio_max', 'omega_ratio', 'max'],
      ['ph_ca_min', 'ph_ca_min_ratio', 'min'],
      ['ph_ca_max', 'ph_ca_max_ratio', 'max'],
      ['zn_cu_min', 'zn_cu_min_ratio', 'min'],
      ['zn_cu_max', 'zn_cu_max_ratio', 'max'],
      ['vit_e_pufa_min', 'vit_e_pufa_ratio', 'min'],
      ['vit_b1_kcal_min', 'vit_b1_kcal_ratio', 'min'],
      ['vit_b2_kcal_min', 'vit_b2_kcal_ratio', 'min'],
      ['vit_b3_kcal_min', 'vit_b3_kcal_ratio', 'min'],
      ['protein_percent_min', 'protein_pct_ratio', 'min'],
      ['k_na_min', 'k_na_ratio', 'min'],
      ['wasser_kcal_min', 'wasser_kcal_ratio', 'min'],
      ['fiber_kcal_min', 'fiber_kcal_ratio', 'min']
    ];

    if (enforceRatios) {
      for (const [key, modelKey, type] of ratioDefs) {
        const c = ratios[key];
        if (!c || !c.enabled) continue;
        model.constraints[modelKey] = { [type]: 0 };
        if (!hardMode) {
          const prio = c.priority || 3;
          model.variables[`slack_ratio_${key}`] = { cost: penaltyBase / prio };
          model.variables[`slack_ratio_${key}`][modelKey] = (type === 'min') ? 1 : -1;
          slackInfo[`slack_ratio_${key}`] = { label: c.label, unit: c.unit, type, value: c.value, isRatio: true, ratioKey: key };
        }
      }
    }

    const effectiveWaterRatio = getWaterTargetForCalories(targetCalories) / Math.max(1, targetCalories);
    const fiberCfg = ratios.fiber_kcal_min;
    const effectiveFiberRatio = fiberCfg ? getFiberTargetForCalories(targetCalories, fiberCfg.value) / Math.max(1, targetCalories) : 0;

    // 3. Food Variables
    foods.forEach((food, index) => {
      if (!food || !food.enabled) return;
      const varName = `food_${index}`;
      const v = { cost: Number(food.preis_pro_100g_cent) || 0 };

      let foodMax = (food.max_qty !== undefined && food.max_qty !== null) ? Number(food.max_qty) : 10;
      if (food.lebensmittel === 'Dessauer Leitungswasser') {
        const minNeededUnits = Math.ceil(getWaterTargetForCalories(targetCalories) / 100);
        if (foodMax < minNeededUnits) foodMax = minNeededUnits;
      }

      model.constraints[`${varName}_qty`] = { min: Number(food.min_qty) || 0, max: foodMax };
      v[`${varName}_qty`] = 1;

      for (const p of Object.keys(PARAM_MAP)) {
        if (model.constraints[p]) {
          v[p] = getNutrientValue(food, p, { useNiacinEquivalents });
        }
      }

      if (enforceRatios) {
        const kcal = Number(food.pro_100g_kcal) || 0;
        const fat = Number(food.fett_g) || 0;
        const pufaG = (Number(food.o6) || 0) + (Number(food.o3ala) || 0) + (Number(food.o3epa_dha) || 0);

        if (ratios.fat_percent_min && ratios.fat_percent_min.enabled) {
          v.fat_min_ratio = fat * 9 - (ratios.fat_percent_min.value / 100) * kcal;
        }
        if (ratios.fat_percent_max && ratios.fat_percent_max.enabled) {
          v.fat_max_ratio = fat * 9 - (ratios.fat_percent_max.value / 100) * kcal;
        }
        if (ratios.sat_fat_percent_max && ratios.sat_fat_percent_max.enabled) {
          v.sat_fat_ratio = (Number(food.ges_fett_g) || 0) - (ratios.sat_fat_percent_max.value / 100) * fat;
        }
        if (ratios.omega_ratio_max && ratios.omega_ratio_max.enabled) {
          v.omega_ratio = (Number(food.o6) || 0) - ratios.omega_ratio_max.value * ((Number(food.o3ala) || 0) + (Number(food.o3epa_dha) || 0));
        }
        if (ratios.ph_ca_min && ratios.ph_ca_min.enabled) {
          v.ph_ca_min_ratio = (Number(food.phosphor_mg) || 0) - ratios.ph_ca_min.value * (Number(food.calcium_mg) || 0);
        }
        if (ratios.ph_ca_max && ratios.ph_ca_max.enabled) {
          v.ph_ca_max_ratio = (Number(food.phosphor_mg) || 0) - ratios.ph_ca_max.value * (Number(food.calcium_mg) || 0);
        }
        if (ratios.zn_cu_min && ratios.zn_cu_min.enabled) {
          v.zn_cu_min_ratio = (Number(food.zink_ug) || 0) - ratios.zn_cu_min.value * (Number(food.kupfer_ug) || 0);
        }
        if (ratios.zn_cu_max && ratios.zn_cu_max.enabled) {
          v.zn_cu_max_ratio = (Number(food.zink_ug) || 0) - ratios.zn_cu_max.value * (Number(food.kupfer_ug) || 0);
        }
        if (ratios.vit_e_pufa_min && ratios.vit_e_pufa_min.enabled) {
          v.vit_e_pufa_ratio = (Number(food.vitamin_e_ug) || 0) - (ratios.vit_e_pufa_min.value * 1000) * pufaG;
        }
        if (ratios.vit_b1_kcal_min && ratios.vit_b1_kcal_min.enabled) {
          v.vit_b1_kcal_ratio = (Number(food.vitamin_b1_ug) || 0) - ratios.vit_b1_kcal_min.value * kcal;
        }
        if (ratios.vit_b2_kcal_min && ratios.vit_b2_kcal_min.enabled) {
          v.vit_b2_kcal_ratio = (Number(food.vitamin_b2_ug) || 0) - ratios.vit_b2_kcal_min.value * kcal;
        }
        if (ratios.vit_b3_kcal_min && ratios.vit_b3_kcal_min.enabled) {
          const b3Val = getNutrientValue(food, 'niacin', { useNiacinEquivalents });
          v.vit_b3_kcal_ratio = b3Val - ratios.vit_b3_kcal_min.value * kcal;
        }
        if (ratios.protein_percent_min && ratios.protein_percent_min.enabled) {
          v.protein_pct_ratio = (Number(food.eiweiss_g) || 0) * 4.1 - (ratios.protein_percent_min.value / 100) * kcal;
        }
        if (ratios.k_na_min && ratios.k_na_min.enabled) {
          v.k_na_ratio = (Number(food.kalium_mg) || 0) - ratios.k_na_min.value * (Number(food.natrium_mg) || 0);
        }
        if (ratios.wasser_kcal_min && ratios.wasser_kcal_min.enabled) {
          v.wasser_kcal_ratio = (Number(food.wasser_g) || 0) - effectiveWaterRatio * kcal;
        }
        if (ratios.fiber_kcal_min && ratios.fiber_kcal_min.enabled) {
          v.fiber_kcal_ratio = (Number(food.ballaststoffe_g) || 0) - effectiveFiberRatio * kcal;
        }
      }

      model.variables[varName] = v;
    });

    return { model, slackInfo };
  }

  function evaluateQuantities(state, foodQtysByIdx, options = {}) {
    const foods = state.foods || [];
    const constraints = state.constraints || {};
    const ratios = state.ratios || {};
    const useNiacinEquivalents = options.useNiacinEquivalents !== false;
    const tol = 1e-3;

    const items = [];
    const achieved = {};
    for (const p of Object.keys(PARAM_MAP)) achieved[p] = 0;

    let totalCostCent = 0;
    let totalFatG = 0, totalSfaG = 0, totalMufaG = 0, totalO6 = 0, totalO3Ala = 0, totalO3Epa = 0;
    let totalCarbsG = 0, totalSugarG = 0, totalFiberG = 0, totalProteinG = 0, totalWaterG = 0, totalKcal = 0;

    for (const [idxStr, qtyRaw] of Object.entries(foodQtysByIdx)) {
      const qty = Number(qtyRaw) || 0;
      if (qty <= 1e-6) continue;
      const idx = Number(idxStr);
      const food = foods[idx];
      if (!food) continue;

      const unit = getFoodUnit(food.lebensmittel);
      const displayQty = unit !== 'g' ? qty : qty * 100;
      const kcal = (Number(food.pro_100g_kcal) || 0) * qty;
      const costCent = (Number(food.preis_pro_100g_cent) || 0) * qty;

      totalCostCent += costCent;
      totalKcal += kcal;
      totalProteinG += (Number(food.eiweiss_g) || 0) * qty;
      totalCarbsG += (Number(food.kohlenhydrate_g) || 0) * qty;
      totalSugarG += (Number(food.zucker_g) || 0) * qty;
      totalFiberG += (Number(food.ballaststoffe_g) || 0) * qty;
      totalFatG += (Number(food.fett_g) || 0) * qty;
      totalSfaG += (Number(food.ges_fett_g) || 0) * qty;
      totalMufaG += (Number(food.einfach_ungesaettigt_g) || 0) * qty;
      totalO6 += (Number(food.o6) || 0) * qty;
      totalO3Ala += (Number(food.o3ala) || 0) * qty;
      totalO3Epa += (Number(food.o3epa_dha) || 0) * qty;
      totalWaterG += (Number(food.wasser_g) || 0) * qty;

      for (const p of Object.keys(PARAM_MAP)) {
        achieved[p] += getNutrientValue(food, p, { useNiacinEquivalents }) * qty;
      }

      items.push({
        idx,
        id: food.id || slugifyFoodId(food.lebensmittel),
        name: food.lebensmittel,
        qty100g: qty,
        gramsOrUnits: displayQty,
        unit,
        kcal,
        costEur: costCent / 100
      });
    }

    const topContribForField = (baseKey) => {
      const contribs = items.map(it => {
        const food = foods[it.idx];
        const val = getNutrientValue(food, baseKey, { useNiacinEquivalents }) * it.qty100g;
        return { id: it.id, name: it.name, value: val };
      }).filter(c => c.value > 0).sort((a, b) => b.value - a.value);
      const sum = achieved[baseKey] || 1;
      return contribs.slice(0, 3).map(c => ({
        name: c.name,
        id: c.id,
        value: c.value,
        pct: (c.value / sum) * 100
      }));
    };

    const targetCalories = constraints.energy_min ? Number(constraints.energy_min.value) : totalKcal;
    const athleteScale = Math.max(1, targetCalories / 2500);

    // Group hard constraints by baseKey
    const groupedHard = {};
    for (const [key, c] of Object.entries(constraints)) {
      if (!c || !c.enabled) continue;
      const parts = key.split('_');
      const type = parts.pop();
      const baseKey = parts.join('_');
      let lim = Number(c.value);
      if (key === 'sugar_max' || (c.field === 'zucker_g' && type === 'max')) {
        lim = getSugarMaxForCalories(targetCalories, lim);
      } else if (key === 'uric_acid_max' || (c.field === 'harnsaeure_aequiv_mg' && type === 'max')) {
        lim = getUricMaxForCalories(targetCalories, lim);
      } else if (type === 'max' && SCALE_MAX_FIELDS.has(c.field)) {
        lim *= athleteScale;
      }

      if (!groupedHard[baseKey]) {
        groupedHard[baseKey] = {
          key: baseKey,
          label: c.label.replace(/\s+(min|max).*$/i, ''),
          unit: c.unit,
          min: null,
          max: null,
          achieved: achieved[baseKey] || 0
        };
      }
      if (type === 'min') groupedHard[baseKey].min = lim;
      if (type === 'max') groupedHard[baseKey].max = lim;
    }

    const hardConstraints = [];
    const violations = [];

    for (const hc of Object.values(groupedHard)) {
      let passed = true;
      let delta = 0;
      let failType = null;
      if (hc.min !== null && hc.achieved < hc.min - tol) {
        passed = false;
        delta = hc.achieved - hc.min;
        failType = 'min';
      } else if (hc.max !== null && hc.achieved > hc.max + tol) {
        passed = false;
        delta = hc.achieved - hc.max;
        failType = 'max';
      }
      hc.passed = passed;
      hardConstraints.push(hc);
      if (!passed) {
        violations.push({
          key: hc.key,
          label: hc.label,
          unit: hc.unit,
          type: failType,
          achieved: hc.achieved,
          limit: failType === 'min' ? hc.min : hc.max,
          delta,
          isRatio: false,
          topContributors: topContribForField(hc.key)
        });
      }
    }

    // Evaluate ratios
    const totalO3 = totalO3Ala + totalO3Epa;
    const totalPufa = totalO6 + totalO3;
    const safeKcal = Math.max(1e-6, totalKcal);
    const safeFat = Math.max(1e-6, totalFatG);

    const ratioValues = {
      omega_ratio_max: totalO3 > 0 ? totalO6 / totalO3 : 0,
      ph_ca_min: achieved.calcium > 0 ? achieved.phosphor / achieved.calcium : 0,
      ph_ca_max: achieved.calcium > 0 ? achieved.phosphor / achieved.calcium : 0,
      zn_cu_min: achieved.kupfer > 0 ? achieved.zink / achieved.kupfer : 0,
      zn_cu_max: achieved.kupfer > 0 ? achieved.zink / achieved.kupfer : 0,
      fat_percent_min: (totalFatG * 9 / safeKcal) * 100,
      fat_percent_max: (totalFatG * 9 / safeKcal) * 100,
      sat_fat_percent_max: (totalSfaG / safeFat) * 100,
      vit_e_pufa_min: totalPufa > 0 ? (achieved.vit_e / 1000) / totalPufa : 0,
      vit_b1_kcal_min: achieved.vit_b1 / safeKcal,
      vit_b2_kcal_min: achieved.vit_b2 / safeKcal,
      vit_b3_kcal_min: achieved.niacin / safeKcal,
      protein_percent_min: (totalProteinG * 4.1 / safeKcal) * 100,
      k_na_min: achieved.natrium > 0 ? achieved.kalium / achieved.natrium : 0,
      wasser_kcal_min: totalWaterG / safeKcal,
      fiber_kcal_min: (totalFiberG / safeKcal) * 1000
    };

    const ratioResults = [];
    for (const [rKey, rDef] of Object.entries(ratios)) {
      if (!rDef || !rDef.enabled) continue;
      const val = ratioValues[rKey];
      if (val === undefined) continue;
      const isMin = rKey.endsWith('_min');
      let limit = Number(rDef.value);
      if (rKey === 'wasser_kcal_min') limit = getWaterTargetForCalories(totalKcal) / safeKcal;
      if (rKey === 'fiber_kcal_min') limit = (getFiberTargetForCalories(totalKcal, limit) / safeKcal) * 1000;

      const passed = isMin ? val >= limit - 1e-3 : val <= limit + 1e-3;
      const entry = {
        key: rKey,
        label: rDef.label,
        unit: rDef.unit,
        type: isMin ? 'min' : 'max',
        limit,
        achieved: val,
        passed
      };
      ratioResults.push(entry);
      if (!passed) {
        violations.push({
          key: rKey,
          label: rDef.label,
          unit: rDef.unit,
          type: entry.type,
          achieved: val,
          limit,
          delta: val - limit,
          isRatio: true,
          topContributors: []
        });
      }
    }

    const hardMetCount = hardConstraints.filter(h => h.passed).length;
    const ratioMetCount = ratioResults.filter(r => r.passed).length;

    return {
      feasible: true,
      allHardMet: hardMetCount === hardConstraints.length,
      allRatiosMet: ratioMetCount === ratioResults.length,
      hardMetCount,
      hardTotalCount: hardConstraints.length,
      ratioMetCount,
      ratioTotalCount: ratioResults.length,
      totalCostEur: totalCostCent / 100,
      totalKcal,
      macros: {
        proteinG: totalProteinG,
        carbsG: totalCarbsG,
        sugarG: totalSugarG,
        fiberG: totalFiberG,
        fatG: totalFatG,
        fatPct9: (totalFatG * 9 / safeKcal) * 100,
        sfaG: totalSfaG,
        mufaG: totalMufaG,
        pufaG: totalPufa,
        o6G: totalO6,
        o3G: totalO3
      },
      achieved,
      items,
      hardConstraints,
      ratios: ratioResults,
      violations
    };
  }

  function solve(state, solverLib, options = {}) {
    if (!solverLib || typeof solverLib.Solve !== 'function') {
      throw new Error('solverLib.Solve is required');
    }
    ensureFoodIds(state.foods);
    const { model, slackInfo } = buildModel(state, options);
    const rawResult = solverLib.Solve(model);
    if (!rawResult || !rawResult.feasible) {
      return {
        feasible: false,
        allHardMet: false,
        allRatiosMet: false,
        violations: [],
        items: [],
        rawResult,
        model,
        slackInfo
      };
    }

    const foodQtys = {};
    for (const [k, v] of Object.entries(rawResult)) {
      if (k.startsWith('food_') && Number(v) > 1e-6) {
        foodQtys[k.split('_')[1]] = Number(v);
      }
    }

    const evalRes = evaluateQuantities(state, foodQtys, options);
    evalRes.rawResult = rawResult;
    evalRes.model = model;
    evalRes.slackInfo = slackInfo;
    return evalRes;
  }

  function audit(state, planMap, options = {}) {
    const foods = ensureFoodIds(state.foods || []);
    const byId = new Map();
    const byName = new Map();
    foods.forEach((f, i) => {
      byId.set(f.id, i);
      byName.set(f.lebensmittel, i);
    });

    const foodQtys = {};
    const missing = [];
    for (const [key, val] of Object.entries(planMap || {})) {
      let idx = -1;
      if (key.startsWith('food_')) idx = Number(key.split('_')[1]);
      else if (byId.has(key)) idx = byId.get(key);
      else if (byName.has(key)) idx = byName.get(key);

      if (idx < 0 || !foods[idx]) {
        missing.push(key);
        continue;
      }
      const num = Number(val) || 0;
      const unit = getFoodUnit(foods[idx].lebensmittel);
      if (options.unit === 'g' && unit === 'g') {
        foodQtys[idx] = num / 100;
      } else {
        foodQtys[idx] = num;
      }
    }

    const res = evaluateQuantities(state, foodQtys, options);
    res.missingFoods = missing;
    return res;
  }

  function diagnose(state, solverLib, options = {}) {
    const hardCheck = solve(state, solverLib, { ...options, hardMode: true });
    if (hardCheck.feasible && hardCheck.allHardMet && hardCheck.allRatiosMet) {
      return { status: 'feasible', hardFeasible: true, result: hardCheck, violations: [] };
    }
    const softCheck = solve(state, solverLib, { ...options, hardMode: false });
    return {
      status: softCheck.feasible ? 'soft_feasible_with_violations' : 'infeasible',
      hardFeasible: false,
      result: softCheck,
      violations: softCheck.violations
    };
  }

  function solveCalorieSweep(baseState, sweepOpts, solverLib) {
    const from = sweepOpts.from ?? 1500;
    const to = sweepOpts.to ?? 3000;
    const step = sweepOpts.step ?? 100;
    const windowWidth = sweepOpts.windowWidth ?? 20;
    const uricMaxFn = sweepOpts.uricMaxFn || null;
    const tiers = [];

    for (let kcal = from; kcal <= to; kcal += step) {
      const cloned = JSON.parse(JSON.stringify(baseState));
      if (cloned.constraints.energy_min) cloned.constraints.energy_min.value = kcal;
      if (cloned.constraints.energy_max) cloned.constraints.energy_max.value = kcal + windowWidth;
      if (uricMaxFn && cloned.constraints.uric_acid_max) {
        cloned.constraints.uric_acid_max.value = uricMaxFn(kcal);
      }
      const res = solve(cloned, solverLib, sweepOpts);
      tiers.push({
        kcalTarget: kcal,
        uricLimit: cloned.constraints.uric_acid_max ? cloned.constraints.uric_acid_max.value : null,
        ...res
      });
    }
    return tiers;
  }

  function combineRotation(state, planResults, weights, options = {}) {
    const totalW = weights.reduce((a, b) => a + b, 0) || 1;
    const avgQtys = {};
    planResults.forEach((res, pIdx) => {
      const w = (weights[pIdx] || 0) / totalW;
      (res.items || []).forEach(it => {
        avgQtys[it.idx] = (avgQtys[it.idx] || 0) + it.qty100g * w;
      });
    });
    return evaluateQuantities(state, avgQtys, options);
  }

  return {
    PARAM_MAP,
    SCALE_MAX_FIELDS,
    slugifyFoodId,
    ensureFoodIds,
    getFoodUnit,
    getWaterTargetForCalories,
    getFiberTargetForCalories,
    getSugarMaxForCalories,
    getUricMaxForCalories,
    buildModel,
    evaluateQuantities,
    solve,
    audit,
    diagnose,
    solveCalorieSweep,
    combineRotation
  };
}));
