import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append(str(e)[:300])); pg.on('console', lambda m: logs.append(m.text[:300]) if m.type=='error' and '404' not in m.text else None)
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        await pg.evaluate("document.getElementById('bStart').click()")
        await pg.evaluate("(()=>{const h=__game.hero;h.x=0.6;h.z=1.6;__game.WX.day=0.3;const c=__game.cam;c.zoom=0.3;c.dist=c.distT*0.3})()")
        await pg.wait_for_timeout(4000); await pg.screenshot(path='/home/claude/tools/blur.png')
        await pg.evaluate("(()=>{const c=__game.cam;c.zoom=1.5;c.dist=c.distT*1.5})()")
        await pg.mouse.move(480,300); await pg.mouse.wheel(0,100); await pg.wait_for_timeout(3000)
        await pg.screenshot(path='/home/claude/tools/map.png')
        print(logs[:5]); await b.close()
asyncio.run(main())
