import json
import os
import re
import subprocess

REPO = r"C:\Users\boern\.gemini\antigravity\scratch\stigler-optimizer"

def slugify_food_id(name):
    s = name.lower()
    for a, b in [("ä", "ae"), ("ö", "oe"), ("ü", "ue"), ("ß", "ss")]:
        s = s.replace(a, b)
    s = re.sub(r"\[neu\]\s*", "neu_", s)
    s = re.sub(r"[^a-z0-9]+", "_", s)
    s = s.strip("_")
    return s

# Load initial_state.js via node for exact JSON parsing
node_dump = subprocess.check_output(
    [
        "node",
        "-e",
        f"""
const fs = require('fs'); const vm = require('vm');
const ctx = {{ window: {{}}, console }};
vm.runInNewContext(fs.readFileSync({json.dumps(os.path.join(REPO, 'initial_state.js'))}, 'utf-8'), ctx);
console.log(JSON.stringify(ctx.window.INITIAL_APP_STATE));
"""
    ],
    text=True,
    encoding="utf-8",
)
state = json.loads(node_dump)
foods = state["foods"]

# Ensure all 45 standard keys exist on every food
KEYS_45 = [
    "lebensmittel", "pro_100g_kcal", "preis_pro_100g_cent", "eiweiss_g", "ballaststoffe_g",
    "salz_g", "kohlenhydrate_g", "zucker_g", "fett_g", "ges_fett_g",
    "einfach_ungesaettigt_g", "o6", "o3ala", "o3epa_dha", "lysin_mg",
    "methionin_mg", "leucin_mg", "vitamin_a_ug", "vitamin_b1_ug", "vitamin_b2_ug",
    "vitamin_b3_ug", "vitamin_b5_ug", "vitamin_b6_ug", "vitamin_b7_ug", "vitamin_b9_ug",
    "vitamin_b12_ug", "vitamin_c_ug", "vitamin_d_ug", "vitamin_e_ug", "vitamin_k_ug",
    "natrium_mg", "kalium_mg", "calcium_mg", "magnesium_mg", "phosphor_mg",
    "chlorid_mg", "eisen_ug", "zink_ug", "kupfer_ug", "mangan_ug",
    "fluorid_ug", "iodid_ug", "selen_ug", "harnsaeure_aequiv_mg", "wasser_g"
]

# 1. Exact macro/micro repairs (BLS / USDA)
REPAIRS = {
    "Sonnenblumenkerne": {
        "pro_100g_kcal": 584, "eiweiss_g": 20.8, "fett_g": 51.5, "ges_fett_g": 4.5,
        "einfach_ungesaettigt_g": 18.5, "o6": 23.1, "o3ala": 0.07,
        "kohlenhydrate_g": 12.0, "zucker_g": 2.6, "ballaststoffe_g": 8.6,
        "vitamin_e_ug": 35170, "harnsaeure_aequiv_mg": 145, "selen_ug": 53,
        "wasser_g": 4.7
    },
    "[NEU] Kichererbsen getrocknet": {
        "pro_100g_kcal": 364, "eiweiss_g": 19.3, "fett_g": 6.0, "ges_fett_g": 0.6,
        "einfach_ungesaettigt_g": 1.4, "o6": 2.6, "o3ala": 0.1,
        "kohlenhydrate_g": 45.0, "zucker_g": 2.4, "ballaststoffe_g": 17.4,
        "harnsaeure_aequiv_mg": 120, "selen_ug": 8
    },
    "[NEU] Haselnüsse roh": {
        "pro_100g_kcal": 640, "eiweiss_g": 15.0, "fett_g": 61.5, "ges_fett_g": 4.5,
        "einfach_ungesaettigt_g": 45.7, "o6": 6.3, "o3ala": 0.09,
        "kohlenhydrate_g": 6.0, "zucker_g": 4.3, "ballaststoffe_g": 8.2,
        "harnsaeure_aequiv_mg": 35, "selen_ug": 2.4
    },
    "[NEU] Pistazien ungesalzen": {
        "pro_100g_kcal": 562, "eiweiss_g": 20.2, "fett_g": 45.3, "ges_fett_g": 5.9,
        "einfach_ungesaettigt_g": 23.3, "o6": 13.2, "o3ala": 0.25,
        "kohlenhydrate_g": 11.6, "zucker_g": 7.7, "ballaststoffe_g": 10.3,
        "harnsaeure_aequiv_mg": 25, "selen_ug": 7
    },
    # Vegan audit fixes: remove biologically inactive/phantom plant B12 & Vit D; set USDA B2
    "Leinsamen": {"vitamin_d_ug": 0},
    "[NEU] Hanfsamen geschält": {"vitamin_d_ug": 0},
    "[NEU] Kakaopulver schwach entölt": {"vitamin_b12_ug": 0, "vitamin_d_ug": 0},
    "[NEU] Spirulina getrocknet": {"vitamin_b12_ug": 0},
    "[NEU] Tempeh": {"vitamin_b12_ug": 0},
    "Mandel süß roh": {"vitamin_b2_ug": 1138},
    "[NEU] Champignons roh": {"vitamin_b2_ug": 400},
}

