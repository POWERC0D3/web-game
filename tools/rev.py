import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append(str(e)[:400])); pg.on('console', lambda m: logs.append(m.type+' '+m.text[:300]) if m.type in ('error','warning') and '404' not in m.text and 'GL Driver' not in m.text else None)
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        await pg.evaluate("document.getElementById('bStart').click()")
        await pg.wait_for_timeout(3000); await pg.screenshot(path='/home/claude/tools/rev0.png')
        await pg.evaluate("(()=>{const h=__game.hero;h.x=4.5;h.z=-2})()")
        await pg.wait_for_timeout(1200); await pg.screenshot(path='/home/claude/tools/rev1.png')
        await pg.wait_for_timeout(12000); await pg.screenshot(path='/home/claude/tools/rev2.png')
        print(logs[:6]); await b.close()
asyncio.run(main())
