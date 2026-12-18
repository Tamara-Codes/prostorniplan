import json, sys, re
sys.path.insert(0, '/tmp/kb')
import run_dpu
K = '/mnt/project-files/kb/'
man = {r['plan_id']: r for r in json.load(open(K + 'manifest.json'))}
lab = {'applied': 'zamjena/dopuna riječi (skripta)', 'applied-manual': 'ručno ugrađeno', 'inserted': 'novi članak', 'replaced': 'zamijenjen u cijelosti',
       'deleted': 'brisan', 'annotated': 'BILJEŠKA uz članak (tekst izmjene priložen, nije ugrađen)', 'applied (naslov)': 'naslov odjeljka promijenjen',
       'inserted (naslov)': 'novi naslov odjeljka'}
def report_md(pid, rep, title):
    L = [f"# {title}: popis izmjena\n", "| Izvor | Čl. izmjene | Članak plana | Radnja | Uputa (skraćeno) |", "|---|---|---|---|---|"]
    for r in rep:
        if r['action'].startswith('skipped'):
            continue
        L.append(f"| {r.get('src','SN GR 14/23')} | {r['amend_article']} | {', '.join(str(x) for x in r['target'] if x) or '–'} | {lab.get(r['action'], r['action'])} | {r['instruction'][:130].replace('|','/')}… |")
    open(K + f'work/{pid}__izmjene.md', 'w').write("\n".join(L) + "\n")
REL = lambda p: p.replace('/mnt/project-files/rijeka-planovi/', '').replace('/mnt/project-files/kb/work/', 'kb/work/')
for pid in run_dpu.CFG:
    txt, rep = run_dpu.run(pid, verbose=False)
    base_f, amends = run_dpu.CFG[pid]
    srcs = [REL(base_f)] + [REL(f) for f, _ in amends]
    ann = sum(1 for r in rep if r['action'] == 'annotated')
    hdr = (f"# {man[pid]['naziv']}\n# plan_id: {pid} | vrsta: {man[pid]['vrsta']}\n"
           f"# Konsolidirani tekst: osnovna odluka + izmjene ({', '.join(s for _, s in amends)}). Cjelovite zamjene, novi i brisani članci te jednostavne zamjene riječi ugrađeni su u tekst.\n"
           f"# {ann} djelomičnih izmjena (stavci, podstavci) priloženo je uz članak kao [IZMJENA …] i vrijedi umjesto starijeg teksta tog članka.\n\n"
           f"<<< IZVOR: {' + '.join(srcs)} >>>\n")
    open(K + f'text/{pid}.txt', 'w').write(hdr + txt)
    report_md(pid, rep, man[pid]['naziv'])
    man[pid]['status'] = 'ready'
    man[pid]['note'] = (man[pid]['note'] + f" | Konsolidirano: {len([r for r in rep if not r['action'].startswith('skipped')])} izmjena, od toga {ann} kao bilješka uz članak (work/{pid}__izmjene.md).")
    print(pid, ann)
json.dump(list(man.values()), open(K + 'manifest.json', 'w'), ensure_ascii=False, indent=1)
import csv
m = list(man.values())
with open(K + 'manifest.csv', 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=list(m[0].keys())); w.writeheader()
    for r in m: w.writerow({k: (' | '.join(v) if isinstance(v, list) else v) for k, v in r.items()})
# PPUG / GUP reports
for pid, rp in [('rijeka-ppug', 'ppug'), ('rijeka-gup', 'gup')]:
    report_md(pid, json.load(open(f'/tmp/kb/{rp}_rep.json')), man[pid]['naziv'])
