"""The letters of the interface: cuts two free typefaces down to what the game writes and embeds them in a style sheet, so that the loading screen has them without another request.
    uvx --from "fonttools[woff]" python src/ui/build/letters.py FOLDER src/ui/typeface.css

FOLDER holds, from github.com/google/fonts (ofl/tektur, ofl/lato):  Tektur[wdth,wght].ttf  Lato-Regular.ttf
Both are made in Poland and stand under the SIL Open Font License 1.1 (public/licences.txt): Tektur by Adam Jagosz, Lato by Łukasz Dziedzic. "Lato" is a reserved name, so a changed copy must be called something else.

They become one family, "Rally": the bold cut (700) is Tektur, for titles, menu, signs and figures, the plain one (500) is Lato, for everything that is read. So a weight in the style sheet chooses the typeface."""
import base64, io, os, sys
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

FAMILY = "Rally"
CHARS = [*range(0x20, 0x7F), *range(0xA0, 0x180), 0x218, 0x219, 0x21A, 0x21B, *map(ord, "–—‘’‚“”„…•−×←→↑↓")]     # Latin with the accents of Europe: names of drivers


def even(font):
    """All figures equally wide without asking for it: a clock must not tremble."""
    table = font["GSUB"].table; swap = {}
    for r in table.FeatureList.FeatureRecord:
        if r.FeatureTag == "tnum":
            for i in r.Feature.LookupListIndex:
                for s in table.LookupList.Lookup[i].SubTable: swap.update(getattr(s, "ExtSubTable", s).mapping)
    for t in font["cmap"].tables:
        for c in range(0x30, 0x3A):
            if t.cmap.get(c) in swap: t.cmap[c] = swap[t.cmap[c]]
    best = font.getBestCmap(); wide = {font["hmtx"][best[c]][0] for c in range(0x30, 0x3A)}
    if len(wide) > 1: raise SystemExit(f"figures of different widths: {wide}")


def cut(font, weight, notice):
    even(font); o = Options(); o.layout_features = ["kern", "mark", "ccmp", "locl"]; o.hinting = False; o.name_IDs = [0, 1, 2, 4, 6, 13, 14]; o.notdef_outline = True
    s = Subsetter(o); s.populate(unicodes=CHARS); s.subset(font); missing = [chr(c) for c in CHARS if c not in font.getBestCmap() and c != 0xAD]
    em = font["head"].unitsPerEm                                                                        # the same line for both cuts, and the one that the layout was made with
    for table, up, down in (("hhea", "ascent", "descent"), ("OS/2", "sTypoAscender", "sTypoDescender")): setattr(font[table], up, round(.95 * em)); setattr(font[table], down, round(-.25 * em))
    font["hhea"].lineGap = font["OS/2"].sTypoLineGap = 0; font["OS/2"].usWinAscent, font["OS/2"].usWinDescent, font["OS/2"].usWeightClass = round(1.1 * em), round(.3 * em), weight
    n = font["name"]
    for i, t in ((0, notice), (1, FAMILY), (2, str(weight)), (4, f"{FAMILY} {weight}"), (6, f"{FAMILY}-{weight}")): n.removeNames(nameID=i); n.setName(t, i, 3, 1, 0x409)
    font.flavor = "woff2"; b = io.BytesIO(); font.save(b); print(f"{weight}: {len(b.getvalue())} bytes, without {''.join(missing) or 'nothing'}")
    return f"@font-face {{ font-family: {FAMILY}; font-weight: {weight}; src: url(data:font/woff2;base64,{base64.b64encode(b.getvalue()).decode()}) format('woff2'); }}"


folder, out = sys.argv[1:3]
tektur = instancer.instantiateVariableFont(TTFont(os.path.join(folder, "Tektur[wdth,wght].ttf")), {"wdth": 90, "wght": 700})
css = ["/* The letters of the interface, made by build/letters.py: do not edit. Tektur (700) and Lato (500), cut down; SIL Open Font License 1.1, see public/licences.txt. */",
       cut(TTFont(os.path.join(folder, "Lato-Regular.ttf")), 500, "Copyright (c) 2010-2014 by tyPoland Lukasz Dziedzic (team@latofonts.com) with Reserved Font Name \"Lato\". Changed for rally-one."),
       cut(tektur, 700, "Copyright 2023 The Tektur Project Authors (https://www.github.com/hyvyys/Tektur). Changed for rally-one.")]
open(out, "w").write("\n".join(css) + "\n")
