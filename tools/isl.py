import asyncio
from playwright.async_api import async_playwright
SP=[(-11.2,3.0,0.15-1.6+0.05),(9.8,-4.2,0.15-2.4+0.05),(2.6,9.6,0.15-3.0+0.05),(8.8,7.4,0.15-1.2+0.05),(-7.8,-8.3,0.15-2.0+0.05)]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':640,'height':400})
        logs=[]; pg.on('pageerror', lambda e: logs.append(str(e)[:200]))
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        await pg.evaluate("document.getElementById('start').style.display='none';__setDay(0.3)")
        for n,(x,z,y) in enumerate(SP):
            await pg.evaluate(f"(()=>{{const h=__game.hero,c=__game.cam;h.x={x-0.9};h.z={z+0.9};h.y={y};h.ground=true;h.vx=h.vz=h.vy=0;c.tx=h.x;c.tz=h.z;c.ty=h.y+0.35;c.yaw=c.yawT=0.5}})()")
            await pg.wait_for_timeout(3000); await pg.screenshot(path=f'/home/claude/tools/isl_{n}.png')
        print(logs[:3]); await b.close()
asyncio.run(main())
