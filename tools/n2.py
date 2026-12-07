import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1100,'height':560})
        logs=[]; pg.on('pageerror', lambda e: logs.append('ERR '+str(e)[:400]))
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        await pg.evaluate("document.getElementById('bStart').click()"); await pg.wait_for_timeout(1000)
        await pg.evaluate("__game.WX.day=0.3"); await pg.wait_for_timeout(1500); await pg.screenshot(path='/home/claude/tools/n2_day.png')
        await pg.keyboard.press('KeyG'); await pg.wait_for_timeout(1500); await pg.screenshot(path='/home/claude/tools/n2_g.png')
        print(await pg.evaluate("[...document.querySelectorAll('#inv, #inv *')].filter(e=>e.offsetWidth-e.clientWidth>2&&getComputedStyle(e).overflowY!='visible').map(e=>e.id||e.className)"))
        await pg.keyboard.press('KeyH'); await pg.wait_for_timeout(1500); await pg.screenshot(path='/home/claude/tools/n2_h.png')
        print(logs[:6]); await b.close()
asyncio.run(main())
