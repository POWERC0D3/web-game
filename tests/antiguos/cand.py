import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append(str(e)[:300])); pg.on('console', lambda m: logs.append(m.text[:200]) if m.type=='error' and '404' not in m.text else None)
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        print(await pg.evaluate("document.getElementById('bStart').textContent"))
        await pg.evaluate("document.getElementById('bStart').click()")
        await pg.evaluate("(()=>{const h=__game.hero,c=__game.cam;h.x=0.6;h.z=1.0;h.face=0.4;c.yaw=c.yawT=0; c.dist=c.distT=3.2})()")
        await pg.wait_for_timeout(2500)
        await pg.screenshot(path='/home/claude/tools/cand.png')
        await pg.evaluate("(()=>{const c=__game.cam; c.dist=c.distT=9.6})()")
        await pg.mouse.move(480,300); await pg.mouse.down(); await pg.wait_for_timeout(250)
        await pg.screenshot(path='/home/claude/tools/ch1.png'); await pg.wait_for_timeout(500)
        await pg.screenshot(path='/home/claude/tools/ch2.png'); await pg.mouse.up(); await pg.wait_for_timeout(120)
        await pg.screenshot(path='/home/claude/tools/lunge.png')
        print(logs[:5]); await b.close()
asyncio.run(main())
