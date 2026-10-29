import os
import asyncio
from playwright.async_api import async_playwright
import html

files_to_include = [
    "index.html",
    "style.css",
    "foods_a.js",
    "foods_b.js",
    "foods_c.js",
    "foods_d.js",
    "data.js",
    "initial_state.js",
    "app.js",
    "solver_logic.js"
]

async def generate_pdf():
    html_content = """
    <!DOCTYPE html>
    <html lang="de">
    <head>
        <meta charset="UTF-8">
        <title>Source Code - nutropt.netlify.app</title>
        <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github.min.css">
        <script src="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/highlight.min.js"></script>
        <script>hljs.highlightAll();</script>
        <style>
            body { font-family: sans-serif; margin: 20px; }
            h2 { color: #333; margin-top: 40px; border-bottom: 2px solid #ccc; padding-bottom: 5px; page-break-after: avoid; }
            pre { margin: 0; page-break-inside: avoid; }
            code { font-family: 'Consolas', monospace; font-size: 11px; white-space: pre-wrap; word-wrap: break-word; }
            .file-container { margin-bottom: 30px; }
        </style>
    </head>
    <body>
        <h1>Source Code: nutropt.netlify.app</h1>
    """

    for file_name in files_to_include:
        if os.path.exists(file_name):
            with open(file_name, 'r', encoding='utf-8') as f:
                content = f.read()
            
            ext = file_name.split('.')[-1]
            lang_class = ""
            if ext == "js":
                lang_class = "language-javascript"
            elif ext == "css":
                lang_class = "language-css"
            elif ext == "html":
                lang_class = "language-html"

            escaped_content = html.escape(content)
            
            html_content += f"""
            <div class="file-container">
                <h2>{file_name}</h2>
                <pre><code class="{lang_class}">{escaped_content}</code></pre>
            </div>
            """
        else:
            print(f"File {file_name} not found.")

    html_content += """
    </body>
    </html>
    """

    temp_html = "temp_code.html"
    with open(temp_html, 'w', encoding='utf-8') as f:
        f.write(html_content)
    
    print("Generating PDF with Playwright...")
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        page = await browser.new_page()
        file_url = f"file:///{os.path.abspath(temp_html).replace(chr(92), '/')}"
        await page.goto(file_url, wait_until="networkidle")
        
        # Give highlight.js a moment to render
        await page.wait_for_timeout(1000)
        
        output_pdf = "nutropt_source_code.pdf"
        await page.pdf(
            path=output_pdf,
            format="A4",
            margin={"top": "20mm", "bottom": "20mm", "left": "15mm", "right": "15mm"},
            print_background=True
        )
        await browser.close()
    
    # Cleanup temp HTML
    if os.path.exists(temp_html):
        os.remove(temp_html)
    print(f"Successfully generated {output_pdf}")

if __name__ == "__main__":
    asyncio.run(generate_pdf())