# 2. Missing uric acid equivalents (BLS Purintabelle, mg/100g)
URIC_FIXES = {
    "Leinsamen": 105,
    "[NEU] Lachsfilet roh": 170,
    "[NEU] Thunfisch im eigenen Saft Dose": 257,
    "[NEU] Seelachs Köhler roh": 163,
    "[NEU] Regenbogenforelle frisch": 297,
    "[NEU] Kichererbsen Dose": 45,
    "[NEU] Weiße Bohnen gegart": 45,
    "[NEU] Schwarze Bohnen roh": 128,
    "[NEU] Berglinsen getrocknet": 145,
    "[NEU] Grüne Erbsen geschält gegart": 55,
    "[NEU] Edamame gegart": 50,
    "[NEU] Buchweizen roh": 149,
    "[NEU] Vollkornteigwaren roh": 68,
    "[NEU] Wildreis roh": 45,
    "[NEU] Chia Samen": 141,
    "[NEU] Kürbiskerne": 74,
    "[NEU] Hanfsamen geschält": 115,
    "[NEU] Paranüsse": 22,
    "[NEU] Mohnsamen blau": 162,
    "[NEU] Pekannüsse": 18,
    "[NEU] Kakaopulver schwach entölt": 71,
    "[NEU] Spirulina getrocknet": 1070,
    "[NEU] Seidentofu": 28,
    "[NEU] Tempeh": 90,
}

# 3. Missing omega-6 (g/100g)
O6_FIXES = {
    "[NEU] Kürbiskerne": 18.5,
    "[NEU] Hanfsamen geschält": 27.5,
    "[NEU] Sesamsamen": 18.7,
    "[NEU] Edamame gegart": 2.2,
    "[NEU] Tempeh": 3.6,
    "[NEU] Sardinen Konserve in Öl": 3.5,
    "[NEU] Parmesan": 0.6,
    "[NEU] Griechischer Joghurt": 0.35,
    "[NEU] Butterschmalz Ghee": 2.3,
}

# 4. Realistic EU/DGE/USDA Selenium (ug/100g)
SELEN_FIXES = {
    "Hühnerei Vollei": 15,
    "Dorschleber roh": 65,
    "Magerquark": 3,
    "Haferflocken": 9,
    "Sojaflocken": 15,
    "Walnüsse": 5,
    "Rote Linsen roh": 8,
    "Reis": 4,
    "Teigwaren / Spaghetti (allgemein, trocken)": 5,
    "Leinsamen": 25,
    "Hefeflocken": 8,
    "Rewe Naturtofu": 4,
    "Rinderleber (zubereitet)": 36,
    "Erdnussmus": 7,
    "Mandel süß roh": 4,
    "Tomatenmark": 2,
    "Grünkohl TK": 1,
    "Brokkoli tiefgefroren": 2,
    "[NEU] Paranüsse": 1917,
    "[NEU] Lachsfilet roh": 36,
    "[NEU] Thunfisch im eigenen Saft Dose": 75,
    "[NEU] Seelachs Köhler roh": 37,
    "[NEU] Regenbogenforelle frisch": 25,
    "[NEU] Sardinen Konserve in Öl": 45,
    "[NEU] Skyr Natur": 4,
    "[NEU] Speisequark Magerstufe": 3,
    "[NEU] Feta Schafskäse": 15,
    "[NEU] Mozzarella": 16,
    "[NEU] Parmesan": 23,
    "[NEU] Gouda jung 48%": 14,
    "[NEU] Körniger Frischkäse Hüttenkäse": 9,
    "[NEU] Joghurt fettarm 1,5%": 3,
    "[NEU] Griechischer Joghurt": 8,
    "[NEU] Rinderhackfleisch roh": 18,
    "[NEU] Rinderhackfleisch Tatar": 20,
    "[NEU] Schweinefilet mager roh": 28,
    "[NEU] Kichererbsen Dose": 3,
    "[NEU] Weiße Bohnen gegart": 4,
    "[NEU] Schwarze Bohnen roh": 10,
    "[NEU] Berglinsen getrocknet": 8,
    "[NEU] Braune Tellerlinsen getrocknet": 8,
    "[NEU] Kidney-Bohnen getrocknet": 10,
    "[NEU] Sojabohnen getrocknet": 17,
    "[NEU] Quinoa weiß roh": 8,
    "[NEU] Buchweizen roh": 8,
    "[NEU] Goldhirse roh": 3,
    "[NEU] Dinkel ganzes Korn": 11,
    "[NEU] Dinkelvollkornmehl": 10,
    "[NEU] Vollkornteigwaren roh": 8,
    "[NEU] Roggenvollkornbrot": 4,
    "[NEU] Pumpernickel": 4,
    "[NEU] Haferkleie": 12,
    "[NEU] Weizenkleie": 15,
    "[NEU] Couscous Hartweizen": 6,
    "[NEU] Bulgur Hartweizen": 5,
    "[NEU] Chia Samen": 20,
    "[NEU] Kürbiskerne": 10,
    "[NEU] Hanfsamen geschält": 15,
    "[NEU] Sesamsamen": 34,
    "[NEU] Cashewnüsse Mus": 19,
    "[NEU] Erdnüsse geröstet ungesalzen": 7,
    "[NEU] Mohnsamen blau": 14,
    "[NEU] Pekannüsse": 4,
    "[NEU] Kakaopulver schwach entölt": 14,
    "[NEU] Tempeh": 8,
    "[NEU] Edamame gegart": 4,
}

