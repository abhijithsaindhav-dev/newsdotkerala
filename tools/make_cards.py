#!/usr/bin/env python3
"""news dot kerala: Instagram news cards (1080x1350 JPEG).

Usage:
  python tools/make_cards.py --data data/latest.json --out cards --ids 20261209-01 20261209-02
  python tools/make_cards.py --data data/latest.json --out cards --date 2026-12-09 --limit 15
  python tools/make_cards.py --selftest --out cards      # renders a sample card only

Needs Pillow with Raqm text layout (Linux wheels have it); exits with an error otherwise,
because without it Malayalam conjuncts render broken.
"""
import argparse, io, json, os, sys, time, urllib.parse, urllib.request

from PIL import Image, ImageDraw, ImageFilter, ImageFont, features

HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.path.join(HERE, "fonts")
W, H = 1080, 1350
PHOTO_H = 760
UA = "newsdotkerala-bot/1.0 (https://newsdotkerala.online)"
SITE = "newsdotkerala.online"
RED = (217, 11, 18)
GOLD = (217, 180, 90)
INK = (17, 18, 22)
CATS = {"kerala": "കേരളം", "national": "ദേശീയം", "gulf": "പ്രവാസം", "world": "ലോകം",
        "business": "ബിസിനസ്", "cinema": "സിനിമ", "iffk": "IFFK", "sports": "കായികം"}
GRAD = {"kerala": ((15, 90, 56), (42, 138, 92)), "national": ((154, 66, 16), (224, 123, 57)),
        "gulf": ((138, 90, 20), (217, 166, 70)), "world": ((28, 35, 80), (60, 86, 168)),
        "business": ((11, 42, 74), (31, 106, 166)), "cinema": ((42, 26, 20), (138, 90, 58)),
        "sports": ((122, 10, 14), (217, 11, 18)), "iffk": ((58, 13, 46), (176, 48, 106))}
MONTHS = ["ജനുവരി", "ഫെബ്രുവരി", "മാർച്ച്", "ഏപ്രിൽ", "മേയ്", "ജൂൺ", "ജൂലൈ", "ഓഗസ്റ്റ്",
          "സെപ്റ്റംബർ", "ഒക്ടോബർ", "നവംബർ", "ഡിസംബർ"]

LAYOUT = ImageFont.Layout.RAQM if features.check("raqm") else ImageFont.Layout.BASIC


def font(name, size, wght=None, wdth=None):
    f = ImageFont.truetype(os.path.join(FONTS, name), size, layout_engine=LAYOUT)
    if wght or wdth:
        axes = f.get_variation_axes()
        vals = []
        for a in axes:
            n = a.get("name", b"")
            n = n.decode() if isinstance(n, bytes) else str(n)
            if n.lower().startswith("weight"):
                vals.append(wght or a["default"])
            elif n.lower().startswith("width"):
                vals.append(wdth or a["default"])
            else:
                vals.append(a["default"])
        f.set_variation_by_axes(vals)
    return f


def head(size):  # Anek Malayalam, condensed bold, same as the site's headlines
    return font("AnekMalayalam.ttf", size, wght=700, wdth=87.5)


def body(size):
    return font("Manjari-Regular.ttf", size)


def wrap(draw, text, f, width, max_lines):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if draw.textlength(t, font=f) <= width or not cur:
            cur = t
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    if len(lines) > max_lines:
        lines = lines[:max_lines]
        last = lines[-1]
        while last and draw.textlength(last + "…", font=f) > width:
            last = last.rsplit(" ", 1)[0] if " " in last else last[:-1]
        lines[-1] = last + "…"
    return lines


def thumb_url(img, w=1280):
    if img.get("url"):
        return img["url"]
    f = img.get("f")
    if not f:
        return None
    f = urllib.parse.unquote(f)
    name = f.split("/")[-1]
    q = urllib.parse.quote
    return "https://upload.wikimedia.org/wikipedia/commons/thumb/%s/%dpx-%s" % (
        "/".join(q(p) for p in f.split("/")), w, q(name))


def fetch(url):
    for wait in (0, 20, 60):
        time.sleep(wait)
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=30) as r:
                return Image.open(io.BytesIO(r.read())).convert("RGB")
        except Exception as e:  # 429 or network: retry, then give up
            err = e
    print("  photo failed:", err, file=sys.stderr)
    return None


def cover(im, w, h):
    s = max(w / im.width, h / im.height)
    im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    x, y = (im.width - w) // 2, max(0, int((im.height - h) * 0.35))
    return im.crop((x, y, x + w, y + h))


def gradient(w, h, a, b):
    g = Image.new("RGB", (w, h))
    px = g.load()
    for y in range(h):
        for x in range(0, w, 4):
            t = (x / w * 0.6 + y / h * 0.4)
            c = tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))
            for dx in range(4):
                if x + dx < w:
                    px[x + dx, y] = c
    return g


