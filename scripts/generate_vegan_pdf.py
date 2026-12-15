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
    "erdnussmus",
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
        return f"{name}: {g_str} (kalt ins Porridge — kein Schroten, 0 % Blausäure)"
    if it["id"] == "neu_kakaopulver_schwach_entoelt":
        return f"{name}: {g_str} (max. 5 g/Tag, bevorzugt Westafrika)"
    if it["id"] == "neu_flohsamenschalen":
        return f"{name}: {g_str} (in Porridge einrühren)"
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


def format_plan_cell(plan, st_small):
    bf, main = group_plan_items(plan["items"])
    bf_lines = "<br/>".join(format_item_line(x) for x in bf)
    main_lines = "<br/>".join(format_item_line(x) for x in main)
    txt = (
        f"<b>{plan['costEur']:.2f} € · {plan['kcal']:.0f} kcal · {plan['proteinG']}g P · {plan['uricMg']:.0f}mg HS</b><br/>"
        f"<b>Frühstück (Schoko-Porridge):</b><br/>{bf_lines}<br/>"
        f"<i>+ 250 g Wasser, 4 g Stevia, 2 g Zimt</i><br/>"
        f"<b>Hauptgericht & Extras:</b><br/>{main_lines}"
    )
    return Paragraph(txt, st_small)


