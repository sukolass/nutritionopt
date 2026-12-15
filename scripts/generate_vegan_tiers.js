const fs = require('fs');
const path = require('path');
const vm = require('vm');
const core = require('../solver_core.js');

const REPO = path.resolve(__dirname, '..');

async function loadSolver() {
  const cached = path.join(__dirname, 'lp_solver_cached.js');
  const txt = fs.readFileSync(cached, 'utf-8');
  const ctx = { window: {}, console };
  ctx.global = ctx; ctx.self = ctx;
  vm.runInNewContext(txt, ctx);
  return ctx.solver || ctx.window.solver;
}

function buildVeganBaseState(planKey) {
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

  const common = {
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

  let rules;
  if (planKey === 'veganA1') {
    rules = {
      ...common,
      vantastic_minced_soy_sojagranulat: [0.70, 1.0],
      paprikaschoten_tk: [0.50, 0.80],
      spinat_tiefgefroren: [0.50, 1.20],
      teigwaren_spaghetti_allgemein_trocken: [0.0, 2.8]
    };
  } else if (planKey === 'veganA2') {
    rules = {
      ...common,
      vantastic_minced_soy_sojagranulat: [0.70, 1.0],
      kartoffeln_ungeschaelt_gekocht: [1.5, 6.0],
      reis: [0.0, 2.5],
      neu_weisskohl_roh: [0.60, 1.2]
    };
  } else {
    rules = {
      ...common,
      kartoffeln_ungeschaelt_gekocht: [0.0, 5.0],
      weisse_bohnen_getrocknet: [0.80, 1.25],
      rewe_naturtofu: [0.50, 1.50],
      brokkoli_tiefgefroren: [0.80, 1.20],
      gruenkohl_tk: [0.60, 0.90],
      senfpulver_senfsaat_gemahlen: [0.01, 0.01],
      reis: [0.0, 2.8]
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
  const stateA1 = buildVeganBaseState('veganA1');
  const stateA2 = buildVeganBaseState('veganA2');
  const stateB = buildVeganBaseState('veganB');

  const sweepA1 = core.solveCalorieSweep(stateA1, { from: 1500, to: 3000, step: 100, useNiacinEquivalents: true, hardMode: true }, solver);
  const sweepA2 = core.solveCalorieSweep(stateA2, { from: 1500, to: 3000, step: 100, useNiacinEquivalents: true, hardMode: true }, solver);
  const sweepB = core.solveCalorieSweep(stateB, { from: 1500, to: 3000, step: 100, useNiacinEquivalents: true, hardMode: true }, solver);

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
    uricLimitUsed: core.getUricMaxForCalories(r.kcalTarget, 500),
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
    const b = sweepB[idx];
    if (!a1.feasible || !a1.allHardMet || !a2.feasible || !a2.allHardMet || !b.feasible || !b.allHardMet) {
      throw new Error(`Vegan tier ${a1.kcalTarget} failed hardMode! A1=${a1.feasible}/${a1.allHardMet} A2=${a2.feasible}/${a2.allHardMet} B=${b.feasible}/${b.allHardMet}`);
    }
    const rotCost = (a1.totalCostEur + a2.totalCostEur + b.totalCostEur) / 3;
    const rotState = JSON.parse(JSON.stringify(stateA1));
    rotState.constraints.energy_min.value = a1.kcalTarget;
    rotState.constraints.energy_max.value = a1.kcalTarget + 20;
    const avgPlan = core.combineRotation(rotState, [a1, a2, b], [1, 1, 1], { useNiacinEquivalents: true });

    console.log(`${a1.kcalTarget} kcal | Rot Ø=${rotCost.toFixed(2)}€ | V-A1=${a1.totalCostEur.toFixed(2)}€ V-A2=${a2.totalCostEur.toFixed(2)}€ V-B=${b.totalCostEur.toFixed(2)}€ | rotOK=${avgPlan.allHardMet}`);

    return {
      kcal: a1.kcalTarget,
      rotation2of3AvgCostEur: Number(rotCost.toFixed(2)),
      rotation6DayCostEur: Number((rotCost * 6).toFixed(2)),
      rotationMonthCostEur: Number((rotCost * 30).toFixed(2)),
      rotationAllHardMet: avgPlan.allHardMet,
      planA1_VeganSoyPasta: formatPlanSummary(a1),
      planA2_VeganSoyKartoffel: formatPlanSummary(a2),
      planB_VeganBrokkoliTofu: formatPlanSummary(b)
    };
  });

  fs.writeFileSync(path.join(REPO, 'tiers_vegan_1500_3000.json'), JSON.stringify({
    generatedAt: new Date().toISOString(),
    rotation: '100% Vegan 3-Plan-Rotation (je 1/3): V-A1 Minced-Soy-Seitan Pasta-Spinat + V-A2 Minced-Soy-Seitan Kartoffel-Weißkohl + V-B Brokkoli-Bohnen-Tofu',
    tiers: tiersSummary
  }, null, 2), 'utf-8');

  console.log('\nSaved tiers_vegan_1500_3000.json with', tiersSummary.length, 'tiers (48 vegan plans)!');
})();