# 5. Eight new standard foods
NEW_FOODS = [
    {
        "lebensmittel": "Vantastic Minced Soy (Sojagranulat)",
        "pro_100g_kcal": 332, "preis_pro_100g_cent": 45.99, "eiweiss_g": 49.0, "ballaststoffe_g": 13.0,
        "salz_g": 0.01, "kohlenhydrate_g": 27.0, "zucker_g": 8.6, "fett_g": 1.2, "ges_fett_g": 0.3,
        "einfach_ungesaettigt_g": 0.27, "o6": 0.56, "o3ala": 0.08, "o3epa_dha": 0,
        "lysin_mg": 3000, "methionin_mg": 610, "leucin_mg": 3680,
        "vitamin_a_ug": 2, "vitamin_b1_ug": 700, "vitamin_b2_ug": 250, "vitamin_b3_ug": 2610,
        "vitamin_b5_ug": 2000, "vitamin_b6_ug": 570, "vitamin_b7_ug": 60, "vitamin_b9_ug": 305,
        "vitamin_b12_ug": 0, "vitamin_c_ug": 0, "vitamin_d_ug": 0, "vitamin_e_ug": 120, "vitamin_k_ug": 0,
        "natrium_mg": 20, "kalium_mg": 2100, "calcium_mg": 241, "magnesium_mg": 290, "phosphor_mg": 674,
        "chlorid_mg": 20, "eisen_ug": 9240, "zink_ug": 3500, "kupfer_ug": 1450, "mangan_ug": 3020,
        "fluorid_ug": 40, "iodid_ug": 2, "selen_ug": 2, "harnsaeure_aequiv_mg": 296, "wasser_g": 7.2
    },
    {
        "lebensmittel": "Weiße Bohnen getrocknet",
        "pro_100g_kcal": 275, "preis_pro_100g_cent": 29, "eiweiss_g": 21.0, "ballaststoffe_g": 23.0,
        "salz_g": 0.01, "kohlenhydrate_g": 45.0, "zucker_g": 2.5, "fett_g": 1.5, "ges_fett_g": 0.25,
        "einfach_ungesaettigt_g": 0.15, "o6": 0.60, "o3ala": 0.35, "o3epa_dha": 0,
        "lysin_mg": 1450, "methionin_mg": 230, "leucin_mg": 1600,
        "vitamin_a_ug": 3, "vitamin_b1_ug": 500, "vitamin_b2_ug": 150, "vitamin_b3_ug": 2100,
        "vitamin_b5_ug": 800, "vitamin_b6_ug": 400, "vitamin_b7_ug": 5, "vitamin_b9_ug": 380,
        "vitamin_b12_ug": 0, "vitamin_c_ug": 2000, "vitamin_d_ug": 0, "vitamin_e_ug": 1000, "vitamin_k_ug": 19,
        "natrium_mg": 12, "kalium_mg": 1336, "calcium_mg": 113, "magnesium_mg": 140, "phosphor_mg": 420,
        "chlorid_mg": 35, "eisen_ug": 6170, "zink_ug": 2635, "kupfer_ug": 650, "mangan_ug": 1400,
        "fluorid_ug": 40, "iodid_ug": 2, "selen_ug": 11, "harnsaeure_aequiv_mg": 128, "wasser_g": 11.5
    },
    {
        "lebensmittel": "Kikkoman Sojasauce",
        "pro_100g_kcal": 77, "preis_pro_100g_cent": 60, "eiweiss_g": 10.0, "ballaststoffe_g": 0.8,
        "salz_g": 16.9, "kohlenhydrate_g": 3.2, "zucker_g": 0.6, "fett_g": 0, "ges_fett_g": 0,
        "einfach_ungesaettigt_g": 0, "o6": 0, "o3ala": 0, "o3epa_dha": 0,
        "lysin_mg": 520, "methionin_mg": 110, "leucin_mg": 680,
        "vitamin_a_ug": 0, "vitamin_b1_ug": 30, "vitamin_b2_ug": 130, "vitamin_b3_ug": 3360,
        "vitamin_b5_ug": 320, "vitamin_b6_ug": 170, "vitamin_b7_ug": 0, "vitamin_b9_ug": 15,
        "vitamin_b12_ug": 0, "vitamin_c_ug": 0, "vitamin_d_ug": 0, "vitamin_e_ug": 0, "vitamin_k_ug": 0,
        "natrium_mg": 6760, "kalium_mg": 435, "calcium_mg": 33, "magnesium_mg": 74, "phosphor_mg": 166,
        "chlorid_mg": 10140, "eisen_ug": 1450, "zink_ug": 870, "kupfer_ug": 120, "mangan_ug": 1020,
        "fluorid_ug": 0, "iodid_ug": 0, "selen_ug": 0.8, "harnsaeure_aequiv_mg": 41, "wasser_g": 71.0
    },
    {
        "lebensmittel": "Kikkoman Sojasauce weniger Salz",
        "pro_100g_kcal": 89, "preis_pro_100g_cent": 75, "eiweiss_g": 9.7, "ballaststoffe_g": 0.8,
        "salz_g": 9.2, "kohlenhydrate_g": 6.6, "zucker_g": 3.8, "fett_g": 0, "ges_fett_g": 0,
        "einfach_ungesaettigt_g": 0, "o6": 0, "o3ala": 0, "o3epa_dha": 0,
        "lysin_mg": 500, "methionin_mg": 105, "leucin_mg": 650,
        "vitamin_a_ug": 0, "vitamin_b1_ug": 30, "vitamin_b2_ug": 130, "vitamin_b3_ug": 3200,
        "vitamin_b5_ug": 300, "vitamin_b6_ug": 160, "vitamin_b7_ug": 0, "vitamin_b9_ug": 15,
        "vitamin_b12_ug": 0, "vitamin_c_ug": 0, "vitamin_d_ug": 0, "vitamin_e_ug": 0, "vitamin_k_ug": 0,
        "natrium_mg": 3680, "kalium_mg": 420, "calcium_mg": 30, "magnesium_mg": 70, "phosphor_mg": 160,
        "chlorid_mg": 5520, "eisen_ug": 1400, "zink_ug": 850, "kupfer_ug": 115, "mangan_ug": 980,
        "fluorid_ug": 0, "iodid_ug": 0, "selen_ug": 0.8, "harnsaeure_aequiv_mg": 41, "wasser_g": 73.0
    },
    {
        "lebensmittel": "Geräuchertes Paprikapulver",
        "pro_100g_kcal": 282, "preis_pro_100g_cent": 200, "eiweiss_g": 14.1, "ballaststoffe_g": 34.9,
        "salz_g": 0.17, "kohlenhydrate_g": 54.0, "zucker_g": 10.3, "fett_g": 12.9, "ges_fett_g": 2.1,
        "einfach_ungesaettigt_g": 1.7, "o6": 7.4, "o3ala": 0.9, "o3epa_dha": 0,
        "lysin_mg": 600, "methionin_mg": 180, "leucin_mg": 900,
        "vitamin_a_ug": 2463, "vitamin_b1_ug": 330, "vitamin_b2_ug": 1230, "vitamin_b3_ug": 10060,
        "vitamin_b5_ug": 2510, "vitamin_b6_ug": 2140, "vitamin_b7_ug": 0, "vitamin_b9_ug": 49,
        "vitamin_b12_ug": 0, "vitamin_c_ug": 900, "vitamin_d_ug": 0, "vitamin_e_ug": 29100, "vitamin_k_ug": 80,
        "natrium_mg": 68, "kalium_mg": 2280, "calcium_mg": 229, "magnesium_mg": 178, "phosphor_mg": 314,
        "chlorid_mg": 100, "eisen_ug": 21140, "zink_ug": 4330, "kupfer_ug": 713, "mangan_ug": 1590,
        "fluorid_ug": 0, "iodid_ug": 0, "selen_ug": 6.3, "harnsaeure_aequiv_mg": 50, "wasser_g": 11.2
    },
    {
        "lebensmittel": "Senfpulver (Senfsaat gemahlen)",
        "pro_100g_kcal": 508, "preis_pro_100g_cent": 120, "eiweiss_g": 26.0, "ballaststoffe_g": 12.2,
        "salz_g": 0.03, "kohlenhydrate_g": 28.1, "zucker_g": 6.8, "fett_g": 36.2, "ges_fett_g": 2.0,
        "einfach_ungesaettigt_g": 22.5, "o6": 5.4, "o3ala": 2.7, "o3epa_dha": 0,
        "lysin_mg": 1500, "methionin_mg": 470, "leucin_mg": 1800,
        "vitamin_a_ug": 2, "vitamin_b1_ug": 810, "vitamin_b2_ug": 260, "vitamin_b3_ug": 4730,
        "vitamin_b5_ug": 810, "vitamin_b6_ug": 400, "vitamin_b7_ug": 0, "vitamin_b9_ug": 162,
        "vitamin_b12_ug": 0, "vitamin_c_ug": 7100, "vitamin_d_ug": 0, "vitamin_e_ug": 5070, "vitamin_k_ug": 5,
        "natrium_mg": 13, "kalium_mg": 738, "calcium_mg": 266, "magnesium_mg": 370, "phosphor_mg": 828,
        "chlorid_mg": 20, "eisen_ug": 9210, "zink_ug": 6080, "kupfer_ug": 645, "mangan_ug": 2450,
        "fluorid_ug": 0, "iodid_ug": 2, "selen_ug": 208, "harnsaeure_aequiv_mg": 130, "wasser_g": 5.3
    },
    {
        "lebensmittel": "Glasnudeln (trocken)",
        "pro_100g_kcal": 351, "preis_pro_100g_cent": 40, "eiweiss_g": 0.2, "ballaststoffe_g": 0.5,
        "salz_g": 0.02, "kohlenhydrate_g": 86.1, "zucker_g": 0.0, "fett_g": 0.1, "ges_fett_g": 0.02,
        "einfach_ungesaettigt_g": 0.01, "o6": 0.03, "o3ala": 0.01, "o3epa_dha": 0,
        "lysin_mg": 0, "methionin_mg": 0, "leucin_mg": 0,
        "vitamin_a_ug": 0, "vitamin_b1_ug": 0, "vitamin_b2_ug": 0, "vitamin_b3_ug": 0,
        "vitamin_b5_ug": 0, "vitamin_b6_ug": 0, "vitamin_b7_ug": 0, "vitamin_b9_ug": 0,
        "vitamin_b12_ug": 0, "vitamin_c_ug": 0, "vitamin_d_ug": 0, "vitamin_e_ug": 0, "vitamin_k_ug": 0,
        "natrium_mg": 10, "kalium_mg": 10, "calcium_mg": 25, "magnesium_mg": 3, "phosphor_mg": 32,
        "chlorid_mg": 15, "eisen_ug": 2170, "zink_ug": 410, "kupfer_ug": 110, "mangan_ug": 80,
        "fluorid_ug": 0, "iodid_ug": 0, "selen_ug": 7.5, "harnsaeure_aequiv_mg": 0, "wasser_g": 13.0
    },
    {
        "lebensmittel": "dmBio Paranuss",
        "pro_100g_kcal": 704, "preis_pro_100g_cent": 180, "eiweiss_g": 17.0, "ballaststoffe_g": 7.5,
        "salz_g": 0.01, "kohlenhydrate_g": 3.0, "zucker_g": 2.3, "fett_g": 68.0, "ges_fett_g": 15.0,
        "einfach_ungesaettigt_g": 24.0, "o6": 21.0, "o3ala": 0.02, "o3epa_dha": 0,
        "lysin_mg": 490, "methionin_mg": 1120, "leucin_mg": 1150,
        "vitamin_a_ug": 0, "vitamin_b1_ug": 617, "vitamin_b2_ug": 35, "vitamin_b3_ug": 295,
        "vitamin_b5_ug": 184, "vitamin_b6_ug": 101, "vitamin_b7_ug": 0, "vitamin_b9_ug": 22,
        "vitamin_b12_ug": 0, "vitamin_c_ug": 700, "vitamin_d_ug": 0, "vitamin_e_ug": 5730, "vitamin_k_ug": 0,
        "natrium_mg": 3, "kalium_mg": 659, "calcium_mg": 160, "magnesium_mg": 376, "phosphor_mg": 725,
        "chlorid_mg": 5, "eisen_ug": 2430, "zink_ug": 4060, "kupfer_ug": 1740, "mangan_ug": 1220,
        "fluorid_ug": 0, "iodid_ug": 0, "selen_ug": 1917, "harnsaeure_aequiv_mg": 22, "wasser_g": 3.5
    },
    {
        "lebensmittel": "Weizengluten (Seitan-Fix)",
        "pro_100g_kcal": 378, "preis_pro_100g_cent": 75, "eiweiss_g": 78, "ballaststoffe_g": 0.6,
        "salz_g": 0.07, "kohlenhydrate_g": 11.0, "zucker_g": 0.3, "fett_g": 1.8, "ges_fett_g": 0.3,
        "einfach_ungesaettigt_g": 0.3, "o6": 0.9, "o3ala": 0.08, "o3epa_dha": 0,
        "lysin_mg": 840, "methionin_mg": 1200, "leucin_mg": 4080,
        "vitamin_a_ug": 0, "vitamin_b1_ug": 0, "vitamin_b2_ug": 0, "vitamin_b3_ug": 0,
        "vitamin_b5_ug": 0, "vitamin_b6_ug": 0, "vitamin_b7_ug": 0, "vitamin_b9_ug": 0,
        "vitamin_b12_ug": 0, "vitamin_c_ug": 0, "vitamin_d_ug": 0, "vitamin_e_ug": 0, "vitamin_k_ug": 0,
        "natrium_mg": 29, "kalium_mg": 100, "calcium_mg": 40, "magnesium_mg": 25, "phosphor_mg": 260,
        "chlorid_mg": 45, "eisen_ug": 5200, "zink_ug": 850, "kupfer_ug": 180, "mangan_ug": 350,
        "fluorid_ug": 0, "iodid_ug": 0, "selen_ug": 39, "harnsaeure_aequiv_mg": 30, "wasser_g": 8.0
    },
    {
        "lebensmittel": "Reisprotein-Isolat (80%)",
        "pro_100g_kcal": 390, "preis_pro_100g_cent": 190, "eiweiss_g": 82, "ballaststoffe_g": 3.5,
        "salz_g": 0.13, "kohlenhydrate_g": 4.0, "zucker_g": 0.2, "fett_g": 3.0, "ges_fett_g": 0.8,
        "einfach_ungesaettigt_g": 1.0, "o6": 1.1, "o3ala": 0.05, "o3epa_dha": 0,
        "lysin_mg": 2600, "methionin_mg": 1950, "leucin_mg": 6200,
        "vitamin_a_ug": 0, "vitamin_b1_ug": 0, "vitamin_b2_ug": 0, "vitamin_b3_ug": 0,
        "vitamin_b5_ug": 0, "vitamin_b6_ug": 0, "vitamin_b7_ug": 0, "vitamin_b9_ug": 0,
        "vitamin_b12_ug": 0, "vitamin_c_ug": 0, "vitamin_d_ug": 0, "vitamin_e_ug": 0, "vitamin_k_ug": 0,
        "natrium_mg": 50, "kalium_mg": 60, "calcium_mg": 12, "magnesium_mg": 25, "phosphor_mg": 150,
        "chlorid_mg": 75, "eisen_ug": 2700, "zink_ug": 600, "kupfer_ug": 120, "mangan_ug": 250,
        "fluorid_ug": 0, "iodid_ug": 0, "selen_ug": 1.2, "harnsaeure_aequiv_mg": 25, "wasser_g": 5.0
    },
    {
        "lebensmittel": "Algenöl Omega-3 (EPA+DHA, vegan)",
        "pro_100g_kcal": 900, "preis_pro_100g_cent": 2270, "eiweiss_g": 0, "ballaststoffe_g": 0,
        "salz_g": 0, "kohlenhydrate_g": 0, "zucker_g": 0, "fett_g": 100, "ges_fett_g": 20,
        "einfach_ungesaettigt_g": 10, "o6": 2.0, "o3ala": 1.0, "o3epa_dha": 66.6,
        "lysin_mg": 0, "methionin_mg": 0, "leucin_mg": 0,
        "vitamin_a_ug": 0, "vitamin_b1_ug": 0, "vitamin_b2_ug": 0, "vitamin_b3_ug": 0,
        "vitamin_b5_ug": 0, "vitamin_b6_ug": 0, "vitamin_b7_ug": 0, "vitamin_b9_ug": 0,
        "vitamin_b12_ug": 0, "vitamin_c_ug": 0, "vitamin_d_ug": 0, "vitamin_e_ug": 15000, "vitamin_k_ug": 0,
        "natrium_mg": 0, "kalium_mg": 0, "calcium_mg": 0, "magnesium_mg": 0, "phosphor_mg": 0,
        "chlorid_mg": 0, "eisen_ug": 0, "zink_ug": 0, "kupfer_ug": 0, "mangan_ug": 0,
        "fluorid_ug": 0, "iodid_ug": 0, "selen_ug": 0, "harnsaeure_aequiv_mg": 0, "wasser_g": 0
    },
    {
        "lebensmittel": "Calciumcitrat Pulver (vegan, 21% Ca)",
        "pro_100g_kcal": 0, "preis_pro_100g_cent": 175, "eiweiss_g": 0, "ballaststoffe_g": 0,
        "salz_g": 0, "kohlenhydrate_g": 0, "zucker_g": 0, "fett_g": 0, "ges_fett_g": 0,
        "einfach_ungesaettigt_g": 0, "o6": 0, "o3ala": 0, "o3epa_dha": 0,
        "lysin_mg": 0, "methionin_mg": 0, "leucin_mg": 0,
        "vitamin_a_ug": 0, "vitamin_b1_ug": 0, "vitamin_b2_ug": 0, "vitamin_b3_ug": 0,
        "vitamin_b5_ug": 0, "vitamin_b6_ug": 0, "vitamin_b7_ug": 0, "vitamin_b9_ug": 0,
        "vitamin_b12_ug": 0, "vitamin_c_ug": 0, "vitamin_d_ug": 0, "vitamin_e_ug": 0, "vitamin_k_ug": 0,
        "natrium_mg": 0, "kalium_mg": 0, "calcium_mg": 21000, "magnesium_mg": 0, "phosphor_mg": 0,
        "chlorid_mg": 0, "eisen_ug": 0, "zink_ug": 0, "kupfer_ug": 0, "mangan_ug": 0,
        "fluorid_ug": 0, "iodid_ug": 0, "selen_ug": 0, "harnsaeure_aequiv_mg": 0, "wasser_g": 0
    },
    {
        "lebensmittel": "Vegan-Basis-Kombi (B12/D3/Jod/B2/B5, 1 Stück)",
        "pro_100g_kcal": 0, "preis_pro_100g_cent": 15.0, "eiweiss_g": 0, "ballaststoffe_g": 0,
        "salz_g": 0, "kohlenhydrate_g": 0, "zucker_g": 0, "fett_g": 0, "ges_fett_g": 0,
        "einfach_ungesaettigt_g": 0, "o6": 0, "o3ala": 0, "o3epa_dha": 0,
        "lysin_mg": 0, "methionin_mg": 0, "leucin_mg": 0,
        "vitamin_a_ug": 0, "vitamin_b1_ug": 0, "vitamin_b2_ug": 1400, "vitamin_b3_ug": 0,
        "vitamin_b5_ug": 3000, "vitamin_b6_ug": 0, "vitamin_b7_ug": 0, "vitamin_b9_ug": 0,
        "vitamin_b12_ug": 10, "vitamin_c_ug": 0, "vitamin_d_ug": 25, "vitamin_e_ug": 0, "vitamin_k_ug": 0,
        "natrium_mg": 0, "kalium_mg": 0, "calcium_mg": 0, "magnesium_mg": 0, "phosphor_mg": 0,
        "chlorid_mg": 0, "eisen_ug": 0, "zink_ug": 0, "kupfer_ug": 0, "mangan_ug": 0,
        "fluorid_ug": 0, "iodid_ug": 100, "selen_ug": 0, "harnsaeure_aequiv_mg": 0, "wasser_g": 0
    }
]

