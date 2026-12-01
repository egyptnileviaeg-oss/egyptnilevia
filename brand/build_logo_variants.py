import sys, numpy as np
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
a = np.asarray(Image.open(src).convert('RGB')).astype(float)/255.0
bg = np.array([253,253,251])/255.0
# GIMP-style colour-to-alpha against the background colour
ratio = np.where(a < bg, (bg - a)/bg, 0.0)
alpha = ratio.max(-1)
alpha = np.clip((alpha - 0.035)/(1-0.035), 0, 1)   # drop JPEG noise near background
safe = np.where(alpha > 0, alpha, 1)[..., None]
col = np.clip((a - bg)/safe + bg, 0, 1)
col = np.where(alpha[...,None] > 0, col, 0)
NAVY = np.array([1,31,66])/255.0
IVORY = np.array([250,247,242])/255.0
is_navy = (col[...,2] > col[...,0] + 0.08)
is_gold = (col[...,0] > col[...,2] + 0.15)
# gold strokes are lighter than navy, so colour-to-alpha leaves them ~79% opaque; make them solid
solid = np.clip(np.where(is_gold, alpha/0.79, alpha), 0, 1)
GOLD = a  # gold as it appears on the original off-white artwork
def save(c, al, name, box=None):
    img = Image.fromarray(np.dstack([np.round(c*255), np.round(al*255)]).astype(np.uint8), 'RGBA')
    if box: img = img.crop(box)
    img = img.crop(img.getbbox())
    img.save(f'{out}/{name}.png', optimize=True)
    return img
full = save(col, alpha, 'logo-full-color')
rev = np.where(is_navy[...,None], IVORY, np.where(is_gold[...,None], GOLD, col))
save(rev, solid, 'logo-reversed')
mono = np.broadcast_to(NAVY, col.shape)
save(mono, solid, 'logo-mono-navy')
save(np.broadcast_to(IVORY, col.shape), solid, 'logo-mono-ivory')
W = a.shape[1]
save(col, alpha, 'mark-color', (0, 0, W, 568))
save(rev, solid, 'mark-reversed', (0, 0, W, 568))
save(col, alpha, 'wordmark-color', (0, 590, W, 880))
save(rev, solid, 'wordmark-reversed', (0, 590, W, 880))
print('ok')
