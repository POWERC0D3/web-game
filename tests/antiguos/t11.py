import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append('ERR '+str(e)[:500]))
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        for n,(x,y,z,yaw,zm) in {'fA':(0.2,-1.2,7.2,0.25,1.1)}.items():
            for k in range(30):
                await pg.evaluate(f"(()=>{{const g=__game,h=g.hero;h.x={x};h.z={z};h.y={y};h.vx=h.vz=h.vy=0;g.cam.yaw=g.cam.yawT={yaw};g.cam.zoom={zm};g.cam.dist=g.cam.distT*{zm};g.WX.day=0.3}})()")
                await pg.wait_for_timeout(200)
            await pg.screenshot(path=f'/home/claude/tools/t11_{n}.png')
        print(logs[:8]); await b.close()
asyncio.run(main())
