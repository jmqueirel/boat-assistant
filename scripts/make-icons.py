"""Genera los iconos PNG de la PWA (velero sobre azul marino). Uso: python3 scripts/make-icons.py"""
from PIL import Image, ImageDraw
import os

NAVY = (11, 60, 93, 255)
SAIL = (242, 233, 201, 255)
HULL = (79, 176, 198, 255)
S = 1024  # se dibuja grande y se reduce para suavizar bordes


def boat_layer() -> Image.Image:
    layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    p = lambda x, y: (S * x, S * y)
    d.polygon([p(0.50, 0.16), p(0.50, 0.62), p(0.76, 0.62)], fill=SAIL)   # mayor
    d.polygon([p(0.46, 0.26), p(0.46, 0.62), p(0.26, 0.62)], fill=SAIL)   # foque
    d.polygon([p(0.20, 0.67), p(0.80, 0.67), p(0.70, 0.79), p(0.30, 0.79)], fill=HULL)  # casco
    for x0, x1, y in ((0.28, 0.72, 0.85), (0.36, 0.64, 0.91)):
        d.rounded_rectangle((S * x0, S * y, S * x1, S * (y + 0.035)), radius=S * 0.018, fill=HULL)  # olas
    return layer


def compose(scale: float, rounded: bool) -> Image.Image:
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if rounded:
        d.rounded_rectangle((0, 0, S, S), radius=int(S * 0.22), fill=NAVY)
    else:
        d.rectangle((0, 0, S, S), fill=NAVY)
    layer = boat_layer()
    if scale != 1.0:  # zona segura para iconos «maskable»
        new = int(S * scale)
        layer = layer.resize((new, new), Image.LANCZOS)
        canvas = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        canvas.paste(layer, ((S - new) // 2, (S - new) // 2), layer)
        layer = canvas
    return Image.alpha_composite(img, layer)


def save(img: Image.Image, size: int, name: str):
    out = os.path.join(os.path.dirname(__file__), "..", "public", name)
    img.resize((size, size), Image.LANCZOS).save(out)


os.makedirs(os.path.join(os.path.dirname(__file__), "..", "public"), exist_ok=True)
std = compose(1.0, True)
save(std, 192, "icon-192.png")
save(std, 512, "icon-512.png")
save(compose(0.72, False), 512, "icon-maskable-512.png")
save(compose(1.0, False), 180, "apple-touch-icon.png")
print("iconos generados")
