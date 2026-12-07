import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1100,'height':700})
        logs=[]; pg.on('pageerror', lambda e: logs.append(str(e)[:300])); pg.on('console', lambda m: logs.append(m.text[:300]) if m.type=='error' and '404' not in m.text else None)
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(16000)
        await pg.evaluate("document.getElementById('bStart').click()")
        await pg.wait_for_timeout(1000)
        await pg.keyboard.press('KeyP'); await pg.wait_for_timeout(1500); await pg.screenshot(path='/home/claude/tools/a_admin.png')
        await pg.keyboard.press('KeyP'); await pg.keyboard.press('KeyO'); await pg.wait_for_timeout(1500); await pg.screenshot(path='/home/claude/tools/a_set.png')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
        await pg.evaluate("(()=>{__game.WX.day=0.8;__game.G().nightWas=1;const h=__game.hero;h.x=0.6;h.z=1.6})()")
        await pg.wait_for_timeout(4000); await pg.screenshot(path='/home/claude/tools/a_night.png')
        await pg.evaluate("(()=>{__game.WX.day=0.3;const c=__game.cam;c.zoom=1.5;c.dist=c.distT*1.5})()")
        await pg.mouse.move(550,350); await pg.mouse.wheel(0,100); await pg.wait_for_timeout(1000)
        await pg.evaluate("(()=>{})()")
        await pg.wait_for_timeout(20000)
        await pg.mouse.move(200,300); await pg.wait_for_timeout(3000)
        await pg.screenshot(path='/home/claude/tools/a_map.png')
        print(logs[:6]); await b.close()
asyncio.run(main())
