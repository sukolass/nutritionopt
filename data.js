// All table columns for display
const keysConfig = [
  {key:"pro_100g_kcal",label:"Kcal",unit:"kcal"},{key:"preis_pro_100g_cent",label:"Preis",unit:"ct"},
  {key:"eiweiss_g",label:"Eiweiß",unit:"g"},{key:"fett_g",label:"Fett",unit:"g"},
  {key:"ges_fett_g",label:"Ges.Fett",unit:"g"},{key:"einfach_ungesaettigt_g",label:"Einf.Ung.",unit:"g"},
  {key:"kohlenhydrate_g",label:"KH",unit:"g"},{key:"zucker_g",label:"Zucker",unit:"g"},
  {key:"ballaststoffe_g",label:"Ballast.",unit:"g"},{key:"salz_g",label:"Salz",unit:"g"},
  {key:"o6",label:"O6",unit:"g"},{key:"o3ala",label:"O3 ALA",unit:"g"},
  {key:"o3epa_dha",label:"EPA+DHA",unit:"g"},
  {key:"lysin_mg",label:"Lysin",unit:"mg"},{key:"methionin_mg",label:"Methionin",unit:"mg"},
  {key:"leucin_mg",label:"Leucin",unit:"mg"},
  {key:"vitamin_a_ug",label:"Vit A",unit:"µg"},{key:"vitamin_b1_ug",label:"B1",unit:"µg"},
  {key:"vitamin_b2_ug",label:"B2",unit:"µg"},{key:"vitamin_b3_ug",label:"B3",unit:"µg"},
  {key:"vitamin_b5_ug",label:"B5",unit:"µg"},{key:"vitamin_b6_ug",label:"B6",unit:"µg"},
  {key:"vitamin_b7_ug",label:"B7",unit:"µg"},{key:"vitamin_b9_ug",label:"B9",unit:"µg"},
  {key:"vitamin_b12_ug",label:"B12",unit:"µg"},{key:"vitamin_c_ug",label:"Vit C",unit:"µg"},
  {key:"vitamin_d_ug",label:"Vit D",unit:"µg"},{key:"vitamin_e_ug",label:"Vit E",unit:"µg"},
  {key:"vitamin_k_ug",label:"Vit K",unit:"µg"},
  {key:"natrium_mg",label:"Na",unit:"mg"},{key:"kalium_mg",label:"K",unit:"mg"},
  {key:"calcium_mg",label:"Ca",unit:"mg"},{key:"magnesium_mg",label:"Mg",unit:"mg"},
  {key:"phosphor_mg",label:"P",unit:"mg"},{key:"chlorid_mg",label:"Cl",unit:"mg"},
  {key:"eisen_ug",label:"Fe",unit:"µg"},{key:"zink_ug",label:"Zn",unit:"µg"},
  {key:"kupfer_ug",label:"Cu",unit:"µg"},{key:"mangan_ug",label:"Mn",unit:"µg"},
  {key:"fluorid_ug",label:"F",unit:"µg"},{key:"iodid_ug",label:"Jod",unit:"µg"},
  {key:"selen_ug",label:"Se",unit:"µg"},{key:"harnsaeure_aequiv_mg",label:"Harns.",unit:"mg"},
  {key:"wasser_g",label:"Wasser",unit:"g"}
];

