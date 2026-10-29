import json
import re

tofu_c = [
    "Rewe Naturtofu", 144, 57.25, 16, 1, 0.02, 1, 1, 9, 1.256, 1.573,
    4.648, 0.633, 0, 789, 205, 1184, 4, 20, 20, 600, 280, 155, 7, 84,
    0, 0, 0, 600, 50, 7, 375, 159, 50, 109, 10, 2500, 220, 22, 620,
    13, 1, 0, 65, 73
]

# 1. Update foods_c.js
with open('foods_c.js', 'r', encoding='utf-8') as f:
    fc = f.read()

if 'Rewe Naturtofu' not in fc:
    last_bracket = fc.rfind('];')
    if last_bracket != -1:
        new_fc = fc[:last_bracket] + ',\n' + json.dumps(tofu_c, ensure_ascii=False) + '];\n'
        with open('foods_c.js', 'w', encoding='utf-8') as f:
            f.write(new_fc)
        print('Updated foods_c.js')
    else:
        print('Could not find ]; in foods_c.js')
else:
    print('Rewe Naturtofu already in foods_c.js')

# 2. Update initial_state.js
with open('initial_state.js', 'r', encoding='utf-8') as f:
    content = f.read()

m = re.search(r'window\.INITIAL_APP_STATE\s*=\s*(.*);', content, flags=re.DOTALL)
if m:
    data = json.loads(m.group(1))
    has_tofu = any(f['lebensmittel'] == 'Rewe Naturtofu' for f in data['foods'])
    if not has_tofu:
        tofu_obj = {
            'lebensmittel': 'Rewe Naturtofu',
            'pro_100g_kcal': 144,
            'preis_pro_100g_cent': 57.25,
            'eiweiss_g': 16,
            'ballaststoffe_g': 1,
            'salz_g': 0.02,
            'kohlenhydrate_g': 1,
            'zucker_g': 1,
            'fett_g': 9,
            'ges_fett_g': 1.256,
            'einfach_ungesaettigt_g': 1.573,
            'o6': 4.648,
            'o3ala': 0.633,
            'o3epa_dha': 0,
            'lysin_mg': 789,
            'methionin_mg': 205,
            'leucin_mg': 1184,
            'vitamin_a_ug': 4,
            'vitamin_b1_ug': 20,
            'vitamin_b2_ug': 20,
            'vitamin_b3_ug': 600,
            'vitamin_b5_ug': 280,
            'vitamin_b6_ug': 155,
            'vitamin_b7_ug': 7,
            'vitamin_b9_ug': 84,
            'vitamin_b12_ug': 0,
            'vitamin_c_ug': 0,
            'vitamin_d_ug': 0,
            'vitamin_e_ug': 600,
            'vitamin_k_ug': 50,
            'natrium_mg': 7,
            'kalium_mg': 375,
            'calcium_mg': 159,
            'magnesium_mg': 50,
            'phosphor_mg': 109,
            'chlorid_mg': 10,
            'eisen_ug': 2500,
            'zink_ug': 220,
            'kupfer_ug': 22,
            'mangan_ug': 620,
            'fluorid_ug': 13,
            'iodid_ug': 1,
            'selen_ug': 0,
            'harnsaeure_aequiv_mg': 65,
            'enabled': True,
            'min_qty': 0,
            'max_qty': 100,
            'wasser_g': 73
        }
        data['foods'].append(tofu_obj)
        new_content = content[:m.start(1)] + json.dumps(data, indent=2, ensure_ascii=False) + content[m.end(1):]
        with open('initial_state.js', 'w', encoding='utf-8') as f:
            f.write(new_content)
        print('Updated initial_state.js')
    else:
        print('Rewe Naturtofu already in initial_state.js')
