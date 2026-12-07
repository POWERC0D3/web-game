import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append(str(e)[:300])); pg.on('console', lambda m: logs.append(m.text[:300]) if m.type=='error' and '404' not in m.text else None)
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        await pg.evaluate("document.getElementById('bStart').click()")
        await pg.evaluate("(()=>{const h=__game.hero;h.x=0.6;h.z=1.6;h.face=Math.PI;__game.cam.yaw=__game.cam.yawT=0;__game.WX.day=0.3})()")
        await pg.wait_for_timeout(3000)
        await pg.evaluate("__game.hollowStart()"); await pg.evaluate("__game.HOL.t=0.4"); await pg.wait_for_timeout(1200)
        await pg.screenshot(path='/home/claude/tools/hol1.png')
        await pg.evaluate("__game.HOL.t=3.2"); await pg.wait_for_timeout(2500)
        await pg.screenshot(path='/home/claude/tools/hol2.png')
        print(await pg.evaluate("JSON.stringify({on:__game.HOL.on,f3:__game.HOL.f3,f3d:__game.HOL.f3d})"))
        print(logs[:5]); await b.close()
asyncio.run(main())
