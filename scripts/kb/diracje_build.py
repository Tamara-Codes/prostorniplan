import json, re
rows = []
for f in ['diracje_01', 'diracje_02', 'diracje_03']:
    for r in json.load(open(f + '.cells.json'))['rows']:
        if len(r) == 9 and any(c.strip() for c in r) and re.search(r'\d', r[1]):
            rows.append(r)
def num(s):
    s = re.sub(r'[^0-9.,]', '', s.replace('O', '0').replace('o', '0'))
    s = s.strip('.,')
    return s
def fval(s):
    s = num(s)
    if not s: return None
    return float(s.replace('.', '').replace(',', '.')) if ',' in s else float(s.replace('.', ''))
def lab(s, prev):
    s = s.replace('$', 'S').replace('Ss', 'S').replace('Ml', 'M1').replace('l-', '1-')
    m = re.search(r'(S|M1|M2|K1|K2|GU|ZPR|KP|PP|IS|Z)\s*-?\s*(\d+)', s)
    if m: return f'{m.group(1)}-{m.group(2)}'
    if prev and prev.startswith('S-'): return f'S-{int(prev[2:]) + 1}?'
    return s.strip() + '?'
def et(s):
    s = s.replace('H', '1').replace('4', '+').replace('a', '+').replace('r', '').replace(' ', '')
    s = re.sub(r'[^SPk0-9+o]', '', s).replace('o', '0')
    return s
out = []; prev = None; flags = 0
for r in rows:
    L = lab(r[0], prev); prev = L.rstrip('?')
    pov, izg, kig, kis, bo, eo, bp, ep = r[1:]
    P, I, KG, KS, B = fval(pov), fval(izg), fval(kig), fval(kis), fval(bo)
    note = []
    if P and I is not None and KG is not None and KG > 0 and abs(I / P - KG) > 0.015:
        cand = I / KG; cand2 = B / KS if (B and KS) else None
        if cand2 and abs(cand - cand2) / cand < 0.05:
            note.append(f'površina iz OCR-a {pov.strip()}, ispravljeno prema kig/kis'); P = round((cand + cand2) / 2)
            pov = f'{P:,}'.replace(',', '.')
        else:
            note.append('provjeriti'); 
    eo2 = et(eo)
    if eo2.endswith('+') or not re.fullmatch(r'(Po\+|S\+)?P(\+\d|\+Pk)*(\+\d)?(\+Pk)?|0|P', eo2.replace('S+P', 'P').replace('Po+', '')):
        note.append('etaže nečitko')
    bp2 = num(bp) or '0'
    ep2 = 'P' if bp2 not in ('0', '') else '0'
    if note: flags += 1
    out.append([L, num(pov), num(izg), num(kig), num(kis), num(bo), eo2, bp2, ep2, '; '.join(note)])
hdr = ['Oznaka građevne čestice', 'Površina građevne čestice (m2)', 'Površina izgrađenosti građ. čestice (m2)', 'Koeficijent izgrađenosti (kig)', 'Koeficijent iskorištenosti (kis)', 'Ukupna bruto površina osnovne građevine (m2)', 'Broj etaža (E) osnovne građevine', 'Ukupna bruto površina pomoćne građevine (m2)', 'Broj etaža (E) pomoćne građevine', 'Napomena (OCR)']
md = ['| ' + ' | '.join(hdr) + ' |', '|' + '---|' * len(hdr)] + ['| ' + ' | '.join(r) + ' |' for r in out]
open('/tmp/ocr/diracje_table.md', 'w').write('\n'.join(md) + '\n')
print(len(out), 'rows', flags, 'flagged')
for r in out:
    if r[-1]: print(r)
