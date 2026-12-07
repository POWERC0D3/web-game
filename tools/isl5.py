import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append('ERR '+str(e)[:500]))
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(16000)
        await pg.evaluate("document.getElementById('bStart').click()"); await pg.wait_for_timeout(800)
        await pg.evaluate("__game.WX.day=0.3")
        for n,(x,z,yaw) in {'agua':(3.2,-18.0,0.4),'barro':(-10.2,16.6,0.2)}.items():
            await pg.evaluate(f"(()=>{{const g=__game,h=g.hero;h.x={x};h.z={z};h.y=1.5;h.vy=0;h.vx=h.vz=0;g.cam.tx=h.x;g.cam.tz=h.z;g.cam.yaw=g.cam.yawT={yaw};g.cam.zoom=0.62;g.cam.dist=g.cam.distT*0.62}})()")
            await pg.wait_for_timeout(7000); await pg.screenshot(path=f'/home/claude/tools/k_{n}.png')
        await pg.evaluate("(()=>{const g=__game,h=g.hero;h.x=0.4;h.z=1.2;h.y=4;h.vy=0;g.cam.yaw=g.cam.yawT=2.6;g.cam.zoom=0.5;g.cam.dist=g.cam.distT*0.5})()")
        await pg.keyboard.down('Space'); await pg.wait_for_timeout(900); await pg.screenshot(path='/home/claude/tools/k_gl.png'); await pg.keyboard.up('Space')
        await pg.evaluate("(()=>{const g=__game,h=g.hero;h.y=4;h.vy=0;g.cam.yaw=g.cam.yawT=0.0})()")
        await pg.keyboard.down('Space'); await pg.wait_for_timeout(900); await pg.screenshot(path='/home/claude/tools/k_gl2.png'); await pg.keyboard.up('Space')
        print(logs[:8]); await b.close()
asyncio.run(main())