existing_by_name = {f["lebensmittel"]: f for f in foods}
for nf in NEW_FOODS:
    if nf["lebensmittel"] not in existing_by_name:
        nf_copy = dict(nf)
        nf_copy["enabled"] = True
        nf_copy["min_qty"] = 0
        nf_copy["max_qty"] = 100
        foods.append(nf_copy)
        existing_by_name[nf["lebensmittel"]] = nf_copy

# Apply repairs & fixes
used_ids = set()
for f in foods:
    name = f["lebensmittel"]
    if name in REPAIRS:
        f.update(REPAIRS[name])
    if name in URIC_FIXES:
        f["harnsaeure_aequiv_mg"] = URIC_FIXES[name]
    if name in O6_FIXES:
        f["o6"] = O6_FIXES[name]
    if name in SELEN_FIXES:
        f["selen_ug"] = SELEN_FIXES[name]

    base_id = slugify_food_id(name)
    fid = base_id
    n = 2
    while fid in used_ids:
        fid = f"{base_id}_{n}"
        n += 1
    used_ids.add(fid)
    f["id"] = fid

# Rebuild _A (first 13), _B (next 13), _C (next 28 + 8 new = 36), _D (98 [NEU])
# Keep exact partition so existing _A_META / _B_META indices stay intact
row_from_food = lambda f: [f.get(k, 0) for k in KEYS_45]
arr_A = [row_from_food(f) for f in foods[:13]]
arr_B = [row_from_food(f) for f in foods[13:26]]
arr_C_foods = [f for f in foods[26:] if not (f.get("is_new") or f["lebensmittel"].startswith("[NEU]"))]
arr_D_foods = [f for f in foods[26:] if (f.get("is_new") or f["lebensmittel"].startswith("[NEU]"))]

