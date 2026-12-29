"""Disegna l'icona: calcolatrice 3D in pixel art, vista di tre quarti. Uso: python3 scripts/icon.py"""
from PIL import Image

N = 64
BG = (22, 22, 26)
FACE, FACE_HI, FACE_LO = (214, 214, 220), (246, 246, 250), (176, 176, 184)
SIDE, SIDE_LO, TOP = (104, 104, 114), (78, 78, 88), (238, 238, 244)
INK = (12, 12, 15)
W, H, D = 29, 37, 9          # larghezza, altezza, profondità
X0, Y0 = 12, 8               # angolo in alto a sinistra del fronte

img = Image.new('RGB', (N, N), BG)
px = img.load()

def dot(x, y, c):
    if 0 <= x < N and 0 <= y < N: px[x, y] = c

def front(u, v):             # il fronte scende di 1 pixel ogni 2 verso destra
    return X0 + u, Y0 + 2 + v + u // 2 - 2

def back(d):                 # la profondità va a destra e in alto, 2 a 1
    return d, -(d // 2)

# Ombra a terra
for d in range(D + 5):
    for u in range(W):
        x, y = front(u, H + 1); dx, dy = back(d)
        dot(x + dx, y + dy + 1, (10, 10, 13))

# Lato superiore, lato destro, fronte
for d in range(D, 0, -1):
    dx, dy = back(d)
    for u in range(W):
        x, y = front(u, 0); dot(x + dx, y + dy, TOP); dot(x + dx, y + dy - 1, TOP)
for d in range(1, D + 1):
    dx, dy = back(d)
    for v in range(H):
        x, y = front(W - 1, v); dot(x + dx, y + dy, SIDE_LO if v > H - 4 or d == D else SIDE)
for u in range(W):
    for v in range(H):
        c = FACE_HI if v == 0 or u == 0 else FACE_LO if v >= H - 2 or u == W - 1 else FACE
        dot(*front(u, v), c)

def rect(u, v, w, h, c):
    for i in range(w):
        for j in range(h): dot(*front(u + i, v + j), c)

# Schermo incassato con cifre
rect(3, 3, 23, 9, (92, 92, 102)); rect(4, 4, 22, 8, INK)
DIG = {'4': ('101', '101', '111', '001', '001'), '2': ('111', '001', '111', '100', '111')}
for k, n in enumerate('42'):
    for j, r in enumerate(DIG[n]):
        for i, b in enumerate(r):
            if b == '1':          # ogni cifra resta dritta, scende solo tra una e l'altra
                x, y = front(16 + k * 4, 6 + j); dot(x + i, y, (255, 255, 255))

# Tasti in rilievo: ombra, corpo, luce sopra
for r in range(4):
    for c in range(4):
        u, v = 4 + c * 6, 15 + r * 5
        if r == 3 and c == 3: continue
        tall = r == 2 and c == 3          # "=" alto due righe
        hh = 9 if tall else 4
        body, hi = ((250, 250, 252), (255, 255, 255)) if tall else ((52, 52, 60), (98, 98, 108)) if c < 3 else ((122, 122, 134), (160, 160, 172))
        rect(u + 1, v + 1, 4, hh, (140, 140, 150))
        rect(u, v, 4, hh - 1, body); rect(u, v, 4, 1, hi)

for size, name in ((512, 'icon-512'), (192, 'icon-192')):
    img.resize((size, size), Image.NEAREST).save(f'public/{name}.png', optimize=True)
img.resize((960, 960), Image.NEAREST).resize((180, 180), Image.LANCZOS).save('public/icon-180.png', optimize=True)
