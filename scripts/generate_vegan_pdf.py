import json
from pathlib import Path
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

REPO = Path(r"C:\Users\boern\.gemini\antigravity\scratch\stigler-optimizer")
DOCS_PDF = Path(r"C:\Users\boern\Documents\Mealprep_Plaene_VEGAN_1500_bis_3000_kcal.pdf")
ARTIFACT_PDF = Path(r"C:\Users\boern\.gemini\antigravity\brain\c0ea9975-8504-49b2-ad5b-8098a7ae2159\Mealprep_Plaene_VEGAN_1500_bis_3000_kcal.pdf")

FONT_REG = "Helvetica"
FONT_BOLD = "Helvetica-Bold"
arial_path = Path(r"C:\Windows\Fonts\arial.ttf")
arialbd_path = Path(r"C:\Windows\Fonts\arialbd.ttf")
if arial_path.exists() and arialbd_path.exists():
    pdfmetrics.registerFont(TTFont("ArialUni", str(arial_path)))
    pdfmetrics.registerFont(TTFont("ArialUni-Bold", str(arialbd_path)))
    FONT_REG = "ArialUni"
    FONT_BOLD = "ArialUni-Bold"


BREAKFAST_IDS = {
    "haferflocken",
    "beerenmischung",
    "neu_kakaopulver_schwach_entoelt",
    "leinoel",
    "neu_flohsamenschalen",
    "walnuesse",
    "dmbio_paranuss",
    "reisprotein_isolat_80",
    "neu_kuerbiskerne",
}


def group_plan_items(items):
    breakfast = []
    main = []
    for it in items:
        if it["grams"] <= 0.01 or it["id"] == "dessauer_leitungswasser":
            continue
        if it["id"] in BREAKFAST_IDS:
            breakfast.append(it)
        else:
            main.append(it)
    return breakfast, main


def format_item_line(it):
    g = it["grams"]
    name = it["name"]
    if "Stück" in name:
        return f"{name}: {g:.1f} Stk"
    g_str = f"{g:.0f} g" if g >= 10 else (f"{g:.2f} g" if g < 2 else f"{g:.1f} g")
    if it["id"] == "dmbio_paranuss":
        return f"{name}: {g_str} (1 Nuss separat essen)"
    if it["id"] == "leinoel":
        return f"{name}: {g_str} (kalt ins abgekühlte Porridge rühren — kein Schroten, 0 % Blausäure/Cadmium)"
    if it["id"] == "neu_kakaopulver_schwach_entoelt":
        return f"{name}: {g_str} (gedeckelt auf 5 g/Tag, bevorzugt Westafrika wegen Cadmium)"
    if it["id"] == "neu_flohsamenschalen":
        return f"{name}: {g_str} (falls > 0 g: in Porridge einrühren)"
    if it["id"] == "hefeflocken":
        return f"{name}: {g_str} (erst am Ende unterrühren)"
    if it["id"] == "senfpulver_senfsaat_gemahlen":
        return f"{name}: {g_str} (erst nach dem Kochen!)"
    if it["id"] == "algenoel_omega_3_epa_dha_vegan":
        return f"{name}: {g_str} (kalt über Mahlzeit träufeln)"
    if it["id"] == "weizengluten_seitan_fix":
        return f"{name}: {g_str} (Airfryer Seitan-Chunks)"
    if it["id"] == "reisprotein_isolat_80":
        return f"{name}: {g_str} (ins Schoko-Porridge)"
    return f"{name}: {g_str}"


