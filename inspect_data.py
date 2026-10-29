import json
import re
from collections import Counter

with open('initial_state.js', 'r', encoding='utf-8') as f:
    content = f.read()

m = re.search(r'window\.INITIAL_APP_STATE\s*=\s*(.*);', content, flags=re.DOTALL)
if not m:
    print("Could not parse json")
    exit(1)

data = json.loads(m.group(1))

# 1. Duplicates
foods = data['foods']
names = [f['lebensmittel'] for f in foods]
c = Counter(names)
dups = {k: v for k, v in c.items() if v > 1}
print("Duplicates:", dups)

# 2. Sprotten
sprotten = [f['lebensmittel'] for f in foods if 'Sprott' in f['lebensmittel']]
print("Sprotten in DB:", sprotten)

# 3. Kcal defaults
c = data.get('constraints', {})
print("energie_kcal_min:", c.get('energie_kcal_min', {}).get('value'))
print("energie_kcal_max:", c.get('energie_kcal_max', {}).get('value'))

# 4. Umlauts
weird = []
for n in names:
    if 'Ã' in n:
        weird.append(n)
print("Umlaut format issues:", len(weird), weird[:5])

# 5. Beerenmischung price
bm = [f for f in foods if f['lebensmittel'] == 'Beerenmischung']
if bm:
    print("Beerenmischung price:", bm[0]['preis_pro_100g_cent'])
