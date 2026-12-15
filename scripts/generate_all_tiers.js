const fs = require('fs');
const path = require('path');
const vm = require('vm');
const core = require('../solver_core.js');

const REPO = path.resolve(__dirname, '..');

async function loadSolver() {
  const cached = path.join(__dirname, 'lp_solver_cached.js');
  let txt;
  if (fs.existsSync(cached)) {
    txt = fs.readFileSync(cached, 'utf-8');
  } else {
    const res = await fetch('https://unpkg.com/javascript-lp-solver@0.4.24/prod/solver.js');
    txt = await res.text();
    fs.writeFileSync(cached, txt, 'utf-8');
  }
  const ctx = { window: {}, console };
  ctx.global = ctx; ctx.self = ctx;
  vm.runInNewContext(txt, ctx);
  return ctx.solver || ctx.window.solver;
}

function buildPlanBaseState(planKey) {
  const foodsDb = JSON.parse(fs.readFileSync(path.join(REPO, 'foods.json'), 'utf-8')).foods;
  const crDb = JSON.parse(fs.readFileSync(path.join(REPO, 'constraints.json'), 'utf-8'));

  const constraints = JSON.parse(JSON.stringify(crDb.constraints));
  const ratios = JSON.parse(JSON.stringify(crDb.ratios));

  constraints.protein_min.value = 115;
  constraints.sugar_max.value = 45;
  constraints.vit_d_min.value = 15;
  constraints.epa_dha_min.value = 0.30;
  constraints.selen_min.enabled = true;
  constraints.selen_min.value = 70;
  constraints.zink_min.value = 12000;
  constraints.uric_acid_max.value = 500;

  ratios.fat_percent_max.value = 35;
  ratios.vit_b3_kcal_min.enabled = true;
  ratios.vit_b3_kcal_min.value = 5.0;
  ratios.ph_ca_max.enabled = false;
  ratios.zn_cu_min.enabled = false;
  ratios.k_na_min.enabled = false;

  const cBase = {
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

  let rules;
  if (planKey === 'planA1') {
    rules = {
      ...cBase,
      vantastic_minced_soy_sojagranulat: [1.0, 1.0],
      teigwaren_spaghetti_allgemein_trocken: [0.0, 2.8],
      glasnudeln_trocken: [0.0, 1.5],
      paprikaschoten_tk: [0.50, 0.80]
    };
  } else if (planKey === 'planA2') {
    rules = {
      ...cBase,
      vantastic_minced_soy_sojagranulat: [1.0, 1.0],
      kartoffeln_ungeschaelt_gekocht: [1.5, 6.0],
      reis: [0.0, 2.5],
      glasnudeln_trocken: [0.0, 1.5],
      karotte_gekocht: [0.50, 1.0],
      neu_weisskohl_roh: [0.60, 1.2]
    };
  } else if (planKey === 'planA3') {
    rules = {
      ...cBase,
      vantastic_minced_soy_sojagranulat: [1.0, 1.0],
      neu_weisskohl_roh: [2.0, 3.5],
      reis: [0.0, 2.8],
      glasnudeln_trocken: [0.0, 1.5],
      senfpulver_senfsaat_gemahlen: [0.01, 0.01]
    };
  } else {
    rules = {
      ...cBase,
      olivenoel: [0.0, 0.40],
      huehnerei_vollei: [1.20, 2.40],
      weisse_bohnen_getrocknet: [1.0, 1.25],
      brokkoli_tiefgefroren: [0.80, 1.20],
      gruenkohl_tk: [0.60, 0.90],
      senfpulver_senfsaat_gemahlen: [0.01, 0.01],
      reis: [0.0, 2.8],
      glasnudeln_trocken: [0.0, 1.5]
    };
  }

  foodsDb.forEach(f => {
    if (rules[f.id]) {
      f.enabled = true;
      f.min_qty = rules[f.id][0];
      f.max_qty = rules[f.id][1];
    } else {
      f.enabled = false;
      f.min_qty = 0;
      f.max_qty = 0;
    }
  });

  return { foods: foodsDb, constraints, ratios };
}

(async () => {
  const solver = await loadSolver();

  function solveWithAutoProfile(baseState, from, to, step) {
    const out = [];
    for (let kcal = from; kcal <= to; kcal += step) {
      let chosenLimit = 500;
      let res = null;
      for (const uricLim of [500, 550, 600, 650]) {
        const s = JSON.parse(JSON.stringify(baseState));
        s.constraints.energy_min.value = kcal;
        s.constraints.energy_max.value = kcal + 20;
        s.constraints.uric_acid_max.value = uricLim;
        const test = core.solve(s, solver, { hardMode: true, enforceRatios: true, useNiacinEquivalents: true });
        if (test.feasible && test.allHardMet && test.allRatiosMet) {
          chosenLimit = core.getUricMaxForCalories(kcal, uricLim);
          res = test;
          break;
        }
      }
      if (!res) {
        const s = JSON.parse(JSON.stringify(baseState));
        s.constraints.energy_min.value = kcal;
        s.constraints.energy_max.value = kcal + 20;
        s.constraints.uric_acid_max.value = 650;
        res = core.solve(s, solver, { hardMode: false, enforceRatios: true, useNiacinEquivalents: true });
        chosenLimit = 650;
      }
      out.push({ kcalTarget: kcal, uricLimitUsed: chosenLimit, ...res });
    }
    return out;
  }

  const stateA1 = buildPlanBaseState('planA1');
  const stateA2 = buildPlanBaseState('planA2');
  const stateA3 = buildPlanBaseState('planA3');
  const stateB = buildPlanBaseState('planB');

  const sweepA1 = solveWithAutoProfile(stateA1, 1500, 3000, 100);
  const sweepA2 = solveWithAutoProfile(stateA2, 1500, 3000, 100);
  const sweepA3 = solveWithAutoProfile(stateA3, 1500, 3000, 100);
  const sweepB = solveWithAutoProfile(stateB, 1500, 3000, 100);

  const compactItems = (res) => (res.items || []).map(it => ({
    id: it.id,
    name: it.name,
    qty100g: Number(it.qty100g.toFixed(5)),
    grams: Number(it.gramsOrUnits.toFixed(2)),
    kcal: Math.round(it.kcal),
    costEur: Number(it.costEur.toFixed(3))
  }));

  const formatPlanSummary = (r) => ({
    feasible: r.feasible && r.allHardMet,
    uricLimitUsed: r.uricLimitUsed,
    costEur: Number(r.totalCostEur.toFixed(2)),
    kcal: Number(r.totalKcal.toFixed(1)),
    proteinG: Number(r.macros.proteinG.toFixed(1)),
    carbsG: Number(r.macros.carbsG.toFixed(1)),
    sugarG: Number(r.macros.sugarG.toFixed(1)),
    fatG: Number(r.macros.fatG.toFixed(1)),
    fatPct: Number(r.macros.fatPct9.toFixed(1)),
    fiberG: Number(r.macros.fiberG.toFixed(1)),
    uricMg: Number((r.achieved.uric_acid || 0).toFixed(1)),
    selenUg: Number((r.achieved.selen || 0).toFixed(1)),
    hardMet: `${r.hardMetCount}/${r.hardTotalCount}`,
    items: compactItems(r)
  });

  const tiersSummary = sweepA1.map((a1, idx) => {
    const a2 = sweepA2[idx];
    const a3 = sweepA3[idx];
    const b = sweepB[idx];
    const rotCost = (2 * a1.totalCostEur + 2 * a2.totalCostEur + 2 * a3.totalCostEur + 3 * b.totalCostEur) / 9;
    const rotState = JSON.parse(JSON.stringify(stateA1));
    if (rotState.constraints.energy_min) rotState.constraints.energy_min.value = a1.kcalTarget;
    if (rotState.constraints.energy_max) rotState.constraints.energy_max.value = a1.kcalTarget + 20;
    const avgPlan = core.combineRotation(rotState, [a1, a2, a3, b], [2, 2, 2, 3], { useNiacinEquivalents: true });

    console.log(`${a1.kcalTarget} kcal | Rot Ø=${rotCost.toFixed(2)}€ | A1=${a1.totalCostEur.toFixed(2)}€ A2=${a2.totalCostEur.toFixed(2)}€ A3=${a3.totalCostEur.toFixed(2)}€ B=${b.totalCostEur.toFixed(2)}€ | rotOK=${avgPlan.allHardMet}`);

    return {
      kcal: a1.kcalTarget,
      rotation2of3AvgCostEur: Number(rotCost.toFixed(2)),
      rotation6DayCostEur: Number((rotCost * 6).toFixed(2)),
      rotationMonthCostEur: Number((rotCost * 30).toFixed(2)),
      rotationAllHardMet: avgPlan.allHardMet,
      planA1_MincedSoyPasta: formatPlanSummary(a1),
      planA2_MincedSoyKartoffel: formatPlanSummary(a2),
      planA3_MincedSoyWeisskohl: formatPlanSummary(a3),
      planB_BrokkoliBohnen: formatPlanSummary(b)
    };
  });

  fs.writeFileSync(path.join(REPO, 'tiers_1500_3000.json'), JSON.stringify({
    generatedAt: new Date().toISOString(),
    rotation: 'Klassisch 4-Plan-Rotation (2/3 Soy: A1 Pasta, A2 Kartoffel, A3 Weißkohl-Krautpfanne + 1/3 B Brokkoli-Bohnen)',
    tiers: tiersSummary
  }, null, 2), 'utf-8');
  console.log('\nSaved tiers_1500_3000.json with', tiersSummary.length, 'tiers (64 classic plans)!');
})();
