# Синтетические карты для фикстур appearance/1 (16×16, 8 бит, фильтр 0). Запуск: python3 make-maps.py <каталог>.
# Настоящие карты mat.lab запекаются в WebGL; здесь важны известные средние значения, а не вид.
import struct, sys, zlib

def png(w, h, ctype, pix):
    raw = b""
    for y in range(h):
        raw += b"\x00" + bytes(v for x in range(w) for v in pix(x, y))
    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)
    ihdr = struct.pack(">IIBBBBB", w, h, 8, ctype, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")

out = sys.argv[1] if len(sys.argv) > 1 else "."
W = H = 16
maps = {
    "galv-basecolor": (6, lambda x, y: (150 + x * 2, 160 + y, 170 + (x + y) // 2, 255)),
    "galv-roughness": (0, lambda x, y: (60 + 4 * ((x * 7 + y * 3) % 16),)),
    "flat-normal": (2, lambda x, y: (128, 128, 255)),
    "oak-basecolor": (2, lambda x, y: (140 + (y % 4) * 8, 95 + (y % 4) * 5, 55 + (x % 3) * 4)),
    "oak-roughness": (0, lambda x, y: (150 + (x % 5) * 6,)),
    "oak-ao": (0, lambda x, y: (230,)),
    "steel-orm": (2, lambda x, y: (255, 70 + (x % 4) * 10, 250)),
    "steel-basecolor": (2, lambda x, y: (190, 192, 196)),
}
for name, (ctype, pix) in maps.items():
    with open(f"{out}/{name}.png", "wb") as f:
        f.write(png(W, H, ctype, pix))
