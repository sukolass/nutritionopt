const assert = require('assert');
const fs = require('fs');
const path = require('path');
const core = require('../solver_core.js');

const REPO = path.resolve(__dirname, '..');
const foodsDb = JSON.parse(fs.readFileSync(path.join(REPO, 'foods.json'), 'utf-8')).foods;
const crDb = JSON.parse(fs.readFileSync(path.join(REPO, 'constraints.json'), 'utf-8'));
const tiersData = JSON.parse(fs.readFileSync(path.join(REPO, 'tiers_1500_3000.json'), 'utf-8'));
const veganTiersData = JSON.parse(fs.readFileSync(path.join(REPO, 'tiers_vegan_1500_3000.json'), 'utf-8'));

// 1. Database integrity checks
assert.strictEqual(foodsDb.length, 165, `Expected 165 foods, got ${foodsDb.length}`);
const ids = new Set(foodsDb.map(f => f.id));
assert.strictEqual(ids.size, 165, `Expected 165 unique IDs, got ${ids.size}`);

const dairyEggRe = /quark|käse|milch|joghurt|skyr|kefir|molke|whey|mozzarella|feta|ricotta|parmesan|gouda|emmental|cheddar|\bei\b|vollei|eiklar|eierschale/i;
const noO6FatRe = /kokos|butter|mct/i;
const missingPurines = foodsDb.filter(f => (f.eiweiss_g || 0) >= 5 && (f.harnsaeure_aequiv_mg || 0) === 0 && !dairyEggRe.test(f.lebensmittel));
assert.strictEqual(missingPurines.length, 0, `Foods missing purines: ${missingPurines.map(f => f.lebensmittel).join(', ')}`);

const missingO6 = foodsDb.filter(f => (f.fett_g || 0) >= 5 && (f.o6 || 0) === 0 && !noO6FatRe.test(f.lebensmittel));
assert.strictEqual(missingO6.length, 0, `Foods missing O6: ${missingO6.map(f => f.lebensmittel).join(', ')}`);

// 2. Spot-check repaired and added foods
const byId = Object.fromEntries(foodsDb.map(f => [f.id, f]));
assert.strictEqual(byId.sonnenblumenkerne.fett_g, 51.5);
assert.strictEqual(byId.sonnenblumenkerne.zucker_g, 2.6);
assert.strictEqual(byId.sonnenblumenkerne.harnsaeure_aequiv_mg, 145);
assert.strictEqual(byId.sonnenblumenkerne.selen_ug, 53);
assert(Math.abs(byId.vantastic_minced_soy_sojagranulat.preis_pro_100g_cent - 45.9933) < 0.01);
assert.strictEqual(byId.vantastic_minced_soy_sojagranulat.eiweiss_g, 49);
assert.strictEqual(byId.dmbio_paranuss.selen_ug, 1917);
assert.strictEqual(byId.neu_kichererbsen_getrocknet.pro_100g_kcal, 364);
assert.strictEqual(byId.leinsamen.vitamin_d_ug, 0);
assert.strictEqual(byId.neu_spirulina_getrocknet.vitamin_b12_ug, 0);
assert.strictEqual(byId.neu_kakaopulver_schwach_entoelt.vitamin_b12_ug, 0);
assert.strictEqual(byId.mandel_suess_roh.vitamin_b2_ug, 1138);
assert.strictEqual(byId.weizengluten_seitan_fix.eiweiss_g, 78);
assert.strictEqual(byId.reisprotein_isolat_80.eiweiss_g, 82);

// 3. Audit & Diagnose intentional violation detection
const testState = {
  foods: foodsDb,
  constraints: JSON.parse(JSON.stringify(crDb.constraints)),
  ratios: JSON.parse(JSON.stringify(crDb.ratios))
};
testState.constraints.protein_min.value = 115;
testState.constraints.uric_acid_max.value = 100; // intentionally strict to force violation
const evalFail = core.audit(testState, { vantastic_minced_soy_sojagranulat: 2.0 }, { useNiacinEquivalents: true });
assert.strictEqual(evalFail.allHardMet, false, 'Expected intentional failure');
const diag = evalFail.violations;
assert(diag.some(v => v.key === 'uric_acid' && v.topContributors[0].id === 'vantastic_minced_soy_sojagranulat'), 'Expected Minced Soy as top uric acid contributor');