def art_panel(cat):
    a, b = GRAD.get(cat, GRAD["world"])
    g = gradient(W, PHOTO_H, a, b)
    d = ImageDraw.Draw(g, "RGBA")
    for i, r in enumerate((520, 400, 280, 160)):  # soft concentric rings
        d.ellipse((W - 200 - r, PHOTO_H // 2 - r, W - 200 + r, PHOTO_H // 2 + r),
                  outline=(255, 255, 255, 38 + i * 10), width=3)
    layer = Image.new("RGBA", g.size, (0, 0, 0, 0))
    ImageDraw.Draw(layer).text((70, PHOTO_H - 250), CATS.get(cat, ""), font=head(230), fill=(255, 255, 255, 46), anchor="ls")
    return Image.alpha_composite(g.convert("RGBA"), layer).convert("RGB")


def logo(d, x, y):
    f = font("Outfit.ttf", 40, wght=700)
    d.text((x, y), "news", font=f, fill="white", anchor="ls")
    x += d.textlength("news", font=f) + 8
    tw = d.textlength("dot", font=f)
    d.rounded_rectangle((x - 6, y - 38, x + tw + 6, y + 10), 8, fill=RED)
    d.text((x, y), "dot", font=f, fill="white", anchor="ls")
    x += tw + 14
    d.text((x, y), "kerala", font=f, fill="white", anchor="ls")


def make_card(s, out_dir):
    card = Image.new("RGB", (W, H), INK)
    photo = fetch(thumb_url(s["img"])) if s.get("img") else None
    has_photo = photo is not None
    top = cover(photo, W, PHOTO_H) if has_photo else art_panel(s.get("cat"))
    card.paste(top, (0, 0))
    d = ImageDraw.Draw(card, "RGBA")
    # fade photo into the dark panel
    for i in range(220):
        d.line((0, PHOTO_H - 220 + i, W, PHOTO_H - 220 + i), fill=INK + (round(255 * (i / 220) ** 1.6),))
    # kasavu stripe
    d.rectangle((0, PHOTO_H + 2, W, PHOTO_H + 8), fill=GOLD)
    d.rectangle((0, PHOTO_H + 14, W, PHOTO_H + 16), fill=GOLD + (200,))
    # category pill
    cf = head(40)
    label = CATS.get(s.get("cat"), "")
    tw = d.textlength(label, font=cf)
    d.rounded_rectangle((60, 56, 60 + tw + 48, 124), 10, fill=RED)
    d.text((84, 104), label, font=cf, fill="white", anchor="ls")
    # photo credit
    if has_photo and s["img"].get("by"):
        credit = "ചിത്രം: %s / Wikimedia Commons%s" % (s["img"]["by"][:40], (", " + s["img"]["lic"]) if s["img"].get("lic") else "")
        d.text((W - 40, PHOTO_H - 40), credit, font=body(22), fill=(255, 255, 255, 190), anchor="rs")
    # headline
    hf = head(66)
    y = PHOTO_H + 62
    lines = wrap(d, s["title"], hf, W - 140, 4)
    for ln in lines:
        y += 84
        d.text((70, y), ln, font=hf, fill="white", anchor="ls")
    # dek
    room = 4 - len(lines)
    if s.get("dek") and room > 0:
        df = body(34)
        y += 22
        for ln in wrap(d, s["dek"], df, W - 140, min(2, room)):
            y += 52
            d.text((70, y), ln, font=df, fill=(205, 207, 214), anchor="ls")
    # footer
    d.line((70, H - 120, W - 70, H - 120), fill=(255, 255, 255, 40), width=2)
    logo(d, 70, H - 56)
    try:
        yy, mm, dd = (int(v) for v in s["date"].split("-"))
        when = "%d %s %d" % (dd, MONTHS[mm - 1], yy)
    except Exception:
        when = s.get("date", "")
    meta = " · ".join(v for v in (s.get("place"), when) if v)
    d.text((W - 70, H - 70), meta, font=body(28), fill=(205, 207, 214), anchor="rs")
    d.text((W - 70, H - 36), SITE, font=font("Outfit.ttf", 24, wght=500), fill=(150, 152, 160), anchor="rs")
    path = os.path.join(out_dir, s["id"] + ".jpg")
    card.save(path, "JPEG", quality=86, optimize=True, progressive=True)
    return path, has_photo


SAMPLE = {"id": "selftest", "date": "2026-12-09", "cat": "kerala", "place": "തിരുവനന്തപുരം",
          "title": "സിദ്ധാർഥൻ റാഗിങ് നിരോധന ബിൽ നിയമസഭ പാസാക്കി; ക്യാമ്പസ് രാഷ്ട്രീയം വിലക്കില്ലെന്ന് മന്ത്രി",
          "dek": "ക്ഷ, ന്ത്ര, ത്ത, ങ്ക, ർ, ൽ — കൂട്ടക്ഷരങ്ങളും ചില്ലുകളും ശരിയായി കാണണം"}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", default="data/latest.json")
    ap.add_argument("--out", default="cards")
    ap.add_argument("--ids", nargs="*")
    ap.add_argument("--date")
    ap.add_argument("--limit", type=int, default=15)
    ap.add_argument("--selftest", action="store_true")
    ap.add_argument("--allow-basic", action="store_true", help="layout preview without Raqm (Malayalam will be wrong)")
    a = ap.parse_args()
    if LAYOUT != ImageFont.Layout.RAQM and not a.allow_basic:
        sys.exit("ERROR: Pillow has no Raqm support; Malayalam would render broken. "
                 "Try: pip install --upgrade pillow (Linux wheel), or apt-get install -y libfribidi0 libraqm0.")
    os.makedirs(a.out, exist_ok=True)
    if a.selftest:
        print(make_card(SAMPLE, a.out)[0])
        return
    stories = json.load(open(a.data, encoding="utf-8"))
    if a.ids:
        by = {s["id"]: s for s in stories}
        pick = [by[i] for i in a.ids if i in by]
    else:
        pick = sorted((s for s in stories if not a.date or s.get("date") == a.date), key=lambda s: s["id"])[: a.limit]
    for s in pick:
        path, ph = make_card(s, a.out)
        print(path, "photo" if ph else "art")
        time.sleep(2)


if __name__ == "__main__":
    main()
