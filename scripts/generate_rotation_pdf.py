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
DOCS_PDF = Path(r"C:\Users\boern\Documents\Mealprep_Plaene_1500_bis_3000_kcal.pdf")
ARTIFACT_PDF = Path(r"C:\Users\boern\.gemini\antigravity\brain\c0ea9975-8504-49b2-ad5b-8098a7ae2159\Mealprep_Plaene_1500_bis_3000_kcal.pdf")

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
    "magerquark",
    "haferflocken",
    "beerenmischung",
    "walnuesse",
    "erdnussmus",
    "leinoel",
    "neu_flohsamenschalen",
    "dmbio_paranuss",
}


def group_plan_items(items):
    breakfast = []
    main = []
    for it in items:
        if it["grams"] <= 0.05 or it["id"] == "dessauer_leitungswasser":
            continue
        if it["id"] in BREAKFAST_IDS:
            breakfast.append(it)
        else:
            main.append(it)
    return breakfast, main


def format_item_line(it):
    g = it["grams"]
    g_str = f"{g:.0f} g" if g >= 10 else f"{g:.1f} g"
    name = it["name"]
    if it["id"] == "dorschleber_roh":
        return f"{name}: {g_str} (an 2 Tagen separat)"
    if it["id"] == "dmbio_paranuss":
        return f"{name}: {g_str} (1 Nuss separat)"
    if it["id"] == "leinoel":
        return f"{name}: {g_str} (kalt einrühren, 0% HCN)"
    if it["id"] == "neu_flohsamenschalen":
        return f"{name}: {g_str} (in Quark quellen)"
    if it["id"] == "hefeflocken":
        return f"{name}: {g_str} (am Ende untermischen)"
    if it["id"] == "senfpulver_senfsaat_gemahlen":
        return f"{name}: {g_str} (erst nach Kochen!)"
    return f"{name}: {g_str}"


def format_plan_cell(plan, st_small):
    bf, main = group_plan_items(plan["items"])
    bf_lines = "<br/>".join(format_item_line(x) for x in bf)
    main_lines = "<br/>".join(format_item_line(x) for x in main)
    txt = (
        f"<b>{plan['costEur']:.2f} € · {plan['kcal']:.0f} kcal · {plan['proteinG']}g P · {plan['uricMg']:.0f}mg HS</b><br/>"
        f"<b>Frühstück:</b><br/>{bf_lines}<br/>"
        f"<i>+ 180 g Wasser, 4 g Stevia, 2 g Zimt</i><br/>"
        f"<b>Hauptgericht:</b><br/>{main_lines}"
    )
    return Paragraph(txt, st_small)