// 4. Audit all 32 plans in tiers_1500_3000.json against strict constraints
assert.strictEqual(tiersData.tiers.length, 16, 'Expected 16 calorie tiers (1500..3000)');
const strictConstraints = JSON.parse(JSON.stringify(crDb.constraints));
strictConstraints.protein_min.value = 115;
strictConstraints.sugar_max.value = 45;
strictConstraints.vit_d_min.value = 15;
strictConstraints.epa_dha_min.value = 0.30;
strictConstraints.selen_min.enabled = true;
strictConstraints.selen_min.value = 70;
strictConstraints.zink_min.value = 12000;
strictConstraints.uric_acid_max.value = 500;

// Verify damped calorie-proportional sugar & uric acid scaling
assert.strictEqual(core.getSugarMaxForCalories(1500, 40), 40);
assert.strictEqual(core.getSugarMaxForCalories(2000, 40), 40);
assert.strictEqual(core.getSugarMaxForCalories(2500, 40), 47);
assert.strictEqual(core.getSugarMaxForCalories(3000, 40), 54);
assert.strictEqual(core.getSugarMaxForCalories(4000, 40), 68);
assert.strictEqual(core.getSugarMaxForCalories(5000, 40), 80);

assert.strictEqual(core.getUricMaxForCalories(1500, 500), 500);
assert.strictEqual(core.getUricMaxForCalories(2000, 500), 500);
assert.strictEqual(core.getUricMaxForCalories(2500, 500), 575);
assert.strictEqual(core.getUricMaxForCalories(3000, 500), 650);
assert.strictEqual(core.getUricMaxForCalories(4000, 500), 800);
assert.strictEqual(core.getUricMaxForCalories(5000, 500), 800);

const strictRatios = JSON.parse(JSON.stringify(crDb.ratios));
strictRatios.fat_percent_max.value = 35;
strictRatios.vit_b3_kcal_min.enabled = true;
strictRatios.vit_b3_kcal_min.value = 5.0;
strictRatios.ph_ca_max.enabled = false;
strictRatios.zn_cu_min.enabled = false;
strictRatios.k_na_min.enabled = false;

let verifiedPlans = 0;
tiersData.tiers.forEach(tier => {
  assert.strictEqual(tier.rotationAllHardMet, true, `Classic tier ${tier.kcal} rotationAllHardMet false`);
  [
    ['planA1_MincedSoyPasta', tier.planA1_MincedSoyPasta],
    ['planA2_MincedSoyKartoffel', tier.planA2_MincedSoyKartoffel],
    ['planA3_MincedSoyWeisskohl', tier.planA3_MincedSoyWeisskohl],
    ['planB_BrokkoliBohnen', tier.planB_BrokkoliBohnen]
  ].forEach(([label, plan]) => {
    assert(plan && plan.feasible, `${tier.kcal} ${label} missing or infeasible`);
    const qtyMap = {};
    plan.items.forEach(it => { qtyMap[it.id] = it.qty100g; });
    assert(!qtyMap.leinsamen, `${tier.kcal} ${label} unexpectedly contains leinsamen`);
    assert((qtyMap.leinoel || 0) * 100 >= 4.9, `${tier.kcal} ${label} missing >=4.9g leinoel`);
    assert((qtyMap.olivenoel || 0) * 100 <= 40.5, `${tier.kcal} ${label} olivenoel > 40.5g`);
    assert((qtyMap.glasnudeln_trocken || 0) * 100 <= 150.5, `${tier.kcal} ${label} glasnudeln > 150.5g`);
    if (label === 'planA3_MincedSoyWeisskohl') {
      assert((qtyMap.neu_weisskohl_roh || 0) * 100 >= 199, `${tier.kcal} ${label} weisskohl < 199g`);
    }
    const c = JSON.parse(JSON.stringify(strictConstraints));
    c.energy_min.value = tier.kcal;
    c.energy_max.value = tier.kcal + 20;
    const res = core.audit({ foods: foodsDb, constraints: c, ratios: strictRatios }, qtyMap, { useNiacinEquivalents: true });
    const realViolations = res.violations.filter(v => Math.abs(v.delta) > 1.0);
    assert.strictEqual(realViolations.length, 0, `${tier.kcal} ${label} real violations (>1.0): ${JSON.stringify(realViolations)}`);
    assert(res.achieved.uric_acid <= core.getUricMaxForCalories(tier.kcal, 500) + 0.5, `${tier.kcal} ${label} uric=${res.achieved.uric_acid}`);
    assert(res.achieved.selen >= 69.5, `${tier.kcal} ${label} selen=${res.achieved.selen}`);
    assert(res.macros.proteinG >= 114.9, `${tier.kcal} ${label} protein=${res.macros.proteinG}`);
    verifiedPlans++;
  });
});