// Constraints: field = data key, factor = multiply display value to get data-unit threshold
const defaultConstraints = {
  energy_min:{value:1500,unit:"kcal",label:"Energie min",field:"pro_100g_kcal",factor:1,priority:1,enabled:true},
  energy_max:{value:2000,unit:"kcal",label:"Energie max",field:"pro_100g_kcal",factor:1,priority:1,enabled:true},
  protein_min:{value:115,unit:"g",label:"Eiweiß min",field:"eiweiss_g",factor:1,priority:1,enabled:true},
  fiber_min:{value:30,unit:"g",label:"Ballaststoffe min",field:"ballaststoffe_g",factor:1,priority:2,enabled:true},
  sugar_max:{value:50,unit:"g",label:"Zucker max",field:"zucker_g",factor:1,priority:3,enabled:true},
  epa_dha_min:{value:0.25,unit:"g",label:"EPA+DHA min",field:"o3epa_dha",factor:1,priority:1,enabled:true},
  lysin_min:{value:2310,unit:"mg",label:"Lysin min",field:"lysin_mg",factor:1,priority:2,enabled:true},
  methionin_min:{value:1155,unit:"mg",label:"Methionin min",field:"methionin_mg",factor:1,priority:2,enabled:true},
  leucin_min:{value:3000,unit:"mg",label:"Leucin min",field:"leucin_mg",factor:1,priority:2,enabled:true},
  vit_a_min:{value:850,unit:"µg",label:"Vit A min",field:"vitamin_a_ug",factor:1,priority:2,enabled:true},
  vit_a_max:{value:3200,unit:"µg",label:"Vit A max",field:"vitamin_a_ug",factor:1,priority:3,enabled:true},
  vit_d_min:{value:20,unit:"µg",label:"Vit D min",field:"vitamin_d_ug",factor:1,priority:2,enabled:true},
  vit_d_max:{value:100,unit:"µg",label:"Vit D max",field:"vitamin_d_ug",factor:1,priority:3,enabled:true},
  vit_e_min:{value:14000,unit:"µg",label:"Vit E min (14mg)",field:"vitamin_e_ug",factor:1,priority:2,enabled:true},
  vit_e_max:{value:300000,unit:"µg",label:"Vit E max (300mg)",field:"vitamin_e_ug",factor:1,priority:3,enabled:true},
  vit_k_min:{value:70,unit:"µg",label:"Vit K min",field:"vitamin_k_ug",factor:1,priority:3,enabled:true},
  vit_b1_min:{value:1200,unit:"µg",label:"B1 min (1.2mg)",field:"vitamin_b1_ug",factor:1,priority:2,enabled:true},
  vit_b2_min:{value:1400,unit:"µg",label:"B2 min (1.4mg)",field:"vitamin_b2_ug",factor:1,priority:2,enabled:true},
  niacin_min:{value:12000,unit:"µg",label:"B3 min (15mg)",field:"vitamin_b3_ug",factor:1,priority:2,enabled:false},
  niacin_max:{value:35000,unit:"µg",label:"B3 max (35mg)",field:"vitamin_b3_ug",factor:1,priority:3,enabled:false},
  vit_b5_min:{value:5000,unit:"µg",label:"B5 min (5mg)",field:"vitamin_b5_ug",factor:1,priority:3,enabled:true},
  vit_b6_min:{value:1600,unit:"µg",label:"B6 min (1.6mg)",field:"vitamin_b6_ug",factor:1,priority:2,enabled:true},
  vit_b6_max:{value:25000,unit:"µg",label:"B6 max (25mg)",field:"vitamin_b6_ug",factor:1,priority:3,enabled:true},
  biotin_min:{value:40,unit:"µg",label:"Biotin min",field:"vitamin_b7_ug",factor:1,priority:3,enabled:true},
  folat_min:{value:300,unit:"µg",label:"Folat min",field:"vitamin_b9_ug",factor:1,priority:2,enabled:true},
  folat_max:{value:1000,unit:"µg",label:"Folat max",field:"vitamin_b9_ug",factor:1,priority:3,enabled:true},
  vit_b12_min:{value:4,unit:"µg",label:"B12 min",field:"vitamin_b12_ug",factor:1,priority:1,enabled:true},
  vit_c_min:{value:110000,unit:"µg",label:"Vit C min (110mg)",field:"vitamin_c_ug",factor:1,priority:2,enabled:true},
  vit_c_max:{value:1000000,unit:"µg",label:"Vit C max (1000mg)",field:"vitamin_c_ug",factor:1,priority:3,enabled:true},
  calcium_min:{value:1000,unit:"mg",label:"Calcium min",field:"calcium_mg",factor:1,priority:2,enabled:true},
  calcium_max:{value:2500,unit:"mg",label:"Calcium max",field:"calcium_mg",factor:1,priority:3,enabled:true},
  magnesium_min:{value:350,unit:"mg",label:"Magnesium min",field:"magnesium_mg",factor:1,priority:2,enabled:true},
  magnesium_max:{value:1000,unit:"mg",label:"Magnesium max",field:"magnesium_mg",factor:1,priority:3,enabled:true},
  kalium_min:{value:4000,unit:"mg",label:"Kalium min",field:"kalium_mg",factor:1,priority:2,enabled:true},
  natrium_min:{value:1500,unit:"mg",label:"Natrium min",field:"natrium_mg",factor:1,priority:3,enabled:true},
  natrium_max:{value:2400,unit:"mg",label:"Natrium max",field:"natrium_mg",factor:1,priority:3,enabled:true},
  chlorid_min:{value:2300,unit:"mg",label:"Chlorid min",field:"chlorid_mg",factor:1,priority:5,enabled:true},
  chlorid_max:{value:12000,unit:"mg",label:"Chlorid max",field:"chlorid_mg",factor:1,priority:5,enabled:true},
  eisen_min:{value:10000,unit:"µg",label:"Eisen min (10mg)",field:"eisen_ug",factor:1,priority:2,enabled:true},
  eisen_max:{value:45000,unit:"µg",label:"Eisen max (45mg)",field:"eisen_ug",factor:1,priority:3,enabled:true},
  zink_min:{value:14000,unit:"µg",label:"Zink min (14mg)",field:"zink_ug",factor:1,priority:2,enabled:true},
  zink_max:{value:25000,unit:"µg",label:"Zink max (25mg)",field:"zink_ug",factor:1,priority:3,enabled:true},
  selen_min:{value:70,unit:"µg",label:"Selen min",field:"selen_ug",factor:1,priority:2,enabled:true},
  selen_max:{value:255,unit:"µg",label:"Selen max",field:"selen_ug",factor:1,priority:3,enabled:false},
  jod_min:{value:200,unit:"µg",label:"Jod min",field:"iodid_ug",factor:1,priority:2,enabled:true},
  jod_max:{value:600,unit:"µg",label:"Jod max",field:"iodid_ug",factor:1,priority:3,enabled:false},
  kupfer_min:{value:1500,unit:"µg",label:"Kupfer min (1.5mg)",field:"kupfer_ug",factor:1,priority:3,enabled:true},
  kupfer_max:{value:5000,unit:"µg",label:"Kupfer max (5mg)",field:"kupfer_ug",factor:1,priority:3,enabled:true},
  mangan_min:{value:3000,unit:"µg",label:"Mangan min (3mg)",field:"mangan_ug",factor:1,priority:4,enabled:true},
  fluorid_min:{value:3100,unit:"µg",label:"Fluorid min (3.1mg)",field:"fluorid_ug",factor:1,priority:5,enabled:false},
  fluorid_max:{value:7000,unit:"µg",label:"Fluorid max (7mg)",field:"fluorid_ug",factor:1,priority:5,enabled:true},
  phosphor_min:{value:700,unit:"mg",label:"Phosphor min",field:"phosphor_mg",factor:1,priority:3,enabled:true},
  phosphor_max:{value:3000,unit:"mg",label:"Phosphor max",field:"phosphor_mg",factor:1,priority:3,enabled:true},
  uric_acid_max:{value:600,unit:"mg",label:"Harnsäure max",field:"harnsaeure_aequiv_mg",factor:1,priority:4,enabled:true}
};

