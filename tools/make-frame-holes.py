# Cách dùng: python3 tools/make-frame-holes.py <ảnh khung gốc> <ảnh ra .png> <x tâm ô ảnh 0..1> <y tâm ô ảnh 0..1>
# Ví dụ:   python3 tools/make-frame-holes.py goc/frame-fa.png assets/img/frame-fa.png 0.5 0.4
# In ra toạ độ ô đã khoét (x, y, w, h) để điền vào CONFIG.FRAMES[].photo trong game.js. Cần: pip install pillow numpy
# Khoét ô ảnh trong suốt cho ảnh khung Santa Card: loang (flood fill) từ 1 điểm trong ô trống
# qua các điểm màu kem gần giống nhau, rồi làm trong suốt. Ông Noel đè lên ô (có viền tối) được giữ lại.
import sys, json
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
src, out, sx, sy = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4])
im = Image.open(src).convert('RGB').resize((1080, 1920), Image.LANCZOS)
W, H = im.size
seed = (int(W * sx), int(H * sy))
mark = im.copy()
ImageDraw.floodfill(mark, seed, (255, 0, 255), thresh=28)
m = (np.asarray(mark).astype(int) == [255, 0, 255]).all(2)
mask = Image.fromarray((m * 255).astype('uint8'))
mask = mask.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(0.8))  # ăn vào viền 1px cho mượt
alpha = Image.fromarray(255 - np.asarray(mask))
rgba = im.convert('RGBA'); rgba.putalpha(alpha)
rgba.save(out)
ys, xs = np.where(m)
print(json.dumps({'file': out, 'x': int(xs.min()), 'y': int(ys.min()), 'w': int(xs.max() - xs.min() + 1), 'h': int(ys.max() - ys.min() + 1), 'px': int(m.sum())}))