// 5. Verify exact (unrounded) live LP solve at representative tiers 1500, 1800, 2200, 3000 (A1 & A2)
const vm = require('vm');
const cachedSolverPath = path.join(__dirname, 'lp_solver_cached.js');
if (fs.existsSync(cachedSolverPath)) {
  const ctx = { window: {}, console };
  ctx.global = ctx; ctx.self = ctx;
  vm.runInNewContext(fs.readFileSync(cachedSolverPath, 'utf-8'), ctx);
  const solverLib = ctx.solver || ctx.window.solver;
  const planA1Rules = {
    magerquark:[2.5,5.5], beerenmischung:[1,1], haferflocken:[0,1.2], walnuesse:[0,0.45], erdnussmus:[0,0.45], leinoel:[0.05,0.12], neu_flohsamenschalen:[0,0.1], dmbio_paranuss:[0.04,0.04],
    vantastic_minced_soy_sojagranulat:[1,1], hefeflocken:[0.04,0.12], kikkoman_sojasauce:[0.05,0.05], geraeuchertes_paprikapulver:[0.02,0.02],
    olivenoel:[0.05,0.40], tomatenmark:[0.2,0.3], teigwaren_spaghetti_allgemein_trocken:[0,2.8], glasnudeln_trocken:[0,1.5],
    paprikaschoten_tk:[0.5,0.8], zwiebeln_gegart:[0.4,0.5], sonnenblumenkerne:[0.05,0.20], huehnerei_vollei:[0.6,1.8],
    dorschleber_roh:[0.15,0.18], zitronensaft:[0.25,0.25], eierschalenpulver:[0,0.01], jodiertes_salz:[0.02,0.045], dessauer_leitungswasser:[25,40]
  };
  const planA2Rules = {
    magerquark:[2.5,5.5], beerenmischung:[1,1], haferflocken:[0,1.2], walnuesse:[0,0.45], erdnussmus:[0,0.45], leinoel:[0.05,0.12], neu_flohsamenschalen:[0,0.1], dmbio_paranuss:[0.04,0.04],
    vantastic_minced_soy_sojagranulat:[1,1], hefeflocken:[0.04,0.12], kikkoman_sojasauce:[0.05,0.05], geraeuchertes_paprikapulver:[0.02,0.02],
    olivenoel:[0.05,0.40], tomatenmark:[0.2,0.3], kartoffeln_ungeschaelt_gekocht:[1.5,6.0], reis:[0,2.5], glasnudeln_trocken:[0,1.5],
    karotte_gekocht:[0.5,1.0], neu_weisskohl_roh:[0.6,1.2], zwiebeln_gegart:[0.4,0.5], sonnenblumenkerne:[0.05,0.20], huehnerei_vollei:[0.6,1.8],
    dorschleber_roh:[0.15,0.18], zitronensaft:[0.25,0.25], eierschalenpulver:[0,0.01], jodiertes_salz:[0.02,0.045], dessauer_leitungswasser:[25,40]
  };
  const planA3Rules = {
    magerquark:[2.5,5.5], beerenmischung:[1,1], haferflocken:[0,1.2], walnuesse:[0,0.45], erdnussmus:[0,0.45], leinoel:[0.05,0.12], neu_flohsamenschalen:[0,0.1], dmbio_paranuss:[0.04,0.04],
    vantastic_minced_soy_sojagranulat:[1,1], hefeflocken:[0.04,0.12], kikkoman_sojasauce:[0.05,0.05], geraeuchertes_paprikapulver:[0.02,0.02],
    olivenoel:[0.05,0.40], tomatenmark:[0.2,0.3], neu_weisskohl_roh:[2.0,3.5], reis:[0,2.8], glasnudeln_trocken:[0,1.5],
    senfpulver_senfsaat_gemahlen:[0.01,0.01], zwiebeln_gegart:[0.4,0.5], sonnenblumenkerne:[0.05,0.20], huehnerei_vollei:[0.6,1.8],
    dorschleber_roh:[0.15,0.18], zitronensaft:[0.25,0.25], eierschalenpulver:[0,0.01], jodiertes_salz:[0.02,0.045], dessauer_leitungswasser:[25,40]
  };
  [planA1Rules, planA2Rules, planA3Rules].forEach((rules, idx) => {
    const liveFoods = JSON.parse(JSON.stringify(foodsDb)).map(f => {
      const r = rules[f.id];
      f.enabled = !!r; f.min_qty = r ? r[0] : 0; f.max_qty = r ? r[1] : 0;
      return f;
    });
    [1500, 1800, 2200, 3000].forEach(k => {
      const c = JSON.parse(JSON.stringify(strictConstraints));
      c.energy_min.value = k; c.energy_max.value = k + 20;
      const sol = core.solve({ foods: liveFoods, constraints: c, ratios: strictRatios }, solverLib, { useNiacinEquivalents: true, hardMode: true });
      assert.strictEqual(sol.feasible && sol.allHardMet && sol.allRatiosMet, true, `Exact LP (${['A1','A2','A3'][idx]}) failed at ${k} kcal: ${JSON.stringify(sol.violations)}`);
    });
  });
}

