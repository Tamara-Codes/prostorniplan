import sys,json,collections,re
sys.path.insert(0,'/tmp/kb'); sys.path.insert(0,'/tmp/kb/manual')
from consolidate import *
from gup_2023 import MANUAL
base=open('/tmp/kb/gup_base.txt').read()
am=open('/mnt/project-files/rijeka-planovi/02-GUP/generalni-urbanisticki-plan-grada-rijeke/SN-GR-14-2023-odluka-o-izmjenama-i-dopunama-odluke-o-donosenju-generalnog-.txt').read()
txt,rep=apply(base,am,"SN GR 14/23",4,4,manual=MANUAL)
print(collections.Counter(r['action'] for r in rep))
for r in rep:
    if r['action'] in ('annotated','UNRESOLVED'): print(r)
open('/tmp/kb/gup_out.txt','w').write(txt)
json.dump(rep,open('/tmp/kb/gup_rep.json','w'),ensure_ascii=False,indent=1)
