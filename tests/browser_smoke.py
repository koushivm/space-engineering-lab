"""Optional UI checks. Run node tools/build.js first, then python tests/browser_smoke.py."""
from pathlib import Path
import json
import os
import tempfile

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
IDS = ["orbit-transfer", "cubesat-power", "pass-link", "rover-route",
       "formation-flight", "wheel-slew", "thermal-orbit", "lagrange-map", "transit-photometry", "telescope-optics"]


def check_ui(page, tmp):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(6000)
    page.goto((ROOT / "index.html").as_uri())
    for width in (1440, 915, 390, 320):
        page.set_viewport_size({"width": width, "height": 940})
        for i, slug in enumerate(IDS):
            page.locator("nav a").nth(i).click()
            expect(page.locator("nav [aria-current]")).to_have_attribute("href", "#" + slug)
            expect(page.locator(".metric")).to_have_count(4)
            assert page.evaluate("document.body.scrollWidth <= window.innerWidth")
            for preset in [1, 2, 0]:
                page.locator("#preset").select_option(index=preset)
                expect(page.locator("#error")).to_be_hidden()
                expect(page.locator("#plot")).to_be_visible()
            page.locator("#pin").click()
            page.locator("#preset").select_option(index=1)
            expect(page.locator("#comparison")).to_be_visible()
            expect(page.locator("#comparison p")).to_contain_text("→")
            page.locator("#clear").click()
            page.locator("#reset").click()
            expect(page.locator("#comparison")).to_be_hidden()
            assert page.locator("#plot").evaluate("""c => {
                const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data
                return pixels.some((x,i)=>i%4===3 && x>0)
            }""")
            page.locator("#method").click()
            expect(page.locator("#notes")).to_be_visible()
            page.locator("#close").click()
            page.locator("#play").click()
            expect(page.locator("#play")).to_have_attribute("aria-label", "Pause simulation")
            page.locator("#play").click()
            page.locator("#sample").press("Home")
            assert page.locator("#sample").input_value() == "0"
            if width == 1440:
                for action, ext in [("csv", "csv"), ("save", "json")]:
                    with page.expect_download() as pending:
                        page.locator("#" + action).click()
                    name = f"{slug}.{ext}"
                    assert pending.value.suggested_filename == name
                    pending.value.save_as(tmp / name)
                assert len((tmp / f"{slug}.csv").read_text().splitlines()) > 3
                case = json.loads((tmp / f"{slug}.json").read_text())
                assert case["project"] == slug
            print(width, slug, "passed")

    page.locator('nav a[href="#rover-route"]').click()
    page.locator("#field-gx").fill("36")
    page.locator("#field-gy").fill("23")
    expect(page.locator("#status")).to_contain_text("keep-out")
    expect(page.locator("#csv")).to_be_disabled()
    page.locator("#plot").click(position={"x": 10, "y": 15})
    expect(page.locator("#csv")).to_be_enabled()
    page.locator("#upload").set_input_files(tmp / "orbit-transfer.json")
    expect(page.locator("#field-start")).to_have_value("400")
    page.locator("#field-mass").fill("-2")
    expect(page.locator("#save")).to_be_disabled()
    expect(page.locator("#error")).to_be_visible()
    page.locator("#reset").click()
    expect(page.locator("#save")).to_be_enabled()
    page.locator("#upload").set_input_files(
        {"name": "bad.json", "mimeType": "application/json", "buffer": b"{}"}
    )
    expect(page.locator("#message")).to_contain_text("Cannot open case")
    for name in IDS + ["Space-Engineering-Lab"]:
        page.goto((ROOT / "dist" / (name + ".html")).as_uri())
        expect(page.locator(".metric")).to_have_count(4)
        expect(page.locator("nav a")).to_have_count(1 if name in IDS else len(IDS))
    page.goto((ROOT / "dist" / "CubeSat-Mission.html").as_uri())
    expect(page.locator("#status2")).to_have_text("Docked")
    page.locator("#b").click()
    expect(page.locator("#status2")).to_have_text("Panel open")
    expect(page.locator("#utc")).to_have_text("01:30:00")
    page.locator("#releaseA_s").fill("5400")
    expect(page.locator("#mission-csv")).to_be_disabled()
    page.locator("#mission-reset").click()
    expect(page.locator("#utc")).to_have_text("00:00:00")
    assert not errors, errors
    print("Case import, exports, controls and twelve offline packages passed.")


if __name__ == "__main__":
    with sync_playwright() as driver, tempfile.TemporaryDirectory() as folder:
        browser = driver.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or None)
        check_ui(browser.new_page(), Path(folder))
        browser.close()
