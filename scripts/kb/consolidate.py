"""
Apply an amendment decision ("Odluka o izmjenama i dopunama ...") to a base text.

Strategy (transparent, conservative):
  * whole-article replacement  ("Članak X. mijenja se i glasi: „…“")     -> replaced
  * new articles               ("Iza članka X. dodaje se članak Xa. …")   -> inserted
  * article deletion           ("Članak X. briše se.")                   -> replaced by a note
  * word/number replacement    (riječi „A“ zamjenjuju se riječima „B“,
                                broj „A“ zamjenjuje se brojem „B“)        -> applied when A occurs
                                                                            exactly once in the article
  * word deletion              (briše se riječ/riječi „A“)               -> applied when A occurs once
  * everything else (stavak/podstavak changes, additions)               -> the instruction text is
                                                                            appended to the article as a
                                                                            marked note, so the chunk
                                                                            carries both old and new text
Every touched article gets a trailer  [Izmjena <src>: …]  so the model and the reader can see it.
A JSON report lists each operation and whether it was applied or annotated.
"""
import re, json, sys

ART_RX = re.compile(r"^[ \t]*[»„\"]?Članak[ \t]+(\d+[ \t]?\.?[a-z]?)\.?[ \t]*$", re.M)


def _num(n):
    return re.sub(r"[\s.]", "", n)
Q = "[„\"“”»«]"  # quote chars used in gazettes


def split_articles(text):
    """-> (preamble, [(num, body_including_heading)])"""
    ms = list(ART_RX.finditer(text))
    pre = text[: ms[0].start()] if ms else text
    arts = []
    for i, m in enumerate(ms):
        end = ms[i + 1].start() if i + 1 < len(ms) else len(text)
        arts.append((_num(m.group(1)), text[m.start():end].rstrip() + "\n"))
    return pre, arts


def trailing_headings(b):
    """Section headings that sit after an article's last paragraph (they belong to the next article)."""
    lines = b.rstrip().split("\n")
    keep = []
    while lines and (not lines[-1].strip() or lines[-1].startswith("[STRANICA") or re.match(r"^\s*\d+(?:\.\d+)*\.\s+[A-ZČĆŠŽĐ]", lines[-1])):
        keep.insert(0, lines.pop())
    return "\n".join(k for k in keep if re.match(r"^\s*\d", k)).strip()


def quoted_blocks(s):
    """Top-level „…“ blocks of an instruction, with nested quotes balanced."""
    out, depth, start = [], 0, None
    for i, ch in enumerate(s):
        if ch in "„»":
            if depth == 0:
                start = i + 1
            depth += 1
        elif ch in "“”«" and depth > 0:
            depth -= 1
            if depth == 0:
                out.append(s[start:i].strip())
    return out


def split_tail(b):
    """-> (main, tail) where tail = trailing section headings that introduce the next article."""
    lines = b.rstrip().split("\n"); cut = len(lines)
    for k in range(len(lines) - 1, max(0, len(lines) - 10), -1):
        L = lines[k].strip()
        if re.match(r"^\d+(?:\.\d+)*\.(\s|$)", L):
            cut = k
        elif L and not L.startswith("[STRANICA") and (len(L) > 90 or L.endswith((".", ",", ";", ":"))):
            break
    return "\n".join(lines[:cut]).rstrip(), "\n".join(lines[cut:]).strip()


def norm_ws(s):
    return re.sub(r"\s+", " ", s)


def amendment_ops(text):
    """Split the amendment decision into its own articles -> [(amend_no, body)]."""
    _, arts = split_articles(text)
    merged = []
    for n, b in arts:
        if merged and not (n.isdigit() and int(n) == int(merged[-1][0]) + 1):
            merged[-1] = (merged[-1][0], merged[-1][1] + b)  # quoted inner article
        else:
            merged.append((n, b))
    return [(n, b.split("\n", 1)[1] if "\n" in b else "") for n, b in merged]


def unquote_block(s):
    s = s.strip()
    s = re.sub(r"^" + Q, "", s)
    s = re.sub(Q + r"\.?\s*$", "", s)
    return s.strip()