console.log(`ALL CLASSIC CHECKS PASSED (${verifiedPlans} plans). Auditing 48 VEGAN plans...`);

assert.strictEqual(veganTiersData.tiers.length, 16, 'Expected 16 vegan tiers');
let verifiedVeganPlans = 0;
veganTiersData.tiers.forEach(tier => {
  assert.strictEqual(tier.rotationAllHardMet, true, `Vegan tier ${tier.kcal} rotationAllHardMet false`);
  [
    ['planA1_VeganSoyPasta', tier.planA1_VeganSoyPasta],
    ['planA2_VeganSoyKartoffel', tier.planA2_VeganSoyKartoffel],
    ['planB_VeganBrokkoliTofu', tier.planB_VeganBrokkoliTofu]
  ].forEach(([label, plan]) => {
    assert(plan && plan.feasible, `Vegan ${tier.kcal} ${label} missing or infeasible`);
    const qtyMap = {};
    plan.items.forEach(it => { qtyMap[it.id] = it.qty100g; });
    assert(!qtyMap.leinsamen, `Vegan ${tier.kcal} ${label} unexpectedly contains leinsamen`);
    assert((qtyMap.leinoel || 0) * 100 >= 4.9, `Vegan ${tier.kcal} ${label} missing >=4.9g leinoel`);
    assert((qtyMap.neu_kakaopulver_schwach_entoelt || 0) * 100 <= 5.05, `Vegan ${tier.kcal} ${label} cacao > 5.05g`);
    assert((qtyMap.olivenoel || 0) * 100 <= 40.5, `Vegan ${tier.kcal} ${label} olivenoel > 40.5g`);
    assert((qtyMap.glasnudeln_trocken || 0) * 100 <= 150.5, `Vegan ${tier.kcal} ${label} glasnudeln > 150.5g`);
    const c = JSON.parse(JSON.stringify(strictConstraints));
    c.energy_min.value = tier.kcal;
    c.energy_max.value = tier.kcal + 20;
    const res = core.audit({ foods: foodsDb, constraints: c, ratios: strictRatios }, qtyMap, { useNiacinEquivalents: true });
    const realViolations = res.violations.filter(v => Math.abs(v.delta) > 1.0);
    assert.strictEqual(realViolations.length, 0, `Vegan ${tier.kcal} ${label} violations: ${JSON.stringify(realViolations)}`);
    assert(res.achieved.uric_acid <= core.getUricMaxForCalories(tier.kcal, 500) + 0.5, `Vegan ${tier.kcal} ${label} uric=${res.achieved.uric_acid}`);
    assert(res.achieved.selen >= 69.5, `Vegan ${tier.kcal} ${label} selen=${res.achieved.selen}`);
    assert(res.macros.proteinG >= 114.9, `Vegan ${tier.kcal} ${label} protein=${res.macros.proteinG}`);
    assert(res.achieved.vit_b12 >= 4.0, `Vegan ${tier.kcal} ${label} b12=${res.achieved.vit_b12}`);
    assert(res.achieved.vit_d >= 15.0, `Vegan ${tier.kcal} ${label} d=${res.achieved.vit_d}`);
    assert(res.achieved.epa_dha >= 0.30, `Vegan ${tier.kcal} ${label} epa=${res.achieved.epa_dha}`);
    verifiedVeganPlans++;
  });
});

console.log(`ALL NODE UNIT TESTS PASSED! (${verifiedPlans} classic + ${verifiedVeganPlans} vegan = ${verifiedPlans + verifiedVeganPlans} tier plans 100% GREEN, 165 foods verified)`);
