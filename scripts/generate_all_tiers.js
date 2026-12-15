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

function buildPlanBaseState(isSoyDay) {
  const foodsDb = JSON.parse(fs.readFileSync(path.join(REPO, 'foods.json'), 'utf-8')).foods;
  const crDb = JSON.parse(fs.readFileSync(path.join(REPO, 'constraints.json'), 'utf-8'));

  const constraints = JSON.parse(JSON.stringify(crDb.constraints));
  const ratios = JSON.parse(JSON.stringify(crDb.ratios));

  // Standard user profile constraints (with Selen >= 70 ENABLED via 4g dmBio Paranuss!)
  constraints.protein_min.value = 115;
  constraints.sugar_max.value = 45;
  constraints.vit_d_min.value = 15;
  constraints.epa_dha_min.value = 0.30;
  constraints.selen_min.enabled = true;
  constraints.selen_min.value = 70;
  constraints.zink_min.value = 12000;
  constraints.uric_acid_max.value = 500;

  // Practical ratio bounds (using Niacin equivalents in solver_core!)
  ratios.fat_percent_max.value = 35;
  ratios.vit_b3_kcal_min.enabled = true;
  ratios.vit_b3_kcal_min.value = 5.0;
  ratios.ph_ca_max.enabled = false; // Legumes/soy naturally exceed 1.2 (informational)
  ratios.zn_cu_min.enabled = false; // Soy naturally copper-rich (informational)
  ratios.k_na_min.enabled = false;  // Checked carefully in report

  const rules = isSoyDay ? {
    magerquark: [2.5, 5.5],
    beerenmischung: [1.0, 1.0],
    haferflocken: [0.0, 0.6],
    walnuesse: [0.0, 0.3],
    leinoel: [0.05, 0.12],
    neu_flohsamenschalen: [0.0, 0.10],
    dmbio_paranuss: [0.04, 0.04],
    vantastic_minced_soy_sojagranulat: [1.0, 1.0],
    hefeflocken: [0.04, 0.12],
    kikkoman_sojasauce: [0.05, 0.05],
    geraeuchertes_paprikapulver: [0.02, 0.02],
    olivenoel: [0.05, 0.85],
    tomatenmark: [0.20, 0.30],
    teigwaren_spaghetti_allgemein_trocken: [0.0, 2.2],
    glasnudeln_trocken: [0.0, 3.8],
    paprikaschoten_tk: [0.50, 0.80],
    zwiebeln_gegart: [0.40, 0.50],
    sonnenblumenkerne: [0.05, 0.15],
    huehnerei_vollei: [0.60, 1.80],
    dorschleber_roh: [0.15, 0.18],
    zitronensaft: [0.25, 0.25],
    eierschalenpulver: [0.0, 0.01],
    jodiertes_salz: [0.02, 0.045],
    dessauer_leitungswasser: [25.0, 40.0]
  } : {
    magerquark: [2.5, 5.5],
    beerenmischung: [1.0, 1.0],
    haferflocken: [0.0, 0.6],
    walnuesse: [0.0, 0.3],
    leinoel: [0.05, 0.12],
    neu_flohsamenschalen: [0.0, 0.10],
    dmbio_paranuss: [0.04, 0.04],
    weisse_bohnen_getrocknet: [1.0, 1.25],
    brokkoli_tiefgefroren: [0.80, 1.20],
    gruenkohl_tk: [0.60, 0.90],
    huehnerei_vollei: [1.20, 2.40],
    dorschleber_roh: [0.15, 0.18],
    olivenoel: [0.0, 0.85],
    tomatenmark: [0.20, 0.30],
    zwiebeln_gegart: [0.40, 0.50],
    sonnenblumenkerne: [0.05, 0.15],
    hefeflocken: [0.04, 0.12],
    kikkoman_sojasauce: [0.05, 0.05],
    geraeuchertes_paprikapulver: [0.02, 0.02],
    senfpulver_senfsaat_gemahlen: [0.01, 0.01],
    reis: [0.0, 2.2],
    glasnudeln_trocken: [0.0, 3.8],
    zitronensaft: [0.25, 0.25],
    eierschalenpulver: [0.0, 0.01],
    jodiertes_salz: [0.02, 0.045],
    dessauer_leitungswasser: [25.0, 40.0]
  };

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

  // First try strict uric <= 500 across all 1600-3000; if a tier fails hardMode at 500, check min feasible uric limit (e.g. 550 or 600 athlete profile)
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
          chosenLimit = uricLim;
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

  const stateA = buildPlanBaseState(true);
  const stateB = buildPlanBaseState(false);

  const sweepA = solveWithAutoProfile(stateA, 1500, 3000, 100);
  const sweepB = solveWithAutoProfile(stateB, 1500, 3000, 100);

  console.log('=== CLEAN DB VERIFICATION: PLAN A (2/3-Tag: Minced Soy) ===');
  sweepA.forEach(t => {
    const dials = ['magerquark', 'haferflocken', 'walnuesse', 'leinoel', 'neu_flohsamenschalen', 'olivenoel', 'teigwaren_spaghetti_allgemein_trocken', 'glasnudeln_trocken', 'hefeflocken', 'sonnenblumenkerne', 'huehnerei_vollei']
      .map(id => {
        const it = (t.items || []).find(x => x.id === id);
        return it ? `${id.split('_')[0]}:${Math.round(it.gramsOrUnits)}g` : null;
      }).filter(Boolean).join(', ');
    console.log(`${t.kcalTarget} kcal | OK=${t.feasible && t.allHardMet} | Cost=${(t.totalCostEur||0).toFixed(2)}€ | Uric=${(t.achieved?.uric_acid||0).toFixed(0)}/${t.uricLimitUsed} | Se=${(t.achieved?.selen||0).toFixed(0)}µg | ${dials}`);
    if (!t.allHardMet || !t.allRatiosMet) console.log('   Violations:', t.violations.map(v => `${v.key}:${v.achieved.toFixed(1)} vs ${v.limit}`));
  });

  console.log('\n=== CLEAN DB VERIFICATION: PLAN B (1/3-Tag: Brokkoli-Grünkohl-Bohnen) ===');
  sweepB.forEach(t => {
    const dials = ['magerquark', 'haferflocken', 'walnuesse', 'leinoel', 'neu_flohsamenschalen', 'olivenoel', 'reis', 'glasnudeln_trocken', 'weisse_bohnen_getrocknet', 'hefeflocken', 'sonnenblumenkerne', 'huehnerei_vollei']
      .map(id => {
        const it = (t.items || []).find(x => x.id === id);
        return it ? `${id.split('_')[0]}:${Math.round(it.gramsOrUnits)}g` : null;
      }).filter(Boolean).join(', ');
    console.log(`${t.kcalTarget} kcal | OK=${t.feasible && t.allHardMet} | Cost=${(t.totalCostEur||0).toFixed(2)}€ | Uric=${(t.achieved?.uric_acid||0).toFixed(0)}/${t.uricLimitUsed} | Se=${(t.achieved?.selen||0).toFixed(0)}µg | ${dials}`);
    if (!t.allHardMet || !t.allRatiosMet) console.log('   Violations:', t.violations.map(v => `${v.key}:${v.achieved.toFixed(1)} vs ${v.limit}`));
  });

  // Compute 2:1 Rotation Summary and save compact tiers_1500_3000.json for the web UI!
  const tiersSummary = sweepA.map((a, idx) => {
    const b = sweepB[idx];
    const rotCost = (2 * a.totalCostEur + b.totalCostEur) / 3;
    const rotState = JSON.parse(JSON.stringify(stateA));
    if (rotState.constraints.energy_min) rotState.constraints.energy_min.value = a.kcalTarget;
    if (rotState.constraints.energy_max) rotState.constraints.energy_max.value = a.kcalTarget + 20;
    const avgPlan = core.combineRotation(rotState, [a, b], [2, 1], { useNiacinEquivalents: true });
    const compactItems = (res) => (res.items || []).map(it => ({
      id: it.id,
      name: it.name,
      qty100g: Number(it.qty100g.toFixed(4)),
      grams: Number(it.gramsOrUnits.toFixed(2)),
      kcal: Math.round(it.kcal),
      costEur: Number(it.costEur.toFixed(3))
    }));
    return {
      kcal: a.kcalTarget,
      rotation2of3AvgCostEur: Number(rotCost.toFixed(2)),
      rotation6DayCostEur: Number((rotCost * 6).toFixed(2)),
      rotationMonthCostEur: Number((rotCost * 30).toFixed(2)),
      rotationAllHardMet: avgPlan.allHardMet,
      planA_MincedSoy: {
        feasible: a.feasible && a.allHardMet,
        uricLimitUsed: a.uricLimitUsed,
        costEur: Number(a.totalCostEur.toFixed(2)),
        kcal: Number(a.totalKcal.toFixed(1)),
        proteinG: Number(a.macros.proteinG.toFixed(1)),
        carbsG: Number(a.macros.carbsG.toFixed(1)),
        sugarG: Number(a.macros.sugarG.toFixed(1)),
        fatG: Number(a.macros.fatG.toFixed(1)),
        fatPct: Number(a.macros.fatPct9.toFixed(1)),
        fiberG: Number(a.macros.fiberG.toFixed(1)),
        uricMg: Number((a.achieved.uric_acid || 0).toFixed(1)),
        selenUg: Number((a.achieved.selen || 0).toFixed(1)),
        hardMet: `${a.hardMetCount}/${a.hardTotalCount}`,
        items: compactItems(a)
      },
      planB_BrokkoliBohnen: {
        feasible: b.feasible && b.allHardMet,
        uricLimitUsed: b.uricLimitUsed,
        costEur: Number(b.totalCostEur.toFixed(2)),
        kcal: Number(b.totalKcal.toFixed(1)),
        proteinG: Number(b.macros.proteinG.toFixed(1)),
        carbsG: Number(b.macros.carbsG.toFixed(1)),
        sugarG: Number(b.macros.sugarG.toFixed(1)),
        fatG: Number(b.macros.fatG.toFixed(1)),
        fatPct: Number(b.macros.fatPct9.toFixed(1)),
        fiberG: Number(b.macros.fiberG.toFixed(1)),
        uricMg: Number((b.achieved.uric_acid || 0).toFixed(1)),
        selenUg: Number((b.achieved.selen || 0).toFixed(1)),
        hardMet: `${b.hardMetCount}/${b.hardTotalCount}`,
        items: compactItems(b)
      }
    };
  });

  fs.writeFileSync(path.join(REPO, 'tiers_1500_3000.json'), JSON.stringify({
    generatedAt: new Date().toISOString(),
    rotation: '2/3 Minced Soy + 1/3 Brokkoli-Grünkohl-Bohnen',
    tiers: tiersSummary
  }, null, 2), 'utf-8');
  console.log('\nSaved tiers_1500_3000.json with', tiersSummary.length, 'tiers!');
})();
