import json
import re

# 1. Fix data.js
with open('data.js', 'r', encoding='utf-8') as f:
    text = f.read()

# Replace Âµ with µ
text = text.replace('Âµ', 'µ')

# Change energy_min to 1500
text = re.sub(r'energy_min:\{value:1700', 'energy_min:{value:1500', text)

with open('data.js', 'w', encoding='utf-8') as f:
    f.write(text)

# 2. Fix initial_state.js
with open('initial_state.js', 'r', encoding='utf-8') as f:
    content = f.read()

# Fix encoding artifacts
replacements = {
    'Ã¤': 'ä', 'Ã¶': 'ö', 'Ã¼': 'ü', 'ÃŸ': 'ß', 
    'Ã„': 'Ä', 'Ã–': 'Ö', 'Ãœ': 'Ü',
    'Âµ': 'µ'
}
for k, v in replacements.items():
    content = content.replace(k, v)

# Parse JSON to clean
m = re.search(r'window\.INITIAL_APP_STATE\s*=\s*(.*);', content, flags=re.DOTALL)
if m:
    data = json.loads(m.group(1))
    
    # Set energy defaults to 1500
    if 'constraints' in data:
        if 'energie_kcal_min' in data['constraints']:
            data['constraints']['energie_kcal_min']['value'] = 1500
        if 'energie_kcal_max' in data['constraints']:
            data['constraints']['energie_kcal_max']['value'] = 1500

    # Dedupe & Remove Sprotten & Update Beerenmischung price
    seen = set()
    new_foods = []
    for f in data['foods']:
        name = f['lebensmittel']
        # Remove Sprotten
        if 'Sprott' in name:
            continue
        # Update price Beerenmischung
        if name == 'Beerenmischung':
            f['preis_pro_100g_cent'] = 48
            print("Set Beerenmischung to 48")
        
        if name not in seen:
            seen.add(name)
            new_foods.append(f)
            
    data['foods'] = new_foods
    
    new_content = content[:m.start(1)] + json.dumps(data, indent=2) + content[m.end(1):]
    with open('initial_state.js', 'w', encoding='utf-8') as f:
        f.write(new_content)
    print("Cleaned initial_state.js")

# 3. Filter foods_c.js if needed (for completeness)
try:
    with open('foods_c.js', 'r', encoding='utf-8') as f:
        content = f.read()
    if 'Sprotte' in content:
        import sys
        # Rather than decoding json arrays easily, just removing lines with Sprotte
        lines = []
        # Usually it's one big line, let's just use string replace maybe? No it's a JSON array.
        # But this is just for safety.
        print("Sprotte found in foods_c.js")
except Exception as e:
    pass

