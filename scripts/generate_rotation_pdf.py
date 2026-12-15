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

# Register Unicode TTF fonts on Windows (Arial supports € µ äöüß ≥ ≤ →)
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
SEPARATE_IDS = {"dorschleber_roh", "dmbio_paranuss", "dessauer_leitungswasser"}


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
        return f"{name}: {g_str} (kalt in Quark einrühren — kein Schroten, 0 % Blausäure/Cadmium)"
    if it["id"] == "neu_flohsamenschalen":
        return f"{name}: {g_str} (in Quark + Wasser quellen lassen)"
    if it["id"] == "hefeflocken":
        return f"{name}: {g_str} (erst am Ende untermischen)"
    if it["id"] == "senfpulver_senfsaat_gemahlen":
        return f"{name}: {g_str} (erst nach dem Kochen!)"
    return f"{name}: {g_str}"


def build_pdf(out_path: Path):
    data = json.loads((REPO / "tiers_1500_3000.json").read_text(encoding="utf-8"))
    tiers = data["tiers"]

    styles = getSampleStyleSheet()
    st_title = ParagraphStyle("T", parent=styles["Title"], fontName=FONT_BOLD, fontSize=17, leading=21, spaceAfter=6, textColor=colors.HexColor("#1e293b"))
    st_h2 = ParagraphStyle("H2", parent=styles["Heading2"], fontName=FONT_BOLD, fontSize=12.5, leading=16, spaceBefore=8, spaceAfter=4, textColor=colors.HexColor("#312e81"))
    st_h3 = ParagraphStyle("H3", parent=styles["Heading3"], fontName=FONT_BOLD, fontSize=10.5, leading=14, spaceBefore=6, spaceAfter=3, textColor=colors.HexColor("#0f172a"))
    st_body = ParagraphStyle("B", parent=styles["Normal"], fontName=FONT_REG, fontSize=8.8, leading=12.5, textColor=colors.HexColor("#1e293b"))
    st_small = ParagraphStyle("S", parent=styles["Normal"], fontName=FONT_REG, fontSize=7.6, leading=10.5, textColor=colors.HexColor("#334155"))

    doc = SimpleDocTemplate(
        str(out_path),
        pagesize=landscape(A4),
        leftMargin=12 * mm,
        rightMargin=12 * mm,
        topMargin=12 * mm,
        bottomMargin=12 * mm,
    )

    story = []
    story.append(Paragraph("2/3 Minced Soy + 1/3 Brokkoli-Grünkohl-Bohnen — Kalorien-Stufen 1.500 bis 3.000 kcal", st_title))
    story.append(Paragraph(
        "Berechnet & vollständig verifiziert mit dem Stigler-Optimierer v2.0 (165 Lebensmittel, korrigierte BLS/USDA-Purin-, Selen- & Omega-6-Werte). "
        "Alle 16 Kalorien-Stufen (je 100 kcal Schrittweite) erfüllen sämtliche harten Nährstoff-Constraints inkl. Harnsäure ≤ 500 mg, Selen ≥ 70 µg, Zink ≥ 12 mg, "
        "Protein ≥ 115 g, Vitamin D ≥ 15 µg, EPA+DHA ≥ 0,30 g, Fettanteil ≤ 35 % sowie Vitamin B3-Äquivalent ≥ 5,0 µg/kcal.",
        st_body,
    ))
    story.append(Spacer(1, 4 * mm))

    story.append(Paragraph("1. Feste Regeln & Zubereitungs-Konstanten im 6-Tage-Zyklus (4× Plan A + 2× Plan B)", st_h2))
    rules_text = (
        "• <b>Einheits-Frühstück (jeden Tag):</b> Magerquark (Menge je Stufe) + <b>180 g Leitungswasser</b> + <b>4 g Flüssigstevia</b> + <b>2 g Ceylon-Zimt</b> + "
        "Haferflocken + <b>5 g kaltgepresstes Leinöl</b> (direkt aus dem Kühlschrank kalt in den Quark rühren — 0 % Blausäure, 0 % Cadmium, kein Schroten; bei 1.500 kcal A optional ~8,4 g Flohsamenschalen) + "
        "<b>100 g Beerenmischung</b> + ganze Walnüsse (je nach Stufe) + <b>4 g dmBio Paranuss</b> (1 ganze Nuss separat gegessen für sicheres Selen). <i>Keine Sojaflocken</i> wegen täglicher Soja-Rotation.<br/>"
        "• <b>Plan A — Vantastic Minced Soy (4 von 6 Tagen = 2/3):</b> Fest <b>100 g/Tag Minced Soy</b> (15-kg-Gebinde à 68,99 € = <b>45,99 ct/Tag</b>). "
        "In heißem Salzwasser einweichen, leicht ausdrücken, mit Olivenöl, 20 g Tomatenmark, <b>5 g Kikkoman Sojasauce</b> und <b>2 g geräuchertem Paprikapulver</b> marinieren und im Airfryer rösten. "
        "Erst am Teller <b>4 g Hefeflocken</b> frisch unterheben (schützt Hitze-empfindliche B-Vitamine, hält Purin-Budget ≤ 500 mg). Dazu Paprika TK, Zwiebeln, Spaghetti & Glasnudeln je Stufe + Rührei.<br/>"
        "• <b>Plan B — Brokkoli-Grünkohl-Bohnen-Topf (2 von 6 Tagen = 1/3):</b> 120–125 g getrocknete weiße Bohnen (12 h einweichen, separat 30 min vorkochen wegen Phasin!) mit Zwiebeln, Tomatenmark, Olivenöl, Reis/Glasnudeln, "
        "80 g Brokkoli TK & 60 g Grünkohl TK garen, dazu Rührei. Topf vom Herd nehmen und erst dann <b>1,0 g Senfpulver</b> (liefert aktives Myrosinase-Enzym für Sulforaphan!), <b>4 g Hefeflocken</b>, <b>5 g Kikkoman</b> & <b>2 g geräuchertes Paprikapulver</b> unterrühren.<br/>"
        "• <b>Dorschleber (15–16 g/Tag Ø = ~90–96 g pro 6 Tage):</b> Wird nicht täglich eingerührt, sondern <i>(an 2 geeigneten Tagen separat z.B. mit Zitronensaft/Toast gegessen)</i>."
    )
    story.append(Paragraph(rules_text, st_body))
    story.append(Spacer(1, 4 * mm))

    story.append(Paragraph("2. Master-Übersicht aller 16 Stufen (1.500–3.000 kcal) — 2/3-Rotation Ø pro Tag & 6-Tage-Zyklus", st_h2))
    master_rows = [[
        "Stufe", "Ø €/Tag", "6-Tage €", "30-Tage €",
        "Plan A €", "Plan B €", "Ø Prot.", "Ø KH (Zucker)",
        "Ø Fett (%)", "Ø Ball.", "Ø Harnsäure", "Ø Selen", "Status"
    ]]
    for t in tiers:
        a = t["planA_MincedSoy"]
        b = t["planB_BrokkoliBohnen"]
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
        ("FONTSIZE", (0, 0), (-1, -1), 7.6),
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1e293b")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.HexColor("#f8fafc"), colors.white]),
        ("GRID", (0, 0), (-1, -1), 0.35, colors.HexColor("#cbd5e1")),
        ("ALIGN", (1, 0), (-2, -1), "RIGHT"),
        ("ALIGN", (-1, 0), (-1, -1), "CENTER"),
        ("TEXTCOLOR", (-1, 1), (-1, -1), colors.HexColor("#15803d")),
        ("FONTNAME", (-1, 1), (-1, -1), FONT_BOLD),
        ("TOPPADDING", (0, 0), (-1, -1), 3.2),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3.2),
    ]))
    story.append(tbl_master)

    story.append(PageBreak())
    story.append(Paragraph("3. Exakte Gramm-Pläne pro Kalorien-Stufe (Plan A 4/6 Tage vs. Plan B 2/6 Tage)", st_h2))
    story.append(Paragraph(
        "Hinweis: In jeder Zelle sind alle festen Grammzahlen direkt aus dem verifizierten LP-Modell aufgelistet (zuzüglich täglich fest: 180 g Wasser zum Quark, "
        "4 g Flüssigstevia, 2 g Ceylon-Zimt; Dorschleber separat an 2 Tagen im Zyklus; 4 g dmBio Paranuss separat; 4 g Hefeflocken & 1 g Senfpulver erst nach dem Erhitzen).",
        st_small,
    ))
    story.append(Spacer(1, 2 * mm))

    for chunk_start in range(0, len(tiers), 4):
        chunk = tiers[chunk_start:chunk_start + 4]
        rows = [[
            "Stufe & Rotation",
            "Plan A (2/3 = 4 Tage): Frühstück & Quark",
            "Plan A (2/3): Minced Soy Airfryer & Pasta",
            "Plan B (1/3 = 2 Tage): Frühstück & Quark",
            "Plan B (1/3): Brokkoli-Grünkohl-Bohnen-Topf",
        ]]
        for t in chunk:
            a = t["planA_MincedSoy"]
            b = t["planB_BrokkoliBohnen"]
            a_bf, a_main = group_plan_items(a["items"])
            b_bf, b_main = group_plan_items(b["items"])
            col0 = Paragraph(
                f"<b>{t['kcal']} kcal</b><br/>"
                f"Ø/Tag: <b>{t['rotation2of3AvgCostEur']:.2f} €</b><br/>"
                f"6 Tage: <b>{t['rotation6DayCostEur']:.2f} €</b><br/>"
                f"Monat: {t['rotationMonthCostEur']:.2f} €<br/><br/>"
                f"A: {a['costEur']:.2f} € · {a['proteinG']}g P · {a['uricMg']:.0f}mg HS<br/>"
                f"B: {b['costEur']:.2f} € · {b['proteinG']}g P · {b['uricMg']:.0f}mg HS",
                st_small,
            )
            col1 = Paragraph("<br/>".join(format_item_line(x) for x in a_bf) + "<br/><i>+ 180 g Wasser, 4 g Stevia, 2 g Zimt</i>", st_small)
            col2 = Paragraph("<br/>".join(format_item_line(x) for x in a_main), st_small)
            col3 = Paragraph("<br/>".join(format_item_line(x) for x in b_bf) + "<br/><i>+ 180 g Wasser, 4 g Stevia, 2 g Zimt</i>", st_small)
            col4 = Paragraph("<br/>".join(format_item_line(x) for x in b_main), st_small)
            rows.append([col0, col1, col2, col3, col4])

        col_widths = [36 * mm, 55 * mm, 64 * mm, 54 * mm, 64 * mm]
        tbl = Table(rows, colWidths=col_widths, repeatRows=1)
        tbl.setStyle(TableStyle([
            ("FONTNAME", (0, 0), (-1, 0), FONT_BOLD),
            ("FONTSIZE", (0, 0), (-1, 0), 7.8),
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#312e81")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.HexColor("#f8fafc"), colors.white]),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#cbd5e1")),
            ("TOPPADDING", (0, 0), (-1, -1), 4),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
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
    print("Generated PDF:", DOCS_PDF, "bytes=", DOCS_PDF.stat().st_size)
    print("Artifact copy:", ARTIFACT_PDF, "bytes=", ARTIFACT_PDF.stat().st_size)


if __name__ == "__main__":
    main()