def apply(base_text, amend_text, src, skip_first=0, skip_last=0, manual=None):
    manual = manual or {}
    pre, arts = split_articles(base_text)
    order = [n for n, _ in arts]
    body = {n: b for n, b in arts}
    notes = {n: [] for n in order}
    report = []
    tails = {}

    ops = amendment_ops(amend_text)
    if skip_first == "auto":
        rx_skip = re.compile(r"(?i)(stupa na snagu|izvornik|^Tekstualni i grafički dijelovi|^Donosi se|^Donose se|izradi(o|la) je|^Predmet|sastoj[ie] se od Elaborata|^Plan iz članka 1|^Granica obuhvata|^Područje obuhvata|^Ovom Odlukom usklađuje|^U Odluci o .{0,200}(mijenja|dopunjuje) se|^Ove Izmjene i dopune Plana donose se radi|^Izmjene i dopune Plana (obuhvaćaju|potrebno)|prestaje važiti|^Popis tijela|^Za izradu|^Izrada Plana financira|^PPUGR-om|^U sklopu izrade|^Izmjene i dopune tekstualnih i grafičkih|^Tekstualni dijelovi Plana)")
        rx_rel = re.compile(r"(Iza članka \d|Članak \d+[a-z]?\. (mijenja|briše)|Članci? .{0,40}(mijenja|briš)|U član(k|)u \d|Naziv|(iznad|ispred|iza) članka \d|[Nn]aslov)")
        kept = []
        for no, op in ops:
            if not rx_skip.search(norm_ws(op).strip()[:160]):
                kept.append((no, op))
            else:
                report.append({"amend_article": no, "instruction": norm_ws(op)[:300], "target": [], "action": "skipped (uvod/završne odredbe)"})
        ops = kept
    else:
        ops = ops[skip_first: len(ops) - skip_last if skip_last else None]

    def insert_after(after, new_items):
        idx = order.index(after) + 1 if after in order else len(order)
        for k, (n, b) in enumerate(new_items):
            order.insert(idx + k, n)
            body[n] = b
            notes[n] = [f"[Novi članak dodan: {src}]"]

    def numkey(n):
        mm = re.match(r"(\d+)([a-z]?)", n)
        return (int(mm.group(1)), mm.group(2)) if mm else (10**6, "")

    def place(n):
        if n in body:
            return
        idx = len(order)
        for i, k in enumerate(order):
            if numkey(k) > numkey(n):
                idx = i; break
        order.insert(idx, n); body[n] = f"Članak {n}.\n[Izvorni tekst ovog članka nije čitljiv u izvoru.]\n"; notes[n] = []

    for no, op in ops:
        op = re.sub(r"(\d+[a-z]?)\.(koji|i|te)\b", r"\1. \2", op)
        op = re.sub(r"(\d+)\.([a-h])(?=[\s.,])", r"\1\2", op)
        op = re.sub(r"(Član(?:ak|ka|ku|ci|aka)\s+\d+) ([a-h])\.", r"\1\2.", op)
        op = re.sub(r"^(\s*Članak \d+[a-z]?)\s+(mijenja|briše)", r"\1. \2", op)
        flat = norm_ws(op)
        rec = {"amend_article": no, "instruction": flat[:300]}
        if no in manual:
            tgt, edits = manual[no]
            done = []
            qs = quoted_blocks(op.replace("\n", " \n "))
            qs = [re.sub(r" ?\n ?", "\n", x) for x in qs]
            for old, new in edits:
                if isinstance(new, str) and re.search(r"Q\d", new):
                    new = re.sub(r"Q(\d)", lambda m: qs[int(m.group(1))], new)
                if isinstance(new, int):
                    new = qs[new]
                elif isinstance(new, tuple):  # (prefix, idx, suffix)
                    new = new[0] + qs[new[1]] + new[2]
                if tgt not in body:
                    body[tgt] = f"Članak {tgt}.\n"; order.append(tgt); notes[tgt] = []
                if old is None:  # append at end of article
                    lines = body[tgt].rstrip().split("\n"); tail = []
                    cut = len(lines)
                    for k in range(len(lines) - 1, max(0, len(lines) - 10), -1):
                        L = lines[k].strip()
                        if re.match(r"^\d+(?:\.\d+)*\.(\s|$)", L):
                            cut = k
                        elif L and not L.startswith("[STRANICA") and (len(L) > 90 or L.endswith((".", ",", ";", ":"))):
                            break
                    tail = lines[cut:]; lines = lines[:cut]
                    body[tgt] = "\n".join(lines) + "\n" + new + "\n" + ("\n".join(tail) + "\n" if tail else ""); done.append("dodano")
                    continue
                W = r"(?:\s+(?:\[STRANICA \d+\]\s+)?)"
                if isinstance(old, tuple):  # (first words, last words) of a span
                    rx = re.compile(W.join(re.escape(w) for w in old[0].split()) + r"[\s\S]*?" + W.join(re.escape(w) for w in old[1].split()))
                else:
                    rx = re.compile(W.join(re.escape(w) for w in old.split()))
                hits = rx.findall(body[tgt] if tgt != "_pre" else pre)
                if len(hits) != 1:
                    raise SystemExit(f"manual edit {no}/{tgt}: {len(hits)} hits for {old[:60]!r}")
                if tgt == "_pre":
                    pre = rx.sub(lambda m: new, pre)
                else:
                    body[tgt] = rx.sub(lambda m: new, body[tgt])
                done.append("ok")
            if tgt != "_pre":
                notes[tgt].append(f"[Izmijenjeno: {src}, čl. {no} — {flat[:400]}{'…' if len(flat) > 400 else ''}]")
            rec.update(target=[tgt], action="applied-manual")
            report.append(rec)
            continue

        # 0) section heading renames / notes
        m = re.match(r"\s*(?:Naziv|U nazivu) (?:poglavlja|odjeljka|glave) ([\dIVX][\d.IVX]*?)\.? ", flat)
        if m:
            X = m.group(1).rstrip(".") + "."
            qs = quoted_blocks(op)
            hit = None
            for n in order:
                lines = body[n].split("\n")
                for i, L in enumerate(lines):
                    if re.match(r"^\s*" + re.escape(X) + r"(\s|$)", L):
                        hit = (n, i, lines); break
                if hit: break
            rec.update(target=[], action="noted (naslov nije promijenjen)")
            if hit and qs:
                n, i, lines = hit
                if re.search(r"mijenja se (?:i|te) glasi", flat):
                    newh = qs[-1] if re.match(r"^\s*[\dIVX]", qs[-1]) else f"{X} {qs[-1]}"
                    j = i + 1 if (not lines[i].strip()[len(X):].strip() and i + 1 < len(lines)) else i
                    lines[i:j + 1] = [newh]
                    body[n] = "\n".join(lines); rec.update(target=[n], action="applied (naslov)")
                elif len(qs) >= 2:
                    for k in (i, i + 1):
                        if k < len(lines) and qs[0] in lines[k]:
                            lines[k] = lines[k].replace(qs[0], qs[1]); break
                    body[n] = "\n".join(lines); rec.update(target=[n], action="applied (naslov)")
            else:
                rec.update(target=[], action="noted (naslov nije nađen)")
            report.append(rec)
            continue
        if re.match(r"\s*(Dosadašnj[ia] odjeljc?[ia]|Glava [IVX]+\. briše)", flat):
            rec.update(target=[], action="noted (prenumeracija)")
            report.append(rec)
            continue

        # 1) new articles / sections inserted after X
        m = re.search(r"\bIza (članka|odjeljka) (\d+[a-z]?(?:\.\d+)*)\.?,? (?:.{0,160}? )?dodaj[eu] se\b", flat[:400], re.I)
        if m and re.search(r"koj[ia] glas|glase:|glasi:", flat):
            kind, after = m.group(1).lower(), m.group(2)
            k = op.find("glas")
            blocks = quoted_blocks(op[k:].replace("\n", " \n "))
            blocks = [re.sub(r" ?\n ?", "\n", x) for x in blocks]
            q = max(blocks, key=len) if blocks else unquote_block(op[k:].split(":", 1)[-1])
            head, new_arts = split_articles(q)
            if not new_arts and kind == "članka" and re.search(r"član(ak|ci)", flat[:200]):
                nums = re.findall(r"(\d+[a-z])\.?", flat[m.end():m.end() + 80])
                nn = nums[0] if nums else after + "a"
                new_arts = [(nn, f"Članak {nn}.\n{q}\n")]; head = ""
            if new_arts:
                if kind == "članka" and after in body:
                    if head.strip():
                        body[after] = body[after].rstrip() + "\n" + head.strip() + "\n"
                    insert_after(after, new_arts)
                else:
                    for n, b_ in new_arts:
                        place(n); body[n] = b_; notes[n] = [f"[Novi članak dodan: {src}]"]
                    if head.strip():
                        prev = order[order.index(new_arts[0][0]) - 1]
                        body[prev] = body[prev].rstrip() + "\n" + head.strip() + "\n"
                rec.update(target=[n for n, _ in new_arts], action="inserted")
            elif kind == "članka" and after in body:
                body[after] = body[after].rstrip() + "\n" + q.strip() + "\n"
                rec.update(target=[after], action="inserted (naslov)")
            else:
                rec.update(target=[after], action="UNRESOLVED")
            report.append(rec)
            continue

        # 2b) several articles replaced at once
        m = re.match(r"\s*(?:Odjeljak [\d.]+ te )?[Čč]lanci .{0,60}? mijenjaju se i glase", flat)
        if m:
            k = op.find("glase")
            blocks = quoted_blocks(op[k:].replace("\n", " \n "))
            blocks = [re.sub(r" ?\n ?", "\n", x) for x in blocks]
            q = max(blocks, key=len) if blocks else ""
            head, arts2 = split_articles(q)
            for n, b_ in arts2:
                place(n); body[n] = b_; notes[n].append(f"[Članak izmijenjen u cijelosti: {src}]")
            if head.strip() and arts2:
                prev = order[order.index(arts2[0][0]) - 1]
                body[prev] = body[prev].rstrip() + "\n" + head.strip() + "\n"
            rec.update(target=[n for n, _ in arts2], action="replaced" if arts2 else "UNRESOLVED")
            report.append(rec)
            continue

        # 2) whole-article replacement
        m = re.match(r"\s*Članak (\d+[a-z]?)\. mijenja se i glasi", flat)
        if m:
            place(m.group(1))
            n = m.group(1)
            old_body = body.get(n, "")
            q = unquote_block(op.split("glasi", 1)[1].lstrip(":").strip())
            q = re.sub(r"^\s*[»„\"]?Članak\s+\d+[ .]?[a-z]?\.?\s*\n", "", q)
            body[n] = f"Članak {n}.\n{q}\n"
            notes[n].append(f"[Članak izmijenjen u cijelosti: {src}]")
            tails[n] = trailing_headings(old_body)
            rec.update(target=[n], action="replaced")
            report.append(rec)
            continue

        # 3) deletion
        m = re.match(r"\s*Članak (\d+[a-z]?)\. briše se", flat)
        if m:
            place(m.group(1))
            n = m.group(1)
            body[n] = f"Članak {n}.\n(Brisan.)\n"
            notes[n].append(f"[Članak brisan: {src}]")
            rec.update(target=[n], action="deleted")
            report.append(rec)
            continue

        m = re.match(r"\s*Članci (\d+[a-z]?)\.((?:,? \d+[a-z]?\.)*) i (\d+[a-z]?)\. briš[eu] se", flat)
        if m:
            nums = [m.group(1)] + re.findall(r"\d+[a-z]?", m.group(2)) + [m.group(3)]
            for n in nums:
                if n in body:
                    body[n] = f"Članak {n}.\n(Brisan.)\n"; notes[n].append(f"[Članak brisan: {src}]")
            rec.update(target=nums, action="deleted")
            report.append(rec)
            continue

        # 4) edits inside an article: "U članku X. ..."
        targets = re.findall(r"[Uu] član(?:k|)u (\d+[a-z]?)\.?(?=[\s,])", flat) or re.findall(r"^\s*Članak (\d+[a-z]?)\.? stav", flat) or (re.findall(r"iz članka (\d+[a-z]?)\.", flat) if re.match(r"\s*Tablic", flat) else [])
        target = targets[0] if targets else None
        if not target:
            # section headings etc.: attach to the next article mentioned, else keep in report only
            m2 = re.search(r"(?:iznad|ispred) članka (\d+[a-z]?)\.", flat)
            target = m2.group(1) if m2 else None
        if target and target not in body:
            place(target)
        if not target:
            rec.update(target=[target], action="UNRESOLVED")
            report.append(rec)
            continue

        applied_any = False
        art = body[target]
        reps = re.findall(r"(?:riječ|riječi|broj|oznaka|oznake|tekst)[:]?\s*" + Q + r"(.+?)" + Q + r",?\s*zamjenjuj[eu] se\s+(?:s\s+)?(?:riječju|riječima|brojem|oznakom|oznakama|tekstom)[:]?\s*" + Q + r"(.+?)" + Q, flat)
        dels = re.findall(r"briš[eu] se\s+(?:zarez i\s+)?(?:riječ|riječi|tekst)[:]?\s*" + Q + r"(.+?)" + Q, flat)
        dels += re.findall(r"(?<!iza )(?:riječ|riječi|tekst)[:]?\s*" + Q + r"(.+?)" + Q + r",?\s*briš[eu] se", flat)
        ins = re.findall(r"iza (?:riječi|riječ|broja|oznake|teksta)[:.]?\s*" + Q + r"(.+?)" + Q + r",?\s*(?:stavlja se zarez i |briše se točka i )?dodaj[eu](?: se)?\s+(?:riječ|riječi|broj|oznaka|oznake|tekst)(?: koj[ae] glas[ei])?[:]?\s*" + Q + r"(.+?)" + Q, flat)
        done = []
        W = r"(?:\s+(?:\[STRANICA \d+\]\s+)?)"
        def wsrx(a):
            return re.compile(r"(?<!\w)" + W.join(re.escape(w) for w in a.split()) + (r"(?!\w)" if a[-1:].isalnum() else ""))
        for a, b in reps:
            rx = wsrx(a)
            if len(rx.findall(art)) == 1:
                art = rx.sub(lambda m: b, art)
                done.append(f"„{a}“→„{b}“")
        for a in dels:
            rx = wsrx(a)
            if len(rx.findall(art)) == 1:
                art = rx.sub("", art).replace("  ", " ")
                done.append(f"obrisano „{a}“")
        for a, b in ins:
            rx = wsrx(a)
            if len(rx.findall(art)) == 1:
                art = rx.sub(lambda m: m.group(0) + " " + b, art)
                done.append(f"iza „{a}“ dodano „{b}“")
        total = len(reps) + len(dels) + len(ins)
        verbs = len(re.findall(r"zamjenjuj[eu] se|dodaj[eu] se|briš[eu] se|mijenja(?:ju)? se|postaj[eu]|stavlja se", flat)) - len(re.findall(r"stavlja se zarez i dodaj|briše se točka i dodaj", flat))
        if done and len(done) == total and verbs == total:
            body[target] = art
            notes[target].append(f"[Izmijenjeno: {src} — {'; '.join(done)}]")
            rec.update(target=[target], action="applied", detail=done)
            applied_any = True
        if not applied_any:
            notes[target].append(f"[IZMJENA {src}, čl. {no} — vrijedi umjesto starijeg teksta gore: {op.strip()}]")
            rec.update(target=[target], action="annotated")
        report.append(rec)

    out = [pre.rstrip() + "\n"] if pre.strip() else []
    for n in order:
        b, tl = split_tail(body[n])
        if notes.get(n):
            b += "\n" + "\n".join(notes[n])
        if tl:
            b += "\n" + tl
        if tails.get(n):
            b += "\n" + tails[n]
        out.append(b + "\n")
    return "\n".join(out), report