def build_pdf(out_path: Path):
    data = json.loads((REPO / "tiers_vegan_1500_3000.json").read_text(encoding="utf-8"))
    tiers = data["tiers"]

    styles = getSampleStyleSheet()
    st_title = ParagraphStyle("T", parent=styles["Title"], fontName=FONT_BOLD, fontSize=16.5, leading=20, spaceAfter=5, textColor=colors.HexColor("#14532d"))
    st_h2 = ParagraphStyle("H2", parent=styles["Heading2"], fontName=FONT_BOLD, fontSize=12, leading=15, spaceBefore=7, spaceAfter=4, textColor=colors.HexColor("#166534"))
    st_body = ParagraphStyle("B", parent=styles["Normal"], fontName=FONT_REG, fontSize=8.6, leading=12.2, textColor=colors.HexColor("#1e293b"))
    st_small = ParagraphStyle("S", parent=styles["Normal"], fontName=FONT_REG, fontSize=7.4, leading=10.2, textColor=colors.HexColor("#334155"))

    doc = SimpleDocTemplate(
        str(out_path),
        pagesize=landscape(A4),
        leftMargin=12 * mm,
        rightMargin=12 * mm,
        topMargin=12 * mm,
        bottomMargin=12 * mm,
    )

    story = []
    story.append(Paragraph("100 % Veganer Ernährungsplan — Kalorien-Stufen 1.500 bis 3.000 kcal (ohne Sojaquark/Sojajoghurt)", st_title))
    story.append(Paragraph(
        "Komplett pflanzliche Alternative auf Basis verifizierter BLS/USDA-Daten (inkl. Bereinigung biologisch inaktiver Pflanzen-B12/Vit-D-Scheinwerte). "
        "Alle 16 Stufen (2/3 Rotation: 4 Tage Plan V-A + 2 Tage Plan V-B) erfüllen 100 % aller harten Constraints: Protein ≥ 115 g (PDCAAS ~1,0 durch Soja+Seitan+Reisprotein), "
        "Harnsäure ≤ 500 mg, Selen ≥ 70 µg, Zink ≥ 12 mg, Calcium ≥ 1.000 mg, Vit D ≥ 15 µg, EPA+DHA ≥ 0,30 g, B12 ≥ 4 µg, Jod ≥ 200 µg, Fett ≤ 35 %, B3-Äquiv ≥ 5 µg/kcal.",
        st_body,
    ))
    story.append(Spacer(1, 3 * mm))

    story.append(Paragraph("1. Neues Frühstück & Zubereitungs-Konstanten (komplett ohne Sojajoghurt / Sojaquark)", st_h2))
    rules_text = (
        "• <b>Neues Einheits-Frühstück „Warmes Schoko-Beeren-Zimt-Porridge“ (oder 5-Tage-Baked-Oats-Kuchen):</b> Haferflocken (44–80 g) + <b>20 g Reisprotein-Isolat 80%</b> "
        "(extrem purinarm mit nur 25 mg Harnsäure/100 g!) + <b>5 g Backkakao</b> (gedeckelt auf max. 5 g/Tag wegen Cadmium, bevorzugt konventioneller/Westafrika-Kakao) + "
        "<b>2 g Ceylon-Zimt</b> + <b>4 g Flüssigstevia</b> + ~250 g Wasser kurz aufkochen (bzw. 20 Min. im Airfryer als Baked Oats). Direkt vor dem Essen <b>5 g kaltgepresstes Leinöl</b> "
        "(0 % Blausäure, 0 % Cadmium, kein Schroten!), <b>100 g TK-Beeren</b> & Kerne einrühren. <i>Tausch-Option herzhaft:</i> 100 g Tofu als Kala-Namak-Rührtofu + 150 g Airfryer-Kartoffelecken. Dazu <b>4 g dmBio Paranuss</b> separat.<br/>"
        "• <b>Plan V-A (4 von 6 Tagen = 2/3) — Airfryer Minced-Soy-Seitan-Chunks + Kartoffeln/Pasta/Karotte-Paprika:</b> <b>70 g Vantastic Minced Soy</b> in heißem Salzwasser einweichen, ausdrücken "
        "und direkt mit <b>25 g Weizengluten (Seitan-Fix)</b>, 20 g Tomatenmark, <b>5 g Kikkoman Sojasauce</b>, <b>2 g geräuchertem Paprikapulver</b> & Olivenöl zu einem Teig verkneten -> ergibt "
        "knusprige, saftige Nuggets aus dem Airfryer (kein trockenes Gebrösel!). Dazu Kartoffel-Wedges, Pasta/Glasnudeln, Karotte (Vit A!), Paprika (Vit C!) & am Tisch <b>4 g Hefeflocken</b>.<br/>"
        "• <b>Plan V-B (2 von 6 Tagen = 1/3) — Brokkoli-Grünkohl-Bohnen-Tofu-Topf mit Seitan-Streifen & Myrosinase:</b> 80–94 g weiße Bohnen (12 h einweichen, 30 min vorkochen!), 50 g Naturtofu (Calciumsulfat), "
        "36–44 g Seitan-Fix als krosse Streifen, 80 g Brokkoli TK, 60 g Grünkohl TK, 50 g Karotte, Kartoffeln & Glasnudeln. Nach dem Kochen <b>1 g Senfpulver</b> + <b>4 g Hefeflocken</b> einrühren.<br/>"
        "• <b>Die 3 notwendigen veganen Mikronährstoff-Bausteine (transparent & günstig):</b> "
        "(1) <b>0,5–1,2 g Algenöl/Tag</b> (z.B. SinoPlaSan ~20,90 €/100 ml -> EPA+DHA 333–800 mg, kalt aufgeträufelt); "
        "(2) <b>0–2 g Calciumcitrat/Tag</b> (21% Ca, je nach Leitungswasserhärte); "
        "(3) <b>1× Vegan-Basis-Kombi/Tag</b> (~15 ct/Tag für 10 µg B12, 25 µg D3, 100 µg Jod, 1,4 mg B2 & 3 mg B5 — z.B. als 1 Multi-Kapsel oder Einzeltropfen/Jodidtablette)."
    )
    story.append(Paragraph(rules_text, st_body))
    story.append(Spacer(1, 3 * mm))

    story.append(Paragraph("2. Master-Übersicht aller 16 veganen Stufen (1.500–3.000 kcal) — 2/3-Rotation Ø/Tag", st_h2))
    master_rows = [[
        "Stufe", "Ø €/Tag", "6-Tage €", "30-Tage €",
        "Vegan A €", "Vegan B €", "Ø Prot.", "Ø KH (Zucker)",
        "Ø Fett (%)", "Ø Ball.", "Ø Harnsäure", "Ø Selen", "Status"
    ]]
    for t in tiers:
        a = t["planA_VeganSoySeitan"]
        b = t["planB_VeganBrokkoliTofu"]
        prot = (a["proteinG"] * 2 + b["proteinG"]) / 3
        carbs = (a["carbsG"] * 2 + b["carbsG"]) / 3
        sugar = (a["sugarG"] * 2 + b["sugarG"]) / 3
        fat = (a["fatG"] * 2 + b["fatG"]) / 3
        fat_pct = (a["fatPct"] * 2 + b["fatPct"]) / 3
        fiber = (a["fiberG"] * 2 + b["fiberG"]) / 3
        uric = (a["uricMg"] * 2 + b["uricMg"]) / 3
        selen = (a["selenUg"] * 2 + b["selenUg"]) / 3
        master_rows.append([
            f"{t['kcal']} kcal",
            f"{t['rotation2of3AvgCostEur']:.2f} €",
            f"{t['rotation6DayCostEur']:.2f} €",
            f"{t['rotationMonthCostEur']:.2f} €",
            f"{a['costEur']:.2f} €",
            f"{b['costEur']:.2f} €",
            f"{prot:.1f} g",
            f"{carbs:.1f} ({sugar:.0f}) g",
            f"{fat:.1f} g ({fat_pct:.0f}%)",
            f"{fiber:.1f} g",
            f"{uric:.0f} mg",
            f"{selen:.0f} µg",
            "OK (100%)" if t["rotationAllHardMet"] else "PRÜFEN",
        ])

    tbl_master = Table(master_rows, repeatRows=1)
    tbl_master.setStyle(TableStyle([
        ("FONTNAME", (0, 0), (-1, 0), FONT_BOLD),
        ("FONTNAME", (0, 1), (-1, -1), FONT_REG),
        ("FONTSIZE", (0, 0), (-1, -1), 7.5),
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#14532d")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.HexColor("#f0fdf4"), colors.white]),
        ("GRID", (0, 0), (-1, -1), 0.35, colors.HexColor("#bbf7d0")),
        ("ALIGN", (1, 0), (-2, -1), "RIGHT"),
        ("ALIGN", (-1, 0), (-1, -1), "CENTER"),
        ("TEXTCOLOR", (-1, 1), (-1, -1), colors.HexColor("#15803d")),
        ("FONTNAME", (-1, 1), (-1, -1), FONT_BOLD),
        ("TOPPADDING", (0, 0), (-1, -1), 3.0),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3.0),
    ]))
    story.append(tbl_master)

    story.append(PageBreak())
    story.append(Paragraph("3. Exakte Gramm-Pläne pro Kalorien-Stufe (100 % Vegan: V-A 4/6 Tage vs. V-B 2/6 Tage)", st_h2))
    story.append(Spacer(1, 2 * mm))

    for chunk_start in range(0, len(tiers), 4):
        chunk = tiers[chunk_start:chunk_start + 4]
        rows = [[
            "Stufe & Kosten",
            "Vegan A (4/6): Schoko-Porridge",
            "Vegan A (4/6): Minced-Soy-Seitan & Extras",
            "Vegan B (2/6): Schoko-Porridge",
            "Vegan B (2/6): Brokkoli-Bohnen-Tofu & Extras",
        ]]
        for t in chunk:
            a = t["planA_VeganSoySeitan"]
            b = t["planB_VeganBrokkoliTofu"]
            a_bf, a_main = group_plan_items(a["items"])
            b_bf, b_main = group_plan_items(b["items"])
            col0 = Paragraph(
                f"<b>{t['kcal']} kcal</b><br/>"
                f"Ø/Tag: <b>{t['rotation2of3AvgCostEur']:.2f} €</b><br/>"
                f"6 Tage: <b>{t['rotation6DayCostEur']:.2f} €</b><br/>"
                f"Monat: {t['rotationMonthCostEur']:.2f} €<br/><br/>"
                f"V-A: {a['costEur']:.2f} € · {a['proteinG']}g P<br/>"
                f"V-B: {b['costEur']:.2f} € · {b['proteinG']}g P",
                st_small,
            )
            col1 = Paragraph("<br/>".join(format_item_line(x) for x in a_bf) + "<br/><i>+ 250 g Wasser, 4 g Stevia, 2 g Zimt</i>", st_small)
            col2 = Paragraph("<br/>".join(format_item_line(x) for x in a_main), st_small)
            col3 = Paragraph("<br/>".join(format_item_line(x) for x in b_bf) + "<br/><i>+ 250 g Wasser, 4 g Stevia, 2 g Zimt</i>", st_small)
            col4 = Paragraph("<br/>".join(format_item_line(x) for x in b_main), st_small)
            rows.append([col0, col1, col2, col3, col4])

        col_widths = [34 * mm, 56 * mm, 65 * mm, 55 * mm, 63 * mm]
        tbl = Table(rows, colWidths=col_widths, repeatRows=1)
        tbl.setStyle(TableStyle([
            ("FONTNAME", (0, 0), (-1, 0), FONT_BOLD),
            ("FONTSIZE", (0, 0), (-1, 0), 7.6),
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#166534")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.HexColor("#f0fdf4"), colors.white]),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#bbf7d0")),
            ("TOPPADDING", (0, 0), (-1, -1), 3.8),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 3.8),
        ]))
        story.append(tbl)
        if chunk_start + 4 < len(tiers):
            story.append(PageBreak())

    doc.build(story)


def main():
    DOCS_PDF.parent.mkdir(parents=True, exist_ok=True)
    ARTIFACT_PDF.parent.mkdir(parents=True, exist_ok=True)
    build_pdf(DOCS_PDF)
    ARTIFACT_PDF.write_bytes(DOCS_PDF.read_bytes())
    print("Generated Vegan PDF:", DOCS_PDF, "bytes=", DOCS_PDF.stat().st_size)
    print("Artifact copy:", ARTIFACT_PDF, "bytes=", ARTIFACT_PDF.stat().st_size)


if __name__ == "__main__":
    main()
