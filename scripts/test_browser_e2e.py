import os
os.environ["NO_PROXY"] = "localhost,127.0.0.1"

import functools
import http.server
import socketserver
import threading
import time
from pathlib import Path

from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.common.by import By

REPO = Path(r"C:\Users\boern\.gemini\antigravity\scratch\stigler-optimizer")
ARTIFACTS = Path(r"C:\Users\boern\.gemini\antigravity\brain\c0ea9975-8504-49b2-ad5b-8098a7ae2159")


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def start_server():
    handler = functools.partial(QuietHandler, directory=str(REPO))
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd, port


def main():
    httpd, port = start_server()
    base_url = f"http://127.0.0.1:{port}/index.html"
    opts = Options()
    opts.add_argument("--headless=new")
    opts.add_argument("--window-size=1440,1200")
    opts.add_argument("--no-sandbox")
    opts.add_argument("--disable-dev-shm-usage")
    opts.set_capability("goog:loggingPrefs", {"browser": "ALL"})

    driver = webdriver.Chrome(options=opts)
    try:
        driver.get(base_url)
        time.sleep(1.5)

        logs = driver.get_log("browser")
        severe = [l for l in logs if l["level"] == "SEVERE"]
        assert not severe, f"JS console SEVERE errors on load: {severe}"

        ver = driver.execute_script("return window.NutritionOpt && window.NutritionOpt.version;")
        assert ver == "2.0.0", f"Unexpected version: {ver}"

        foods_count = driver.execute_script("return window.NutritionOpt.getState().foods.length;")
        assert foods_count == 165, f"Expected 165 foods in UI, got {foods_count}"

        # Test Preset Plan A2 & Plan A3 @ 1800 kcal via Agent API + UI render
        driver.execute_script("""
            document.querySelector('[data-testid="tab-results"]').click();
            window.NutritionOpt.applyPreset('planA2', 1800);
            window.NutritionOpt.solve({ updateUI: true });
        """)
        time.sleep(0.6)
        a2_res = driver.execute_script("return window.NutritionOpt.getLastResult();")
        assert a2_res and a2_res["allHardMet"] is True, f"Plan A2 hard constraints not met: {a2_res}"

        driver.execute_script("""
            window.NutritionOpt.applyPreset('planA3', 1800);
            window.NutritionOpt.solve({ updateUI: true });
        """)
        time.sleep(0.6)
        a3_res = driver.execute_script("return window.NutritionOpt.getLastResult();")
        assert a3_res and a3_res["allHardMet"] is True, f"Plan A3 hard constraints not met: {a3_res}"
        assert "Weißkohl" in driver.find_element(By.CSS_SELECTOR, '[data-testid="result-foods"]').text, "Weisskohl missing in Plan A3"

        # Test backwards-compatible 'planA' alias -> planA1
        driver.execute_script("""
            window.NutritionOpt.applyPreset('planA', 1800);
            window.NutritionOpt.solve({ updateUI: true });
        """)
        time.sleep(0.8)

        status_text = driver.find_element(By.CSS_SELECTOR, '[data-testid="result-status"]').text
        assert "✅" in status_text, f"Unexpected result status: {status_text}"
        kpis_text = driver.find_element(By.CSS_SELECTOR, '[data-testid="result-kpis"]').text
        assert "1800 kcal" in kpis_text or "1801 kcal" in kpis_text or "1802 kcal" in kpis_text, f"Missing kcal in KPIs: {kpis_text}"
        foods_text = driver.find_element(By.CSS_SELECTOR, '[data-testid="result-foods"]').text
        assert "Vantastic Minced Soy" in foods_text, "Minced Soy missing in Plan A UI foods"
        assert "dmBio Paranuss" in foods_text, "Paranuss missing in Plan A UI foods"

        last_res = driver.execute_script("return window.NutritionOpt.getLastResult();")
        assert last_res and last_res["allHardMet"] is True, f"Hard constraints not met: {last_res}"

        ui_shot = ARTIFACTS / "screenshot_nutritionopt_v2_ui.png"
        driver.save_screenshot(str(ui_shot))

        # Test Stufen & Rotation tab (5 view buttons + 4 detail cards in Classic)
        driver.find_element(By.CSS_SELECTOR, '[data-testid="tab-tiers"]').click()
        time.sleep(0.4)
        for view_key in ["rotation", "planA1", "planA2", "planA3", "planB"]:
            driver.find_element(By.CSS_SELECTOR, f'[data-testid="btn-tier-view-{view_key}"]').click()
            time.sleep(0.15)
            rows = driver.find_elements(By.CSS_SELECTOR, 'tr[data-testid^="tier-row-"]')
            assert len(rows) == 16, f"Expected 16 tier rows in {view_key}, got {len(rows)}"
            assert "Prüfen" not in driver.find_element(By.CSS_SELECTOR, '[data-testid="tiers-content"]').text
        driver.find_element(By.CSS_SELECTOR, '[data-testid="btn-tier-view-rotation"]').click()
        time.sleep(0.2)
        driver.execute_script("toggleTierDetails(1800);")
        time.sleep(0.3)
        detail_el = driver.find_element(By.ID, "tier-detail-1800")
        assert detail_el.is_displayed(), "1800 kcal detail drawer did not open"
        classic_cards = detail_el.find_elements(By.CSS_SELECTOR, ".tiers-detail-card")
        assert len(classic_cards) == 4, f"Expected 4 cards in classic detail, got {len(classic_cards)}"

        tiers_shot = ARTIFACTS / "screenshot_nutritionopt_v2_tiers.png"
        driver.save_screenshot(str(tiers_shot))

        # Test Vegan toggle inside Tiers tab (planA3 button hidden, 3 detail cards) & Vegan Preset solve (V-A1 + V-A2)
        driver.find_element(By.CSS_SELECTOR, '[data-testid="btn-tier-diet-vegan"]').click()
        time.sleep(0.3)
        assert not driver.find_element(By.CSS_SELECTOR, '[data-testid="btn-tier-view-planA3"]').is_displayed(), "planA3 button should be hidden in vegan mode"
        vegan_rows = driver.find_elements(By.CSS_SELECTOR, 'tr[data-testid^="tier-row-"]')
        assert len(vegan_rows) == 16, f"Expected 16 vegan tier rows, got {len(vegan_rows)}"
        assert "Prüfen" not in driver.find_element(By.CSS_SELECTOR, '[data-testid="tiers-content"]').text
        driver.execute_script("toggleTierDetails(1800);")
        time.sleep(0.3)
        vegan_cards = driver.find_element(By.ID, "tier-detail-1800").find_elements(By.CSS_SELECTOR, ".tiers-detail-card")
        assert len(vegan_cards) == 3, f"Expected 3 cards in vegan detail, got {len(vegan_cards)}"
        vegan_tiers_shot = ARTIFACTS / "screenshot_nutritionopt_v2_vegan_tiers.png"
        driver.save_screenshot(str(vegan_tiers_shot))

        driver.execute_script("""
            document.querySelector('[data-testid="tab-results"]').click();
            window.NutritionOpt.applyPreset('veganA2', 1800);
            window.NutritionOpt.solve({ updateUI: true });
        """)
        time.sleep(0.7)
        va2_res = driver.execute_script("return window.NutritionOpt.getLastResult();")
        assert va2_res and va2_res["allHardMet"] is True, f"Vegan A2 solve failed: {va2_res}"

        driver.execute_script("""
            window.NutritionOpt.applyPreset('veganA1', 1800);
            window.NutritionOpt.solve({ updateUI: true });
        """)
        time.sleep(0.8)
        vegan_status = driver.find_element(By.CSS_SELECTOR, '[data-testid="result-status"]').text
        assert "✅" in vegan_status, f"Vegan A solve failed: {vegan_status}"
        vegan_foods = driver.find_element(By.CSS_SELECTOR, '[data-testid="result-foods"]').text
        assert "Weizengluten" in vegan_foods and "Reisprotein" in vegan_foods, f"Vegan proteins missing in UI: {vegan_foods}"
        vegan_res = driver.execute_script("return window.NutritionOpt.getLastResult();")
        assert vegan_res and vegan_res["allHardMet"] is True, f"Vegan hard constraints not met: {vegan_res}"

        # Restore Plan A before Sensitivity & Share URL checks
        driver.execute_script("""
            window.NutritionOpt.applyPreset('planA', 1800);
            window.NutritionOpt.solve({ updateUI: true });
        """)
        time.sleep(0.5)

        # === SENSITIVITY MODAL FULL TEST SUITE ===
        driver.find_element(By.CSS_SELECTOR, '[data-testid="btn-sensitivity"]').click()
        time.sleep(0.3)
        sens_modal = driver.find_element(By.CSS_SELECTOR, '[data-testid="modal-sensitivity"]')
        assert sens_modal.is_displayed(), "Sensitivity modal did not open"

        # 1. Verify optgroups (both constraints and ratios present)
        opt_vals = driver.execute_script(
            "return [...document.querySelectorAll('#sens-constraint option')].map(o => o.value);"
        )
        assert "energy_min" in opt_vals and "ratio:fat_percent_max" in opt_vals, f"Missing options in #sens-constraint: {opt_vals}"

        # 2. Sweep energy_min 1500..2600 (11 steps) -> auto-pair energy_max must yield 12/12 strictFeasible!
        driver.execute_script("""
            document.getElementById('sens-constraint').value = 'energy_min';
            document.getElementById('sens-from').value = '1500';
            document.getElementById('sens-to').value = '2600';
            document.getElementById('sens-steps').value = '11';
            window.runSensitivityAnalysis();
        """)
        time.sleep(1.0)
        summary_energy = driver.find_element(By.CSS_SELECTOR, '[data-testid="sens-summary-bar"]').text
        assert "12/12" in summary_energy, f"Expected 12/12 strict in energy_min sweep: {summary_energy}"

        # Click directly in the middle of #sens-mouse-zone to focus a food
        driver.execute_script("""
            const z = document.getElementById('sens-mouse-zone');
            const r = z.getBoundingClientRect();
            const cx = r.left + r.width * 0.5;
            const cy = r.top + r.height * 0.65;
            z.dispatchEvent(new MouseEvent('mousedown', { clientX: cx, clientY: cy, bubbles: true }));
            document.dispatchEvent(new MouseEvent('mouseup', { clientX: cx, clientY: cy, bubbles: true }));
            z.dispatchEvent(new MouseEvent('click', { clientX: cx, clientY: cy, bubbles: true, detail: 1 }));
        """)
        time.sleep(0.3)
        focus_wrap = driver.find_element(By.CSS_SELECTOR, '[data-testid="sens-focus-wrap"]')
        assert focus_wrap.is_displayed(), "Clicking chart band did not open focus chart"

        energy_sens_shot = ARTIFACTS / "screenshot_sensitivity_energy.png"
        driver.save_screenshot(str(energy_sens_shot))

        # 3. Switch to Weight + 100% mode -> verify 100% Y-ticks and water toggle works
        driver.find_element(By.CSS_SELECTOR, '[data-testid="sens-y-weight"]').click()
        driver.find_element(By.CSS_SELECTOR, '[data-testid="sens-m-norm"]').click()
        time.sleep(0.3)
        svg_text_norm = driver.find_element(By.CSS_SELECTOR, '[data-testid="sens-svg"]').text
        assert "100%" in svg_text_norm and "€" not in svg_text_norm, f"Expected % Y-ticks in 100% mode: {svg_text_norm}"
        driver.find_element(By.CSS_SELECTOR, '[data-testid="sens-y-cost"]').click()
        driver.find_element(By.CSS_SELECTOR, '[data-testid="sens-m-abs"]').click()

        # 4. Sweep epa_dha_min 0.15..0.45 -> verify decimal X-ticks
        res_epa = driver.execute_script("return window.NutritionOpt.runSensitivity('epa_dha_min', { from: 0.15, to: 0.45, steps: 6, updateUI: true });")
        assert res_epa["strictCount"] == 7, f"Expected 7/7 strict for epa_dha_min sweep: {res_epa}"
        svg_epa_text = driver.find_element(By.CSS_SELECTOR, '[data-testid="sens-svg"]').text
        assert "0.15" in svg_epa_text and "0.45" in svg_epa_text, f"Decimal X-ticks missing for epa_dha_min: {svg_epa_text}"

        # 5. Sweep ratio:fat_percent_max 25..40 -> verify ratio sweep runs cleanly
        res_ratio = driver.execute_script("return window.NutritionOpt.runSensitivity('ratio:fat_percent_max', { from: 25, to: 40, steps: 6, updateUI: false });")
        assert res_ratio["totalCount"] == 7 and res_ratio["results"][-1]["strictFeasible"] is True, f"Ratio sweep unexpected: {res_ratio}"

        # 6. Sweep uric_acid_max 350..550 -> verify honest relaxation flagging on too-strict low limit + wheel zoom
        driver.execute_script("""
            document.getElementById('sens-constraint').value = 'uric_acid_max';
            document.getElementById('sens-from').value = '350';
            document.getElementById('sens-to').value = '550';
            document.getElementById('sens-steps').value = '10';
            window.runSensitivityAnalysis();
        """)
        time.sleep(0.9)
        summary_uric = driver.find_element(By.CSS_SELECTOR, '[data-testid="sens-summary-bar"]').text
        assert "11/11" not in summary_uric, f"350 mg uric should flag violations: {summary_uric}"
        inspector_uric = driver.find_element(By.CSS_SELECTOR, '[data-testid="sens-inspector"]').text
        assert "gelockert" in inspector_uric, f"Expected relaxation notice in inspector: {inspector_uric}"

        # Wheel zoom test + zoom reset
        driver.execute_script("""
            const z = document.getElementById('sens-mouse-zone');
            const r = z.getBoundingClientRect();
            for (let i = 0; i < 4; i++) {
                z.dispatchEvent(new WheelEvent('wheel', { deltaY: -120, clientX: r.left + r.width * 0.7, bubbles: true, cancelable: true }));
            }
        """)
        time.sleep(0.3)
        zoom_reset_btn = driver.find_element(By.CSS_SELECTOR, '[data-testid="btn-sens-zoom-reset"]')
        assert zoom_reset_btn.is_displayed(), "Zoom reset button did not appear after wheel zoom"
        uric_sens_shot = ARTIFACTS / "screenshot_sensitivity_uric.png"
        driver.save_screenshot(str(uric_sens_shot))
        zoom_reset_btn.click()
        time.sleep(0.2)

        # Close sensitivity modal
        driver.find_element(By.CSS_SELECTOR, '#modal-sensitivity .modal-close').click()
        time.sleep(0.2)

        # Test Share URL round-trip into clean localStorage session (fresh navigation via about:blank)
        share_url = driver.execute_script("return window.NutritionOpt.exportShareURL();")
        assert "#plan=" in share_url, f"Missing #plan= in share URL: {share_url}"
        driver.execute_script("localStorage.clear();")
        driver.get("about:blank")
        time.sleep(0.2)
        driver.get(share_url)
        time.sleep(1.5)
        share_status = driver.find_element(By.CSS_SELECTOR, '[data-testid="result-status"]').text
        assert "✅" in share_status, f"Share URL reload failed status: {share_status}"
        share_foods = driver.find_element(By.CSS_SELECTOR, '[data-testid="result-foods"]').text
        assert "Vantastic Minced Soy" in share_foods, "Share URL did not restore Plan A"

        # Check final console logs on V2 before checking v1 backup
        # Test Bulk Enable All / Except Supplements + Undo / Redo on Foods tab
        driver.find_element(By.CSS_SELECTOR, '[data-testid="tab-foods"]').click()
        time.sleep(0.2)
        before_enabled = driver.execute_script("return window.NutritionOpt.getState().foods.filter(f => f.enabled).length;")
        driver.find_element(By.CSS_SELECTOR, '[data-testid="btn-foods-enable-all"]').click()
        time.sleep(0.2)
        all_enabled = driver.execute_script("return window.NutritionOpt.getState().foods.filter(f => f.enabled).length;")
        assert all_enabled == 165, f"Expected 165 enabled after enable-all, got {all_enabled}"

        driver.find_element(By.CSS_SELECTOR, '[data-testid="btn-foods-undo"]').click()
        time.sleep(0.2)
        after_undo = driver.execute_script("return window.NutritionOpt.getState().foods.filter(f => f.enabled).length;")
        assert after_undo == before_enabled, f"Undo failed: expected {before_enabled}, got {after_undo}"

        driver.find_element(By.CSS_SELECTOR, '[data-testid="btn-foods-redo"]').click()
        time.sleep(0.2)
        after_redo = driver.execute_script("return window.NutritionOpt.getState().foods.filter(f => f.enabled).length;")
        assert after_redo == 165, f"Redo failed: expected 165, got {after_redo}"

        driver.find_element(By.CSS_SELECTOR, '[data-testid="btn-foods-enable-wholefoods"]').click()
        time.sleep(0.2)
        whole_enabled = driver.execute_script("return window.NutritionOpt.getState().foods.filter(f => f.enabled).length;")
        assert 150 <= whole_enabled < 165, f"Expected supplements disabled (<165), got {whole_enabled}"

        driver.find_element(By.CSS_SELECTOR, '[data-testid="btn-foods-undo"]').click()
        time.sleep(0.2)
        restored_all = driver.execute_script("return window.NutritionOpt.getState().foods.filter(f => f.enabled).length;")
        assert restored_all == 165, f"Undo after wholefoods failed: got {restored_all}"

        severe_after = [l for l in driver.get_log("browser") if l["level"] == "SEVERE"]
        assert not severe_after, f"JS SEVERE errors during E2E: {severe_after}"

        # Test v1 Backup route with populated localStorage from V2
        v1_url = f"http://127.0.0.1:{port}/v1/index.html"
        driver.get(v1_url)
        time.sleep(1.5)
        v1_logs = [
            l for l in driver.get_log("browser")
            if l["level"] == "SEVERE" and "favicon.ico" not in l["message"]
        ]
        assert not v1_logs, f"JS SEVERE errors in v1 backup: {v1_logs}"

        driver.find_element(By.CSS_SELECTOR, '#tab-nav .tab-btn[data-tab="results"]').click()
        time.sleep(0.3)
        driver.find_element(By.ID, "btn-optimize").click()
        time.sleep(1.0)
        v1_status = driver.find_element(By.ID, "result-status").text
        assert "✅" in v1_status or "⚠️" in v1_status or "Lösung" in v1_status, f"v1 backup solve failed: {v1_status}"
        v1_after = [
            l for l in driver.get_log("browser")
            if l["level"] == "SEVERE" and "favicon.ico" not in l["message"]
        ]
        assert not v1_after, f"JS SEVERE errors during v1 optimize: {v1_after}"

        print("BROWSER E2E PASSED:",
              "foods=", foods_count,
              "tier_rows=", len(rows),
              "v1_status=", v1_status,
              "ui_shot=", ui_shot,
              "tiers_shot=", tiers_shot)
    finally:
        driver.quit()
        httpd.shutdown()


if __name__ == "__main__":
    main()
