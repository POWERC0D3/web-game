import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append(str(e)[:200])); pg.on('console', lambda m: logs.append(m.text[:200]) if m.type=='error' and '404' not in m.text else None)
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        await pg.evaluate("document.getElementById('bStart').click()")
        await pg.evaluate("(()=>{const h=__game.hero,c=__game.cam;h.x=0.6;h.z=1.0;h.face=Math.PI;c.yaw=c.yawT=0})()")
        await pg.mouse.move(480,300); await pg.mouse.down(button='right'); await pg.wait_for_timeout(2500)
        await pg.screenshot(path='/home/claude/tools/vortex.png'); await pg.mouse.up(button='right')
        await pg.wait_for_timeout(1500)
        await pg.mouse.down(); await pg.wait_for_timeout(150); await pg.mouse.up(); await pg.wait_for_timeout(250)
        await pg.screenshot(path='/home/claude/tools/slash.png')
        print(logs[:5]); await b.close()
asyncio.run(main())
