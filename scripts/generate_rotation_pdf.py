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
        return f"{name}: {g_str} (an 2 von 6 Tagen separat je ~{g*3:.0f} g)"
    if it["id"] == "dmbio_paranuss":
        return f"{name}: {g_str} (1 Nuss separat essen)"
    if it["id"] == "leinoel":
        return f"{name}: {g_str} (kalt einrühren — kein Schroten, 0 % Blausäure)"
    if it["id"] == "neu_flohsamenschalen":
        return f"{name}: {g_str} (in Quark + Wasser quellen lassen)"
    if it["id"] == "hefeflocken":
        return f"{name}: {g_str} (erst am Ende untermischen)"
    if it["id"] == "senfpulver_senfsaat_gemahlen":
        return f"{name}: {g_str} (erst nach dem Kochen!)"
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
    st_title = ParagraphStyle("T", parent=styles["Title"], fontName=FONT_BOLD, fontSize=16.5, leading=20, spaceAfter=5, textColor=colors.HexColor("#1e293b"))
    st_h2 = ParagraphStyle("H2", parent=styles["Heading2"], fontName=FONT_BOLD, fontSize=12, leading=15, spaceBefore=7, spaceAfter=4, textColor=colors.HexColor("#312e81"))
    st_body = ParagraphStyle("B", parent=styles["Normal"], fontName=FONT_REG, fontSize=8.6, leading=12.2, textColor=colors.HexColor("#1e293b"))
    st_small = ParagraphStyle("S", parent=styles["Normal"], fontName=FONT_REG, fontSize=7.2, leading=9.8, textColor=colors.HexColor("#334155"))

    doc = SimpleDocTemplate(
        str(out_path),
        pagesize=landscape(A4),
        leftMargin=12 * mm,
        rightMargin=12 * mm,
        topMargin=12 * mm,
        bottomMargin=12 * mm,
    )

    story = []
    story.append(Paragraph("Klassisch — 3-Plan-Rotation (2× Minced Soy + 1× ohne Soy) · 1.500–3.000 kcal", st_title))
    story.append(Paragraph(
        "Berechnet & vollständig verifiziert mit dem Stigler-Optimierer v2.0 (165 Lebensmittel, korrigierte BLS/USDA-Purin-, Selen- & Omega-6-Werte). "
        "Alle 48 Einzelpläne & 16 Rotationsstufen (je 100 kcal Schrittweite) erfüllen sämtliche harten Nährstoff-Constraints inkl. Harnsäure ≤ 500 mg, "
        "Selen ≥ 70 µg, Zink ≥ 12 mg, Protein ≥ 115 g, Vitamin D ≥ 15 µg, EPA+DHA ≥ 0,30 g, Fettanteil ≤ 35 % sowie Vitamin B3-Äquivalent ≥ 5,0 µg/kcal.",
        st_body,
    ))
    story.append(Spacer(1, 3.5 * mm))

    story.append(Paragraph("1. Feste Regeln & Zubereitungs-Konstanten im 6-Tage-Zyklus (2× Plan A1 + 2× Plan A2 + 2× Plan B)", st_h2))
    rules_text = (
        "• <b>Einheits-Frühstück (jeden Tag):</b> Magerquark + <b>180 g Leitungswasser</b> + <b>4 g Flüssigstevia</b> + <b>2 g Ceylon-Zimt</b> + "
        "Haferflocken + <b>5 g kaltgepresstes Leinöl</b> (direkt kalt in den Quark rühren — 0 % Blausäure, 0 % Cadmium, kein Schroten; bei 1.500 kcal A1 optional Flohsamenschalen) + "
        "<b>100 g Beerenmischung</b> + ganze Walnüsse (je nach Stufe) + <b>4 g dmBio Paranuss</b> (1 ganze Nuss separat gegessen für sicheres Selen). <i>Keine Sojaflocken</i>.<br/>"
        "• <b>Plan A1 — Minced Soy Pasta-Bowl (2 von 6 Tagen = 1/3):</b> Fest <b>100 g/Tag Vantastic Minced Soy</b> (15-kg-Gebinde à 68,99 € = <b>45,99 ct/Tag</b>). "
        "In heißem Salzwasser einweichen, leicht ausdrücken, mit Olivenöl, Tomatenmark, <b>5 g Kikkoman Sojasauce</b> & <b>2 g geräuchertem Paprikapulver</b> im Airfryer rösten. "
        "Dazu Spaghetti/Glasnudeln, Paprika TK & Rührei; am Teller <b>4 g Hefeflocken</b> frisch unterheben.<br/>"
        "• <b>Plan A2 — Minced Soy Airfryer-Kartoffel-Wedges & Weißkohl-Karotten-Pfanne (2 von 6 Tagen = 1/3):</b> Gleiche <b>100 g/Tag Minced Soy</b> aus dem Airfryer, aber als deftige Pfanne mit "
        "krossen <b>Kartoffel-Wedges</b> (150–400 g), geschmortem <b>Weißkohl</b> (60–120 g) & <b>Karotte</b> (+ Glasnudeln bei höheren Stufen), Zwiebeln, Rührei & 4 g Hefeflocken am Teller.<br/>"
        "• <b>Plan B — Brokkoli-Grünkohl-Weiße-Bohnen-Topf ohne Minced Soy (2 von 6 Tagen = 1/3):</b> 120–125 g getrocknete weiße Bohnen (12 h einweichen, 30 min vorkochen!), "
        "80 g Brokkoli TK, 60 g Grünkohl TK, Reis/Glasnudeln & Rührei. Erst nach dem Kochen <b>1,0 g Senfpulver</b> (Myrosinase!) & <b>4 g Hefeflocken</b> einrühren.<br/>"
        "• <b>Dorschleber (15–16 g/Tag Ø = ~90–96 g pro 6 Tage):</b> Wird nicht täglich eingerührt, sondern <i>(an 2 geeigneten Tagen separat z.B. mit Zitronensaft/Toast gegessen)</i>."
    )
    story.append(Paragraph(rules_text, st_body))
    story.append(Spacer(1, 3.5 * mm))

    story.append(Paragraph("2. Master-Übersicht aller 16 Stufen (1.500–3.000 kcal) — 3-Plan-Rotation Ø/Tag", st_h2))
    master_rows = [[
        "Stufe", "Ø €/Tag", "6-Tage €", "30-Tage €",
        "A1 €", "A2 €", "B €", "Ø Prot.", "Ø KH (Zucker)",
        "Ø Fett (%)", "Ø Ball.", "Ø HS", "Ø Selen", "Status"
    ]]
    for t in tiers:
        a1 = t["planA1_MincedSoyPasta"]
        a2 = t["planA2_MincedSoyKartoffel"]
        b = t["planB_BrokkoliBohnen"]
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
        ("FONTSIZE", (0, 0), (-1, -1), 7.3),
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1e293b")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.HexColor("#f8fafc"), colors.white]),
        ("GRID", (0, 0), (-1, -1), 0.35, colors.HexColor("#cbd5e1")),
        ("ALIGN", (1, 0), (-2, -1), "RIGHT"),
        ("ALIGN", (-1, 0), (-1, -1), "CENTER"),
        ("TEXTCOLOR", (-1, 1), (-1, -1), colors.HexColor("#15803d")),
        ("FONTNAME", (-1, 1), (-1, -1), FONT_BOLD),
        ("TOPPADDING", (0, 0), (-1, -1), 2.8),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 2.8),
    ]))
    story.append(tbl_master)

    story.append(PageBreak())
    story.append(Paragraph("3. Exakte Gramm-Pläne pro Kalorien-Stufe (Plan A1 2/6 · Plan A2 2/6 · Plan B 2/6)", st_h2))
    story.append(Paragraph(
        "Hinweis: In jeder Zelle sind alle festen Grammzahlen direkt aus dem verifizierten LP-Modell aufgelistet (zuzüglich täglich fest: 180 g Wasser zum Quark, "
        "4 g Flüssigstevia, 2 g Ceylon-Zimt; Dorschleber separat an 2 Tagen im Zyklus; 4 g dmBio Paranuss separat; 4 g Hefeflocken & 1 g Senfpulver erst nach dem Erhitzen).",
        st_small,
    ))
    story.append(Spacer(1, 2 * mm))

    for chunk_start in range(0, len(tiers), 2):
        chunk = tiers[chunk_start:chunk_start + 2]
        rows = [[
            "Stufe & 3-Plan-Ø",
            "Plan A1 (2/6 Tage): Minced Soy Pasta",
            "Plan A2 (2/6 Tage): Minced Soy Kartoffel & Weißkohl",
            "Plan B (2/6 Tage): Brokkoli-Grünkohl-Bohnen (ohne Soy)",
        ]]
        for t in chunk:
            a1 = t["planA1_MincedSoyPasta"]
            a2 = t["planA2_MincedSoyKartoffel"]
            b = t["planB_BrokkoliBohnen"]
            col0 = Paragraph(
                f"<b>{t['kcal']} kcal</b><br/><br/>"
                f"Ø/Tag: <b>{t['rotation2of3AvgCostEur']:.2f} €</b><br/>"
                f"6 Tage: <b>{t['rotation6DayCostEur']:.2f} €</b><br/>"
                f"Monat: {t['rotationMonthCostEur']:.2f} €<br/><br/>"
                f"A1: {a1['costEur']:.2f} €<br/>"
                f"A2: {a2['costEur']:.2f} €<br/>"
                f"B: {b['costEur']:.2f} €",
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
            ("FONTSIZE", (0, 0), (-1, 0), 7.6),
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#312e81")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.HexColor("#f8fafc"), colors.white]),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#cbd5e1")),
            ("TOPPADDING", (0, 0), (-1, -1), 3.5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 3.5),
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
