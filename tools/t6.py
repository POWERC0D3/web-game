import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append('ERR '+str(e)[:500]))
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(16000)
        print(logs[:5])
        async def go(n,x,z,yaw,zm,day,wait=6000):
            await pg.evaluate(f"(()=>{{const g=__game,h=g.hero;h.x={x};h.z={z};h.y=1.5;h.vx=h.vz=h.vy=0;g.cam.tx=h.x;g.cam.tz=h.z;g.cam.yaw=g.cam.yawT={yaw};g.cam.zoom={zm};g.cam.dist=g.cam.distT*{zm};g.WX.day={day}}})()")
            await pg.wait_for_timeout(wait); await pg.screenshot(path=f'/home/claude/tools/t6_{n}.png')
        await go('chap',-3.3,-0.4,0.0,0.8,0.3)
        await go('chap2',-2.2,-0.6,1.0,0.8,0.3)
        await go('chapn',-3.3,-0.4,0.0,0.8,0.75)
        await go('spawn',0.4,2.2,0.0,0.75,0.3)
        await go('bone',16.6,-6.2,0.4,0.75,0.3)
        await go('dead',-5.0,-3.6,0.8,0.75,0.8)
        await go('zoneH',-3.3,-3.0,0.0,1.0,0.3,2500)
        print(await pg.evaluate("document.getElementById('zonep').className+'|'+document.getElementById('zonep').textContent"))
        await pg.keyboard.press('KeyH'); await pg.wait_for_timeout(1500); await pg.screenshot(path='/home/claude/tools/t6_inv.png'); await pg.keyboard.press('KeyH'); await pg.wait_for_timeout(400)
        await pg.evaluate("(()=>{const h=__game.hero;h.x=0;h.z=2})()"); await pg.wait_for_timeout(500); await pg.keyboard.press('KeyG'); await pg.wait_for_timeout(500)
        print(await pg.evaluate("document.getElementById('toast').textContent"))
        await pg.keyboard.press('KeyO'); await pg.wait_for_timeout(800); await pg.screenshot(path='/home/claude/tools/t6_o.png')
        await pg.evaluate("document.querySelector('#menu [data-tab=ctl]').click()"); await pg.wait_for_timeout(400); await pg.screenshot(path='/home/claude/tools/t6_o2.png')
        await pg.keyboard.press('KeyO'); await pg.wait_for_timeout(400); await pg.keyboard.press('KeyP'); await pg.wait_for_timeout(800); await pg.screenshot(path='/home/claude/tools/t6_p.png')
        await pg.evaluate("document.querySelector('#admin [data-tab=tp]').click()"); await pg.wait_for_timeout(400); await pg.screenshot(path='/home/claude/tools/t6_p2.png')
        print(logs[:8]); await b.close()
asyncio.run(main())
