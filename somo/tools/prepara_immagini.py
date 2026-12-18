"""Estrae dal PDF del webinar le immagini scelte per capitolo e le salva ottimizzate in public/img.

Uso: python3 tools/prepara_immagini.py Webinar_SOMO_IT_comprimido.pdf [cartella_estrazione_esistente]
Richiede pdfimages (poppler) e Pillow. ID = pagina-numero di `pdfimages -list`.
"""
import pathlib, subprocess, sys, tempfile
from PIL import Image

# id: (nome file, lato lungo massimo)
SCELTA = {
    "006-081": ("sargasso-punta-cana-2025", 900), "006-082": ("sargasso-punta-cana-2026", 900), "006-085": ("sargasso-cancun", 900),
    "048-305": ("merida", 1200), "048-306": ("costa-yucatan", 1200),
    "010-097": ("fenicotteri", 1400), "041-276": ("laguna-pontile", 1400), "011-100": ("cartello-dzilam", 1200),
    "012-101": ("camera-ospiti", 1400), "003-020": ("spiaggia-calma", 1400),
    "015-123": ("terreno-prima-linea", 1000), "015-120": ("terreno-seconda-linea", 1000), "015-122": ("terreno-strada", 1000), "015-121": ("terreno-entroterra", 1000),
    "016-125": ("doc-1-visura", 700), "016-126": ("doc-2-titolo", 700), "016-127": ("doc-3-contratto", 700), "016-128": ("doc-4-uso-suolo", 700), "016-129": ("doc-5-mappa-catastale", 700),
    "017-153": ("compromesso", 1000), "018-160": ("proprieta-sociale", 1200),
    "019-162": ("permesso-1", 700), "019-165": ("permesso-2", 700), "019-168": ("permesso-3", 700), "019-171": ("permesso-4", 700), "019-172": ("permesso-5", 700), "019-173": ("permesso-6", 700),
    "021-197": ("cenote", 1920),
    "022-201": ("laguna-barche", 1400), "023-204": ("indigo-render-1", 1100), "023-205": ("indigo-render-2", 1100), "023-206": ("indigo-render-3", 1100), "023-207": ("indigo-render-4", 1100),
    "024-209": ("indigo-cantiere-1", 1100), "024-210": ("indigo-cantiere-2", 1100), "024-211": ("indigo-cantiere-3", 1100), "024-208": ("jose-maria", 1100),
    "025-212": ("ruiloba-masterplan", 1100), "026-217": ("articolo-abc", 1000), "026-216": ("articolo-ecd", 1000),
    "027-218": ("somo-aereo", 1665), "028-219": ("luogo-autentico", 1400), "029-220": ("esperienziale", 1400),
    "032-232": ("ingresso", 1400), "033-235": ("bungalow-1", 1400), "033-236": ("bungalow-2", 1400), "033-237": ("bungalow-3", 1400), "033-238": ("doccia", 1000),
    "034-241": ("materiali", 1400), "035-250": ("club-ristoranti", 1400), "035-247": ("club-eventi", 1100),
    "036-256": ("beach-club-alto", 1400), "036-258": ("beach-club-terrazza", 1400), "036-255": ("beach-club-piscina", 1400), "036-257": ("beach-club-edificio", 1400),
    "037-261": ("spiaggia-1", 1338), "037-259": ("spiaggia-2", 1440), "037-260": ("spiaggia-3", 1120),
    "038-263": ("lavori-1", 1024), "038-264": ("lavori-2", 1120), "038-265": ("lavori-3", 1120), "038-266": ("lavori-4", 1024),
    "039-267": ("rilievi-1", 1000), "039-268": ("rilievi-2", 1000), "039-269": ("rilievi-3", 1000),
    "053-324": ("interno-bungalow", 1920), "042-277": ("sala-pranzo", 1400), "047-304": ("camera-legno", 1400),
    "048-309": ("biopiscina", 1400), "048-308": ("chichen-itza", 1000), "048-307": ("fenicotteri-rosa", 1000),
    "050-319": ("terrazza-bungalow", 1400), "051-320": ("pontile", 1046),
}

def main(pdf, raw=None):
    out = pathlib.Path(__file__).resolve().parent.parent / "public" / "img"
    out.mkdir(parents=True, exist_ok=True)
    if raw is None:
        raw = tempfile.mkdtemp()
        subprocess.run(["pdfimages", "-all", "-p", pdf, f"{raw}/img"], check=True, stderr=subprocess.DEVNULL)
    raw = pathlib.Path(raw)
    total = 0
    for key, (name, side) in SCELTA.items():
        page, num = key.split("-")
        src = next(raw.glob(f"img-{page}-{num}.*"))
        im = Image.open(src).convert("RGB")
        # bande nere (foto verticali incollate in un riquadro 16:9)
        gray = im.convert("L")
        bbox = gray.point(lambda v: 255 if v > 12 else 0).getbbox()
        if bbox and (bbox[3] - bbox[1]) < im.height * 0.97:
            im = im.crop(bbox)
        im.thumbnail((side, side), Image.LANCZOS)
        dst = out / f"{name}.jpg"
        im.save(dst, quality=84, optimize=True, progressive=True)
        total += dst.stat().st_size
    print(f"{len(SCELTA)} immagini, {total / 1e6:.1f} MB in {out}")

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