def build_pdf(out_path: Path):
    data = json.loads((REPO / "tiers_vegan_1500_3000.json").read_text(encoding="utf-8"))
    tiers = data["tiers"]

    styles = getSampleStyleSheet()
    st_title = ParagraphStyle("T", parent=styles["Title"], fontName=FONT_BOLD, fontSize=16, leading=19.5, spaceAfter=5, textColor=colors.HexColor("#14532d"))
    st_h2 = ParagraphStyle("H2", parent=styles["Heading2"], fontName=FONT_BOLD, fontSize=11.8, leading=15, spaceBefore=6, spaceAfter=4, textColor=colors.HexColor("#166534"))
    st_body = ParagraphStyle("B", parent=styles["Normal"], fontName=FONT_REG, fontSize=8.4, leading=12.0, textColor=colors.HexColor("#1e293b"))
    st_small = ParagraphStyle("S", parent=styles["Normal"], fontName=FONT_REG, fontSize=7.0, leading=9.5, textColor=colors.HexColor("#334155"))

    doc = SimpleDocTemplate(
        str(out_path),
        pagesize=landscape(A4),
        leftMargin=12 * mm,
        rightMargin=12 * mm,
        topMargin=12 * mm,
        bottomMargin=12 * mm,
    )

    story = []
    story.append(Paragraph("100 % Vegan — 3-Plan-Rotation (2× Soy-Seitan + 1× ohne Soy) · 1.500–3.000 kcal", st_title))
    story.append(Paragraph(
        "Komplett pflanzliche Alternative auf Basis verifizierter BLS/USDA-Daten (ohne Sojaquark/Sojajoghurt, inkl. Bereinigung inaktiver Pflanzen-B12/Vit-D-Scheinwerte). "
        "Alle 48 Einzelpläne & 16 Rotationsstufen (2× V-A1 + 2× V-A2 + 2× V-B) erfüllen 100 % aller harten Constraints inkl. Olivenöl ≤ 40 g/Tag, Glasnudeln ≤ 150 g/Tag: Protein ≥ 115 g (PDCAAS ~1,0), "
        "Harnsäure ≤ 500 mg bis 2.000 kcal (darüber moderat mitskaliert bis 650 mg bei 3.000 kcal für Vollwert-KH & Nüsse), Selen ≥ 70 µg, Zink ≥ 12 mg, Calcium ≥ 1.000 mg, Vit D ≥ 15 µg, EPA+DHA ≥ 0,30 g, B12 ≥ 4 µg, Jod ≥ 200 µg, Fett ≤ 35 %, B3-Äquiv ≥ 5 µg/kcal.",
        st_body,
    ))
    story.append(Spacer(1, 3 * mm))

    story.append(Paragraph("1. Frühstück & 3-Plan-Rotation (2× V-A1 + 2× V-A2 + 2× V-B)", st_h2))
    rules_text = (
        "• <b>Einheits-Frühstück „Warmes Schoko-Beeren-Zimt-Porridge“:</b> Haferflocken + <b>20 g Reisprotein-Isolat 80%</b> + <b>5 g Backkakao</b> (max. 5 g wegen Cadmium, bevorzugt Westafrika) + "
        "<b>2 g Ceylon-Zimt</b> + <b>4 g Flüssigstevia</b> + ~250 g Wasser kurz aufkochen (bzw. Baked Oats im Airfryer). Direkt vor dem Essen <b>5 g kaltgepresstes Leinöl</b> "
        "(0 % Blausäure, 0 % Cadmium, kein Schroten!), <b>100 g TK-Beeren</b> & Kerne einrühren. Dazu <b>4 g dmBio Paranuss</b> separat.<br/>"
        "• <b>Vegan A1 (2 von 6 Tagen = 1/3) — Minced-Soy-Seitan Mediterran mit Pasta, Paprika & Spinat:</b> Minced Soy + 25 g Weizengluten (Seitan-Fix), Tomatenmark, 5 g Kikkoman & 2 g geräuchertem Paprikapulver "
        "zu knusprigen Airfryer-Chunks verkneten; dazu Pasta/Glasnudeln, Paprika TK, Spinat TK, Karotte & am Teller 4 g Hefeflocken.<br/>"
        "• <b>Vegan A2 (2 von 6 Tagen = 1/3) — Minced-Soy-Seitan Deftig mit Kartoffel-Wedges & Weißkohl-Karotte:</b> Gleiche Airfryer Soy-Seitan-Chunks, dazu 150–400 g krosse Kartoffel-Wedges + "
        "geschmorter Weißkohl (60–120 g) + Karotte (+ Glasnudeln ab höheren Stufen) als komplett pasta-freie Alternative.<br/>"
        "• <b>Vegan B (2 von 6 Tagen = 1/3) — Brokkoli-Grünkohl-Bohnen-Tofu-Topf ohne Minced Soy:</b> 80–94 g weiße Bohnen (12 h einweichen, 30 min vorkochen!), 50 g Naturtofu, knusprige Seitan-Streifen, "
        "80 g Brokkoli TK, 60 g Grünkohl TK, Karotte & Reis. Nach dem Kochen <b>1 g Senfpulver</b> + <b>4 g Hefeflocken</b> einrühren.<br/>"
        "• <b>3 vegane Mikronährstoff-Bausteine:</b> (1) <b>0,5–1,2 g Algenöl/Tag</b> (EPA+DHA kalt aufträufeln), (2) <b>0–2 g Calciumcitrat/Tag</b> (21 % Ca), (3) <b>1× Vegan-Basis-Kombi/Tag</b> (B12, D3, Jod, B2, B5)."
    )
    story.append(Paragraph(rules_text, st_body))
    story.append(Spacer(1, 3 * mm))

    story.append(Paragraph("2. Master-Übersicht aller 16 veganen Stufen (1.500–3.000 kcal) — 3-Plan-Rotation Ø/Tag", st_h2))
    master_rows = [[
        "Stufe", "Ø €/Tag", "6-Tage €", "30-Tage €",
        "V-A1 €", "V-A2 €", "V-B €", "Ø Prot.", "Ø KH (Zucker)",
        "Ø Fett (%)", "Ø Ball.", "Ø HS", "Ø Selen", "Status"
    ]]
    for t in tiers:
        a1 = t["planA1_VeganSoyPasta"]
        a2 = t["planA2_VeganSoyKartoffel"]
        b = t["planB_VeganBrokkoliTofu"]
        prot = (a1["proteinG"] + a2["proteinG"] + b["proteinG"]) / 3
        carbs = (a1["carbsG"] + a2["carbsG"] + b["carbsG"]) / 3
        sugar = (a1["sugarG"] + a2["sugarG"] + b["sugarG"]) / 3
        fat = (a1["fatG"] + a2["fatG"] + b["fatG"]) / 3
        fat_pct = (a1["fatPct"] + a2["fatPct"] + b["fatPct"]) / 3
        fiber = (a1["fiberG"] + a2["fiberG"] + b["fiberG"]) / 3
        uric = (a1["uricMg"] + a2["uricMg"] + b["uricMg"]) / 3
        selen = (a1["selenUg"] + a2["selenUg"] + b["selenUg"]) / 3
        master_rows.append([
            f"{t['kcal']} kcal",
            f"{t['rotation2of3AvgCostEur']:.2f} €",
            f"{t['rotation6DayCostEur']:.2f} €",
            f"{t['rotationMonthCostEur']:.2f} €",
            f"{a1['costEur']:.2f} €",
            f"{a2['costEur']:.2f} €",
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
        ("FONTSIZE", (0, 0), (-1, -1), 7.2),
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#14532d")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.HexColor("#f0fdf4"), colors.white]),
        ("GRID", (0, 0), (-1, -1), 0.35, colors.HexColor("#bbf7d0")),
        ("ALIGN", (1, 0), (-2, -1), "RIGHT"),
        ("ALIGN", (-1, 0), (-1, -1), "CENTER"),
        ("TEXTCOLOR", (-1, 1), (-1, -1), colors.HexColor("#15803d")),
        ("FONTNAME", (-1, 1), (-1, -1), FONT_BOLD),
        ("TOPPADDING", (0, 0), (-1, -1), 2.8),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 2.8),
    ]))
    story.append(tbl_master)

    story.append(PageBreak())
    story.append(Paragraph("3. Exakte Gramm-Pläne pro Kalorien-Stufe (Vegan A1 2/6 · Vegan A2 2/6 · Vegan B 2/6)", st_h2))
    story.append(Spacer(1, 2 * mm))

    for chunk_start in range(0, len(tiers), 2):
        chunk = tiers[chunk_start:chunk_start + 2]
        rows = [[
            "Stufe & 3-Plan-Ø",
            "Vegan A1 (2/6): Soy-Seitan Pasta-Spinat",
            "Vegan A2 (2/6): Soy-Seitan Kartoffel-Weißkohl",
            "Vegan B (2/6): Brokkoli-Bohnen-Tofu (ohne Soy)",
        ]]
        for t in chunk:
            a1 = t["planA1_VeganSoyPasta"]
            a2 = t["planA2_VeganSoyKartoffel"]
            b = t["planB_VeganBrokkoliTofu"]
            col0 = Paragraph(
                f"<b>{t['kcal']} kcal</b><br/><br/>"
                f"Ø/Tag: <b>{t['rotation2of3AvgCostEur']:.2f} €</b><br/>"
                f"6 Tage: <b>{t['rotation6DayCostEur']:.2f} €</b><br/>"
                f"Monat: {t['rotationMonthCostEur']:.2f} €<br/><br/>"
                f"V-A1: {a1['costEur']:.2f} €<br/>"
                f"V-A2: {a2['costEur']:.2f} €<br/>"
                f"V-B: {b['costEur']:.2f} €",
                st_small,
            )
            rows.append([
                col0,
                format_plan_cell(a1, st_small),
                format_plan_cell(a2, st_small),
                format_plan_cell(b, st_small),
            ])

        col_widths = [35 * mm, 79 * mm, 79 * mm, 80 * mm]
        tbl = Table(rows, colWidths=col_widths, repeatRows=1)
        tbl.setStyle(TableStyle([
            ("FONTNAME", (0, 0), (-1, 0), FONT_BOLD),
            ("FONTSIZE", (0, 0), (-1, 0), 7.4),
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#166534")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.HexColor("#f0fdf4"), colors.white]),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#bbf7d0")),
            ("TOPPADDING", (0, 0), (-1, -1), 3.3),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 3.3),
        ]))
        story.append(tbl)
        if chunk_start + 2 < len(tiers):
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
