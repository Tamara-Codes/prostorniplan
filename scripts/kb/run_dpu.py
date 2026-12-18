import sys, json, collections, re, importlib
sys.path.insert(0, '/tmp/kb'); sys.path.insert(0, '/tmp/kb/manual')
from consolidate import *
D = '/mnt/project-files/rijeka-planovi/04-DPU/'
W = '/mnt/project-files/kb/work/'
CFG = {
 'dpu-centra-gornji-zamet': (W+'dpu-centra-gornji-zamet__0.txt', [(W+'dpu-centra-gornji-zamet__1.txt', 'SN PGŽ 9/01')]),
 'dpu-srdoci': (W+'dpu-srdoci__0.txt', [(D+'dpu-dijela-naselja-srdoci/SN-PGZ-26-08-odluka-14911.txt', 'SN PGŽ 26/08'), (D+'dpu-dijela-naselja-srdoci/SN-GR-10-2024-odluka-o-donosenju-izmjena-i-dopuna-odluke-o-detaljnom-planu.txt', 'SN GR 10/24')]),
 'dpu-r-9': (W+'dpu-r-9__0.txt', [(D+'dpu-dijela-radne-zone-r-9-u-skurinjama-trgovacko-podrucje-skurinjsko-p/SN-PGZ-6-05-odluka-3350.txt', 'SN PGŽ 6/05')]),
 'dpu-kantrida-sport': (D+'dpu-dijela-sportsko-rekreacijskog-podrucja-kantrida/SN-PGZ-12-04-odluka-1815.txt', [(D+'dpu-dijela-sportsko-rekreacijskog-podrucja-kantrida/SN-PGZ-2-05-odluka-3135.txt', 'SN PGŽ 2/05')]),
 'dpu-bencic': (D+'dpu-podrucja-bencic/SN-PGZ-36-06-odluka-6520.txt', [(D+'dpu-podrucja-bencic/SN-GR-4-2025-odluka-o-donosenju-izmjena-i-dopuna-detaljnog-plana-uredenja.txt', 'SN GR 4/25')]),
 'dpu-pecine-poslovni': (W+'dpu-pecine-poslovni__0.txt', [(D+'dpu-podrucja-poslovno-trgovackog-centra-na-pecinama/SN-PGZ-28-06-odluka-6254.txt', 'SN PGŽ 28/06')]),
 'dpu-potok': (W+'dpu-potok__0.txt', [(D+'dpu-podrucja-potok/SN-GR-x-2018-odluka-o-izmjenama-i-dopunama-odluke-o-detaljnom-planu-urede.txt', 'SN GR 2018')]),
 'dpu-zagrad': (W+'dpu-zagrad__0.txt', [(D+'dpu-podrucja-zagrad/SN-PGZ-36-06-odluka-6521.txt', 'SN PGŽ 36/06')]),
 'dpu-trsat-jezgra': (D+'dpu-povijesne-jezgre-trsat/SN-PGZ-19-03-odluka-819.txt', [(D+'dpu-povijesne-jezgre-trsat/SN-PGZ-36-06-odluka-6522.txt', 'SN PGŽ 36/06')]),
 'dpu-sredista-krnjevo': (W+'dpu-sredista-krnjevo__0.txt', [(D+'dpu-sredista-podrucja-krnjevo/SN-PGZ-13-08-odluka-14428.txt', 'SN PGŽ 13/08'), (D+'dpu-sredista-podrucja-krnjevo/SN-GR-x-2023-odluka-o-izmjenama-odluke-o-detaljnom-planu-uredenja-sredist.txt', 'SN GR 2023')]),
 'dpu-martinkovac-stambeno': (D+'dpu-stambenog-podrucja-martinkovac/SN-PGZ-18-09-odluka-16774.txt', [(W+'dpu-martinkovac-stambeno__0.txt', 'SN PGŽ 51/13')]),
}
def load(f):
    t = open(f).read()
    t = re.sub(r"([»„\"]?Članak)[ \t]*\n[ \t]*(\d+[ \t]?\.?[a-z]?\.?)[ \t]*\n", r"\1 \2\n", t)
    return t
def run(pid, verbose=True):
    base_f, amends = CFG[pid]
    txt = load(base_f)
    allrep = []
    try:
        man = importlib.import_module(pid.replace('-', '_')).MANUAL
    except ModuleNotFoundError:
        man = {}
    for f, src in amends:
        txt, rep = apply(txt, load(f), src, 'auto', 0, manual=man.get(src, {}))
        for r in rep: r['src'] = src
        allrep += rep
    if verbose:
        print('##', pid, collections.Counter(r['action'] for r in allrep))
    return txt, allrep
if __name__ == '__main__':
    for pid in (sys.argv[1:] or CFG):
        txt, rep = run(pid)
        open(f'/tmp/kb/out_{pid}.txt', 'w').write(txt)
        json.dump(rep, open(f'/tmp/kb/rep_{pid}.json', 'w'), ensure_ascii=False, indent=1)
