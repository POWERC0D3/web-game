import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1100,'height':700})
        logs=[]; pg.on('pageerror', lambda e: logs.append('ERR '+str(e)[:400])); pg.on('console', lambda m: logs.append(m.text[:300]) if m.type=='error' and '404' not in m.text else None)
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(18000)
        await pg.evaluate("document.getElementById('bStart').click()"); await pg.wait_for_timeout(1500)
        await pg.keyboard.press('KeyH'); await pg.wait_for_timeout(2500); await pg.screenshot(path='/home/claude/tools/ch_menu.png')
        await pg.keyboard.press('KeyH'); await pg.wait_for_timeout(500)
        for i in range(6):
            await pg.evaluate(f"(()=>{{const c=__game.cam;c.zoom=0.55;c.dist=c.distT*0.55;__game.hero.face=0.5;__game.setChar({i},true)}})()")
            await pg.wait_for_timeout(2500); await pg.screenshot(path=f'/home/claude/tools/ch_{i}.png')
        print(logs[:6]); await b.close()
asyncio.run(main())
