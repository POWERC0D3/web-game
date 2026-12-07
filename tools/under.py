import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('console', lambda m: logs.append(m.text[:200]) if m.type in ('warning','error') and 'GPU stall' not in m.text and 'swatches' not in m.text else None)
        await pg.add_init_script("localStorage.setItem('isla-gfx2', JSON.stringify({radius:99}))")
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        await pg.evaluate("document.getElementById('start').style.display='none'")
        # look from below/side: put hero far below and camera low
        await pg.evaluate("(()=>{const g=__game;g.hero.x=2;g.hero.z=14;g.hero.y=-3.5;g.hero.ground=true;g.cam.tx=0;g.cam.tz=6;g.cam.ty=-1.5;g.cam.yaw=g.cam.yawT=0;g.cam.pitchT=g.cam.pitch=0.25;g.cam.distT=g.cam.dist=16;})()")
        await pg.wait_for_timeout(5000)
        await pg.screenshot(path='/home/claude/tools/under.png')
        print(logs[:5]); await b.close()
asyncio.run(main())
