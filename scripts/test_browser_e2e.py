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

        # Test Preset Plan A @ 1800 kcal via Agent API + UI render
        driver.execute_script("""
            document.querySelector('[data-testid="tab-results"]').click();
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

        # Test Stufen & Rotation tab
        driver.find_element(By.CSS_SELECTOR, '[data-testid="tab-tiers"]').click()
        time.sleep(0.4)
        rows = driver.find_elements(By.CSS_SELECTOR, 'tr[data-testid^="tier-row-"]')
        assert len(rows) == 16, f"Expected 16 tier rows, got {len(rows)}"
        driver.execute_script("toggleTierDetails(1800);")
        time.sleep(0.3)
        detail_el = driver.find_element(By.ID, "tier-detail-1800")
        assert detail_el.is_displayed(), "1800 kcal detail drawer did not open"

        tiers_shot = ARTIFACTS / "screenshot_nutritionopt_v2_tiers.png"
        driver.save_screenshot(str(tiers_shot))

        # Test Vegan toggle inside Tiers tab & Vegan Preset solve
        driver.find_element(By.CSS_SELECTOR, '[data-testid="btn-tier-diet-vegan"]').click()
        time.sleep(0.3)
        vegan_rows = driver.find_elements(By.CSS_SELECTOR, 'tr[data-testid^="tier-row-"]')
        assert len(vegan_rows) == 16, f"Expected 16 vegan tier rows, got {len(vegan_rows)}"
        assert "Prüfen" not in driver.find_element(By.CSS_SELECTOR, '[data-testid="tiers-content"]').text
        driver.execute_script("toggleTierDetails(1800);")
        time.sleep(0.3)
        vegan_tiers_shot = ARTIFACTS / "screenshot_nutritionopt_v2_vegan_tiers.png"
        driver.save_screenshot(str(vegan_tiers_shot))

        driver.execute_script("""
            document.querySelector('[data-testid="tab-results"]').click();
            window.NutritionOpt.applyPreset('veganA', 1800);
            window.NutritionOpt.solve({ updateUI: true });
        """)
        time.sleep(0.8)
        vegan_status = driver.find_element(By.CSS_SELECTOR, '[data-testid="result-status"]').text
        assert "✅" in vegan_status, f"Vegan A solve failed: {vegan_status}"
        vegan_foods = driver.find_element(By.CSS_SELECTOR, '[data-testid="result-foods"]').text
        assert "Weizengluten" in vegan_foods and "Reisprotein" in vegan_foods, f"Vegan proteins missing in UI: {vegan_foods}"
        vegan_res = driver.execute_script("return window.NutritionOpt.getLastResult();")
        assert vegan_res and vegan_res["allHardMet"] is True, f"Vegan hard constraints not met: {vegan_res}"

        # Restore Plan A before Share URL check
        driver.execute_script("""
            window.NutritionOpt.applyPreset('planA', 1800);
            window.NutritionOpt.solve({ updateUI: true });
        """)
        time.sleep(0.5)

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
