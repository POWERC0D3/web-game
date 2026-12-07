import asyncio,sys
from playwright.async_api import async_playwright
async def main():
    tag=sys.argv[1]
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append('ERR '+str(e)[:500]))
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(16000)
        shots=[('day',0.3,0.0,0.75),('day2',0.3,2.4,0.75),('night',0.75,0.0,0.75),('dead',0.75,None,0.75)]
        for n,day,yaw,zm in shots:
            if n=='dead': await pg.evaluate("(()=>{const g=__game,h=g.hero;h.x=-5.0;h.z=-3.6;h.y=0.5;g.cam.tx=h.x;g.cam.tz=h.z;g.cam.yaw=g.cam.yawT=0.8})()")
            else: await pg.evaluate(f"(()=>{{const g=__game,h=g.hero;h.x=-3.2;h.z=-0.6;h.y=0.5;h.vx=h.vz=0;g.cam.tx=h.x;g.cam.tz=h.z;g.cam.yaw=g.cam.yawT={yaw};g.cam.zoom={zm};g.cam.dist=g.cam.distT*{zm}}})()")
            await pg.evaluate(f"__game.WX.day={day}"); await pg.wait_for_timeout(5000); await pg.screenshot(path=f'/home/claude/tools/c{tag}_{n}.png')
        print(logs[:8]); await b.close()
asyncio.run(main())
