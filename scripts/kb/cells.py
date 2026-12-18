import cv2, numpy as np, subprocess, sys, os, tempfile
def lines_pos(mask, axis, min_frac):
    proj = mask.sum(axis=axis) / 255
    L = mask.shape[axis]
    idx = np.where(proj > min_frac * L)[0]
    groups = []
    for i in idx:
        if groups and i - groups[-1][-1] <= 3: groups[-1].append(i)
        else: groups.append([i])
    return [int(np.mean(g)) for g in groups]
def ocr(img, psm=7, wl=None):
    fd, p = tempfile.mkstemp(suffix='.png'); os.close(fd)
    cv2.imwrite(p, img)
    cmd = ['tesseract', p, '-', '-l', 'hrv', '--psm', str(psm)]
    if wl: cmd += ['-c', f'tessedit_char_whitelist={wl}']
    r = subprocess.run(cmd, capture_output=True, text=True, env={**os.environ, 'OMP_THREAD_LIMIT': '1'})
    os.remove(p); return r.stdout.strip().replace('\n', ' ')
def table(png):
    g = cv2.imread(png, cv2.IMREAD_GRAYSCALE)
    bw = cv2.adaptiveThreshold(~g, 255, cv2.ADAPTIVE_THRESH_MEAN_C, cv2.THRESH_BINARY, 15, -2)
    h = cv2.morphologyEx(bw, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (g.shape[1] // 25, 1)))
    v = cv2.morphologyEx(bw, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (1, g.shape[0] // 60)))
    rows = lines_pos(h, 1, 0.3); cols = lines_pos(v, 0, 0.15)
    clean = cv2.bitwise_or(g, cv2.dilate(cv2.bitwise_or(h, v), np.ones((5, 5), np.uint8)))
    out = []
    for r0, r1 in zip(rows, rows[1:]):
        if r1 - r0 < 25: continue
        cells = []
        for c0, c1 in zip(cols, cols[1:]):
            if c1 - c0 < 25: continue
            cell = clean[r0 + 3:r1 - 2, c0 + 3:c1 - 2]
            if (cell < 128).sum() < 20: cells.append(''); continue
            cell = cv2.copyMakeBorder(cell, 15, 15, 15, 15, cv2.BORDER_CONSTANT, value=255)
            psm = 6 if (r1 - r0) > 90 else 7
            cells.append(ocr(cell, psm))
        out.append(cells)
    return out, rows, cols
if __name__ == '__main__':
    t, rows, cols = table(sys.argv[1])
    print(len(rows), len(cols))
    for r in t: print(' | '.join(r))