# Preserve order: orig first 13 (_A), next 13 (_B), rest non-[NEU] (_C), then [NEU] (_D)
ordered_foods = foods[:26] + arr_C_foods + arr_D_foods
state["foods"] = ordered_foods
state["dataVersion"] = 3

# Update foods_a.js (keep _A_META), foods_b.js (keep _B_META), foods_c.js, foods_d.js
fa_old = open(os.path.join(REPO, "foods_a.js"), encoding="utf-8").read()
meta_a = re.search(r"const _A_META=.*?;\s*", fa_old, re.S).group(0)
with open(os.path.join(REPO, "foods_a.js"), "w", encoding="utf-8", newline="\n") as fh:
    fh.write(f"const _K={json.dumps(KEYS_45, ensure_ascii=False)};\n")
    fh.write(meta_a.strip() + "\n")
    fh.write(f"const _A={json.dumps(arr_A, ensure_ascii=False)};\n")

fb_old = open(os.path.join(REPO, "foods_b.js"), encoding="utf-8").read()
meta_b = re.search(r"const _B_META=.*?;\s*", fb_old, re.S).group(0)
with open(os.path.join(REPO, "foods_b.js"), "w", encoding="utf-8", newline="\n") as fh:
    fh.write("// Column keys are inherited from foods_a.js\n")
    fh.write(meta_b.strip() + "\n")
    fh.write(f"const _B={json.dumps(arr_B, ensure_ascii=False)};\n")