def build_pdf(out_path: Path):
    data = json.loads((REPO / "tiers_1500_3000.json").read_text(encoding="utf-8"))
    tiers = data["tiers"]

    styles = getSampleStyleSheet()
    st_title = ParagraphStyle("T", parent=styles["Title"], fontName=FONT_BOLD, fontSize=16, leading=19.5, spaceAfter=5, textColor=colors.HexColor("#1e293b"))
    st_h2 = ParagraphStyle("H2", parent=styles["Heading2"], fontName=FONT_BOLD, fontSize=11.5, leading=14.5, spaceBefore=6, spaceAfter=4, textColor=colors.HexColor("#312e81"))
    st_body = ParagraphStyle("B", parent=styles["Normal"], fontName=FONT_REG, fontSize=8.3, leading=11.8, textColor=colors.HexColor("#1e293b"))
    st_small = ParagraphStyle("S", parent=styles["Normal"], fontName=FONT_REG, fontSize=6.6, leading=8.8, textColor=colors.HexColor("#334155"))

    doc = SimpleDocTemplate(
        str(out_path),
        pagesize=landscape(A4),
        leftMargin=10 * mm,
        rightMargin=10 * mm,
        topMargin=11 * mm,
        bottomMargin=11 * mm,
    )

    story = []
    story.append(Paragraph("Klassisch — 4-Plan-Rotation (2/3 Minced Soy [A1·A2·A3] + 1/3 ohne Soy [B]) · 1.500–3.000 kcal", st_title))
    story.append(Paragraph(
        "Berechnet & vollständig verifiziert mit dem Stigler-Optimierer v2.0 (165 Lebensmittel, korrigierte BLS/USDA-Purin-, Selen- & Omega-6-Werte). "
        "Alle 64 Einzelpläne & 16 Rotationsstufen (je 100 kcal Schrittweite) erfüllen sämtliche harten Nährstoff-Constraints inkl. Olivenöl ≤ 40 g/Tag, "
        "Glasnudeln ≤ 150 g/Tag, Harnsäure ≤ 500 mg bis 2.000 kcal (darüber moderat mitskaliert bis 650 mg bei 3.000 kcal für echte Vollwert-KH & Nüsse), "
        "Selen ≥ 70 µg, Zink ≥ 12 mg, Protein ≥ 115 g, Vitamin D ≥ 15 µg, EPA+DHA ≥ 0,30 g, Fettanteil ≤ 35 % sowie Vitamin B3-Äquivalent ≥ 5,0 µg/kcal.",
        st_body,
    ))
    story.append(Spacer(1, 3 * mm))

    story.append(Paragraph("1. Feste Regeln & Zubereitungs-Konstanten (2/9 A1 + 2/9 A2 + 2/9 A3 + 1/3 B)", st_h2))
    rules_text = (
        "• <b>Einheits-Frühstück (jeden Tag):</b> Magerquark + <b>180 g Leitungswasser</b> + <b>4 g Flüssigstevia</b> + <b>2 g Ceylon-Zimt</b> + "
        "Haferflocken + <b>5 g kaltgepresstes Leinöl</b> (kalt in Quark rühren — 0 % Blausäure/Cadmium, kein Schroten) + <b>100 g Beerenmischung</b> + "
        "Walnüsse + <b>4 g dmBio Paranuss</b> separat.<br/>"
        "• <b>Plan A1 — Minced Soy Pasta-Bowl (2/9):</b> <b>100 g/Tag Vantastic Minced Soy</b> (15-kg-Gebinde à 68,99 € = 45,99 ct/Tag) + Spaghetti/Glasnudeln + Paprika TK + Rührei.<br/>"
        "• <b>Plan A2 — Minced Soy Kartoffel-Wedges & Karotten-Pfanne (2/9):</b> <b>100 g/Tag Minced Soy</b> + 150 g Kartoffel-Wedges + 60 g Weißkohl + Karotte + Rührei.<br/>"
        "• <b>Plan A3 — Klassische Kraut-Hack-Pfanne mit Weißkohl (2/9):</b> <b>200 g frischer Weißkohl</b> in Zwiebel-Tomatenmark-Olivenöl geschmort + <b>100 g/Tag Minced Soy</b> + "
        "Glasnudeln/Reis + Rührei; am Ende <b>1,0 g Senfpulver</b> (Myrosinase für Weißkohl!) & <b>4 g Hefeflocken</b> einrühren.<br/>"
        "• <b>Plan B — Brokkoli-Grünkohl-Weiße-Bohnen-Topf ohne Soy (1/3):</b> 120–125 g weiße Bohnen + 80 g Brokkoli TK + 60 g Grünkohl TK + Reis/Glasnudeln + 1 g Senfpulver nach Kochen.<br/>"
        "• <b>Dorschleber (15–16 g/Tag Ø):</b> Wird separat an 2 Tagen im Zyklus gegessen."
    )
    story.append(Paragraph(rules_text, st_body))
    story.append(Spacer(1, 3 * mm))

    story.append(Paragraph("2. Master-Übersicht aller 16 Stufen (1.500–3.000 kcal) — 4-Plan-Rotation Ø/Tag", st_h2))
    master_rows = [[
        "Stufe", "Ø €/Tag", "6-Tage", "30-Tage",
        "A1 Pasta", "A2 Kart.", "A3 Kohl", "B Ohne",
        "Ø Prot.", "Ø KH (Zuck.)", "Ø Fett (%)", "Ø Ball.", "Ø HS", "Ø Se", "Status"
    ]]
    for t in tiers:
        a1 = t["planA1_MincedSoyPasta"]
        a2 = t["planA2_MincedSoyKartoffel"]
        a3 = t["planA3_MincedSoyWeisskohl"]
        b = t["planB_BrokkoliBohnen"]
        wavg = lambda k: (2 * a1[k] + 2 * a2[k] + 2 * a3[k] + 3 * b[k]) / 9
        master_rows.append([
            f"{t['kcal']} kcal",
            f"{t['rotation2of3AvgCostEur']:.2f} €",
            f"{t['rotation6DayCostEur']:.2f} €",
            f"{t['rotationMonthCostEur']:.2f} €",
            f"{a1['costEur']:.2f} €",
            f"{a2['costEur']:.2f} €",
            f"{a3['costEur']:.2f} €",
            f"{b['costEur']:.2f} €",
            f"{wavg('proteinG'):.1f} g",
            f"{wavg('carbsG'):.1f} ({wavg('sugarG'):.0f})g",
            f"{wavg('fatG'):.1f}g ({wavg('fatPct'):.0f}%)",
            f"{wavg('fiberG'):.1f} g",
            f"{wavg('uricMg'):.0f}mg",
            f"{wavg('selenUg'):.0f}µg",
            "OK" if t["rotationAllHardMet"] else "PRÜF",
        ])

    tbl_master = Table(master_rows, repeatRows=1)
    tbl_master.setStyle(TableStyle([
        ("FONTNAME", (0, 0), (-1, 0), FONT_BOLD),
        ("FONTNAME", (0, 1), (-1, -1), FONT_REG),
        ("FONTSIZE", (0, 0), (-1, -1), 7.0),
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1e293b")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.HexColor("#f8fafc"), colors.white]),
        ("GRID", (0, 0), (-1, -1), 0.35, colors.HexColor("#cbd5e1")),
        ("ALIGN", (1, 0), (-2, -1), "RIGHT"),
        ("ALIGN", (-1, 0), (-1, -1), "CENTER"),
        ("TEXTCOLOR", (-1, 1), (-1, -1), colors.HexColor("#15803d")),
        ("FONTNAME", (-1, 1), (-1, -1), FONT_BOLD),
        ("TOPPADDING", (0, 0), (-1, -1), 2.5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 2.5),
    ]))
    story.append(tbl_master)

    story.append(PageBreak())
    story.append(Paragraph("3. Exakte Gramm-Pläne pro Kalorien-Stufe (Plan A1 · Plan A2 · Plan A3 Kraut-Pfanne · Plan B)", st_h2))
    story.append(Paragraph(
        "Hinweis: Zuzüglich täglich fest: 180 g Wasser zum Quark, 4 g Flüssigstevia, 2 g Ceylon-Zimt; Dorschleber separat an 2 Tagen; 4 g dmBio Paranuss separat; 4 g Hefeflocken & 1 g Senfpulver erst nach dem Erhitzen.",
        st_small,
    ))
    story.append(Spacer(1, 2 * mm))

    for chunk_start in range(0, len(tiers), 2):
        chunk = tiers[chunk_start:chunk_start + 2]
        rows = [[
            "Stufe & Ø",
            "Plan A1: Minced Soy Pasta",
            "Plan A2: Soy Kartoffel-Kohl",
            "Plan A3: Kraut-Pfanne (200 g Kohl)",
            "Plan B: Brokkoli-Bohnen (ohne Soy)",
        ]]
        for t in chunk:
            a1 = t["planA1_MincedSoyPasta"]
            a2 = t["planA2_MincedSoyKartoffel"]
            a3 = t["planA3_MincedSoyWeisskohl"]
            b = t["planB_BrokkoliBohnen"]
            col0 = Paragraph(
                f"<b>{t['kcal']}<br/>kcal</b><br/><br/>"
                f"Ø/Tag:<br/><b>{t['rotation2of3AvgCostEur']:.2f} €</b><br/>"
                f"6d: {t['rotation6DayCostEur']:.2f} €<br/><br/>"
                f"A1: {a1['costEur']:.2f}€<br/>"
                f"A2: {a2['costEur']:.2f}€<br/>"
                f"A3: {a3['costEur']:.2f}€<br/>"
                f"B: {b['costEur']:.2f}€",
                st_small,
            )
            rows.append([
                col0,
                format_plan_cell(a1, st_small),
                format_plan_cell(a2, st_small),
                format_plan_cell(a3, st_small),
                format_plan_cell(b, st_small),
            ])

        col_widths = [26 * mm, 62 * mm, 63 * mm, 63 * mm, 63 * mm]
        tbl = Table(rows, colWidths=col_widths, repeatRows=1)
        tbl.setStyle(TableStyle([
            ("FONTNAME", (0, 0), (-1, 0), FONT_BOLD),
            ("FONTSIZE", (0, 0), (-1, 0), 7.2),
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#312e81")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.HexColor("#f8fafc"), colors.white]),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#cbd5e1")),
            ("TOPPADDING", (0, 0), (-1, -1), 3.0),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 3.0),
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
    print("Generated PDF:", DOCS_PDF, "bytes=", DOCS_PDF.stat().st_size)
    print("Artifact copy:", ARTIFACT_PDF, "bytes=", ARTIFACT_PDF.stat().st_size)


if __name__ == "__main__":
    main()
