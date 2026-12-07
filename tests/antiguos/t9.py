import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append('ERR '+str(e)[:500]))
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        for n,(x,z,yaw) in {'a':(-4.4,-3.0,0.6),'b':(1.2,3.4,0.3)}.items():
            await pg.evaluate(f"(()=>{{const g=__game,h=g.hero;h.x={x};h.z={z};h.y=0.6;h.vx=h.vz=0;g.cam.tx=h.x;g.cam.tz=h.z;g.cam.yaw=g.cam.yawT={yaw};g.cam.zoom=0.8;g.cam.dist=g.cam.distT*0.8;g.WX.day=0.8}})()")
            await pg.wait_for_timeout(6000); await pg.screenshot(path=f'/home/claude/tools/t9_{n}.png')
        print(logs[:8]); await b.close()
asyncio.run(main())