with open(os.path.join(REPO, "foods_c.js"), "w", encoding="utf-8", newline="\n") as fh:
    fh.write("// Column keys are inherited from foods_a.js\n")
    fh.write(f"const _C={json.dumps([row_from_food(f) for f in arr_C_foods], ensure_ascii=False)};\n")

with open(os.path.join(REPO, "foods_d.js"), "w", encoding="utf-8", newline="\n") as fh:
    fh.write("// foods_d.js - BLS / naehrwertrechner.de + bereinigte Nährwerte (v2)\n")
    fh.write(f"const _D={json.dumps([row_from_food(f) for f in arr_D_foods], ensure_ascii=False)};\n")

with open(os.path.join(REPO, "initial_state.js"), "w", encoding="utf-8", newline="\n") as fh:
    fh.write("window.INITIAL_APP_STATE = " + json.dumps(state, ensure_ascii=False, indent=2) + ";\n")

# Machine-readable JSON files for agents & external tools
with open(os.path.join(REPO, "foods.json"), "w", encoding="utf-8", newline="\n") as fh:
    json.dump({"version": 3, "count": len(ordered_foods), "foods": ordered_foods}, fh, ensure_ascii=False, indent=2)

# Export constraints & ratios cleanly from initial_state
with open(os.path.join(REPO, "constraints.json"), "w", encoding="utf-8", newline="\n") as fh:
    json.dump({"constraints": state["constraints"], "ratios": state["ratios"]}, fh, ensure_ascii=False, indent=2)

print(f"Database rebuilt successfully! Total foods: {len(ordered_foods)} (A:{len(arr_A)}, B:{len(arr_B)}, C:{len(arr_C_foods)}, D:{len(arr_D_foods)})")
print(f"Unique IDs: {len(used_ids)}")