const defaultRatios = {
  omega_ratio_max:{value:6,unit:"o6:o3",label:"Omega6:Omega3 max",priority:1,enabled:true},
  ph_ca_min:{value:1,unit:"Ph:Ca",label:"Phosphor:Calcium min",priority:4,enabled:true},
  ph_ca_max:{value:1.5,unit:"Ph:Ca",label:"Phosphor:Calcium max",priority:4,enabled:true},
  zn_cu_min:{value:7,unit:"Zn:Cu",label:"Zink:Kupfer min",priority:4,enabled:true},
  zn_cu_max:{value:12,unit:"Zn:Cu",label:"Zink:Kupfer max",priority:4,enabled:true},
  fat_percent_min:{value:20,unit:"%",label:"Fettanteil min %",priority:1,enabled:true},
  fat_percent_max:{value:40,unit:"%",label:"Fettanteil max %",priority:4,enabled:true},
  sat_fat_percent_max:{value:33,unit:"%",label:"Ges. Fett vom Fett max %",priority:4,enabled:true},
  vit_e_pufa_min:{value:0.5,unit:"mg/g",label:"Vit E pro g PUFA min",priority:2,enabled:true},
  vit_b1_kcal_min:{value:0.4,unit:"µg/kcal",label:"Vit B1 pro kcal min",priority:2,enabled:true},
  vit_b2_kcal_min:{value:0.6,unit:"µg/kcal",label:"Vit B2 pro kcal min",priority:2,enabled:true},
  vit_b3_kcal_min:{value:6.6,unit:"µg/kcal",label:"Vit B3 pro kcal min",priority:2,enabled:false},
  protein_percent_min:{value:15,unit:"%",label:"Energie aus Protein min %",priority:1,enabled:true},
  k_na_min:{value:2,unit:"K:Na",label:"Kalium:Natrium min",priority:3,enabled:true},
  wasser_kcal_min:{value:1,unit:"g/kcal",label:"Wasser pro kcal min",priority:4,enabled:true},
  fiber_kcal_min:{value:15,unit:"g/1000kcal",label:"Ballaststoffe pro 1000 kcal min",priority:3,enabled:true}
};

function slugifyFoodId(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/\[neu\]\s*/g, 'neu_')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

// Combine all food arrays and build objects
const _ALL = _A.concat(_B, _C, (typeof _D !== 'undefined' ? _D : []));
const _usedFoodIds = new Set();
const defaultFoods = _ALL.map(row => {
  const obj = {};
  for (let i = 0; i < _K.length; i++) { 
    obj[_K[i]] = row[i]; 
  }
  const baseId = slugifyFoodId(obj.lebensmittel);
  let fid = baseId;
  let n = 2;
  while (_usedFoodIds.has(fid)) {
    fid = `${baseId}_${n++}`;
  }
  _usedFoodIds.add(fid);
  obj.id = fid;

  if (obj.lebensmittel && obj.lebensmittel.startsWith('[NEU]')) {
    obj.is_new = true;
  }
  
  // Custom logic requested: set min_qty to 0 everywhere EXCEPT Egg
  if (obj.lebensmittel === "Hühnerei Vollei") {
    obj.min_qty = 1.0;
    obj.enabled = true;
  } else {
    obj.min_qty = 0.0;
    obj.enabled = true; 
  }
  obj.max_qty = 10;
  return obj;
});
