import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append('ERR '+str(e)[:500]))
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        async def go(n,x,z,yaw,zm,day,pitch=None):
            js=f"(()=>{{const g=__game,h=g.hero;h.x={x};h.z={z};h.y=0.6;h.vx=h.vz=h.vy=0;g.cam.tx=h.x;g.cam.tz=h.z;g.cam.yaw=g.cam.yawT={yaw};g.cam.zoom={zm};g.cam.dist=g.cam.distT*{zm};g.WX.day={day};"+(f"g.cam.pitch=g.cam.pitchT={pitch};" if pitch else "")+"})()"
            await pg.evaluate(js); await pg.wait_for_timeout(6000); await pg.screenshot(path=f'/home/claude/tools/t10_{n}.png')
        await go('fall',-0.6,4.2,3.4,1.0,0.3)
        await go('fall2',1.2,4.6,4.2,1.2,0.3)
        await go('pond',-5.6,0.2,5.2,0.85,0.3)
        await go('ped',3.6,-0.8,0.0,0.6,0.3)
        print(logs[:8]); await b.close()
asyncio.run(main())
