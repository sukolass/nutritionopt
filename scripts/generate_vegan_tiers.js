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

function buildVeganBaseState(isSoySeitanDay) {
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
    haferflocken: [0.40, 0.80],
    beerenmischung: [1.0, 1.0],
    neu_kakaopulver_schwach_entoelt: [0.05, 0.05],
    leinoel: [0.05, 0.12],
    neu_flohsamenschalen: [0.0, 0.10],
    walnuesse: [0.0, 0.30],
    dmbio_paranuss: [0.04, 0.04],
    reisprotein_isolat_80: [0.20, 0.50],
    weizengluten_seitan_fix: [0.25, 0.85],
    hefeflocken: [0.04, 0.06],
    kikkoman_sojasauce: [0.05, 0.05],
    geraeuchertes_paprikapulver: [0.02, 0.02],
    olivenoel: [0.0, 0.85],
    tomatenmark: [0.20, 0.30],
    zwiebeln_gegart: [0.40, 0.50],
    karotte_gekocht: [0.50, 0.80],
    kartoffeln_ungeschaelt_gekocht: [0.0, 4.0],
    sonnenblumenkerne: [0.05, 0.20],
    neu_kuerbiskerne: [0.0, 0.50],
    algenoel_omega_3_epa_dha_vegan: [0.005, 0.012],
    calciumcitrat_pulver_vegan_21_ca: [0.0, 0.05],
    vegan_basis_kombi_b12_d3_jod_b2_b5_1_stueck: [1, 1],
    zitronensaft: [0.15, 0.25],
    jodiertes_salz: [0.02, 0.045],
    dessauer_leitungswasser: [25.0, 40.0],
    glasnudeln_trocken: [0.0, 3.8],
    vitamin_e_tropfen: [0.0, 1.0]
  };

  const rules = isSoySeitanDay
    ? {
        ...common,
        vantastic_minced_soy_sojagranulat: [0.70, 1.0],
        paprikaschoten_tk: [0.50, 0.80],
        teigwaren_spaghetti_allgemein_trocken: [0.0, 2.2]
      }
    : {
        ...common,
        weisse_bohnen_getrocknet: [0.80, 1.25],
        rewe_naturtofu: [0.50, 1.50],
        brokkoli_tiefgefroren: [0.80, 1.20],
        gruenkohl_tk: [0.60, 0.90],
        senfpulver_senfsaat_gemahlen: [0.01, 0.01],
        reis: [0.0, 2.2]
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
  const stateA = buildVeganBaseState(true);
  const stateB = buildVeganBaseState(false);

  const sweepA = core.solveCalorieSweep(stateA, { from: 1500, to: 3000, step: 100, useNiacinEquivalents: true, hardMode: true }, solver);
  const sweepB = core.solveCalorieSweep(stateB, { from: 1500, to: 3000, step: 100, useNiacinEquivalents: true, hardMode: true }, solver);

  const compactItems = (res) => (res.items || []).map(it => ({
    id: it.id,
    name: it.name,
    qty100g: Number(it.qty100g.toFixed(4)),
    grams: Number(it.gramsOrUnits.toFixed(2)),
    kcal: Math.round(it.kcal),
    costEur: Number(it.costEur.toFixed(3))
  }));

  const tiersSummary = sweepA.map((a, idx) => {
    const b = sweepB[idx];
    if (!a.feasible || !a.allHardMet || !b.feasible || !b.allHardMet) {
      throw new Error(`Vegan tier ${a.kcalTarget} failed hardMode! A=${a.feasible}/${a.allHardMet} B=${b.feasible}/${b.allHardMet}`);
    }
    const rotCost = (2 * a.totalCostEur + b.totalCostEur) / 3;
    const rotState = JSON.parse(JSON.stringify(stateA));
    rotState.constraints.energy_min.value = a.kcalTarget;
    rotState.constraints.energy_max.value = a.kcalTarget + 20;
    const avgPlan = core.combineRotation(rotState, [a, b], [2, 1], { useNiacinEquivalents: true });

    console.log(`${a.kcalTarget} kcal | Rot Ø=${rotCost.toFixed(2)}€ | A=${a.totalCostEur.toFixed(2)}€ (HS=${a.achieved.uric_acid.toFixed(0)}, Se=${a.achieved.selen.toFixed(0)}) | B=${b.totalCostEur.toFixed(2)}€ (HS=${b.achieved.uric_acid.toFixed(0)}, Se=${b.achieved.selen.toFixed(0)}) | rotOK=${avgPlan.allHardMet}`);

    return {
      kcal: a.kcalTarget,
      rotation2of3AvgCostEur: Number(rotCost.toFixed(2)),
      rotation6DayCostEur: Number((rotCost * 6).toFixed(2)),
      rotationMonthCostEur: Number((rotCost * 30).toFixed(2)),
      rotationAllHardMet: avgPlan.allHardMet,
      planA_VeganSoySeitan: {
        feasible: a.feasible && a.allHardMet,
        uricLimitUsed: 500,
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
      planB_VeganBrokkoliTofu: {
        feasible: b.feasible && b.allHardMet,
        uricLimitUsed: 500,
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

  fs.writeFileSync(path.join(REPO, 'tiers_vegan_1500_3000.json'), JSON.stringify({
    generatedAt: new Date().toISOString(),
    rotation: '100% Vegan: 2/3 Schoko-Porridge + Minced-Soy-Seitan & 1/3 Schoko-Porridge + Brokkoli-Bohnen-Tofu',
    tiers: tiersSummary
  }, null, 2), 'utf-8');

  console.log('\nSaved tiers_vegan_1500_3000.json with', tiersSummary.length, 'tiers!');
})();
