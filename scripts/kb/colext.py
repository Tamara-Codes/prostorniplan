import pymupdf, statistics, re
def ordered_text(path):
    d=pymupdf.open(path); out=[]
    for pno,pg in enumerate(d):
        W=pg.rect.width; H=pg.rect.height
        bl=[b for b in pg.get_text("blocks") if b[4].strip() and b[6]==0]
        body=[b for b in bl if b[1]>0.06*H]  # drop running header
        widths=[b[2]-b[0] for b in body if len(b[4])>60]
        med=statistics.median(widths) if widths else W
        ncol=3 if med<W*0.3 else 2 if med<W*0.48 else 1
        cw=W/ncol
        def col(b):
            c=int(((b[0]+b[2])/2)//cw); return min(max(c,0),ncol-1)
        body.sort(key=lambda b:(col(b),b[1]))
        out.append(f"[STRANICA {pno+1}]")
        out.extend(b[4].rstrip() for b in body)
    t="\n".join(out)
    return fix_chars(t)
def fix_chars(t):
    import unicodedata
    t=t.replace("\u00ad\n","").replace("\u00ad","")
    t=re.sub(r"d[\u0304\u00af]+","đ",t); t=re.sub(r"D[\u0304\u00af]+","Đ",t)
    t=re.sub(r"([A-ZČĆŠŽ])([\u02c7\u00b4]) (?=[A-Za-zčćšžđ])",r"\1\2",t)
    t=t.replace("\u02c7","\u030c").replace("\u00b4","\u0301")
    return unicodedata.normalize("NFC",t)
def slice_by_title(t, title_rx, end_rx=r"Predsjednik|PREDSJEDNIK"):
    m=re.search(title_rx,t,re.I|re.S)
    if not m: return None
    s=t.rfind("ODLUK",0,m.start()); s=t.rfind("\n",0,s)+1 if s!=-1 and m.start()-s<200 else m.start()
    # end: first Predsjednik after the last 'stupa na snagu' following start, before next decision header
    e=re.search(end_rx,t[m.end():]); e=m.end()+e.end()+60 if e else len(t)
    pg_before=t.rfind("[STRANICA",0,s); hdr=t[pg_before:t.find("]",pg_before)+1] if pg_before!=-1 else ""
    return hdr+"\n"+t[s:e]
