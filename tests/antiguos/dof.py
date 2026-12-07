import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append(str(e)[:300])); pg.on('console', lambda m: logs.append(m.text[:300]) if m.type=='error' and '404' not in m.text else None)
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        await pg.evaluate("document.getElementById('bStart').click()")
        await pg.evaluate("(()=>{const h=__game.hero;h.x=7.2;h.z=1.0;__game.cam.yaw=__game.cam.yawT=-1.2;__game.WX.day=0.3})()")
        for z in [0.55,1.2,1.5]:
            await pg.evaluate(f"(()=>{{const c=__game.cam;c.zoom={z};c.dist=c.distT*{z}}})()")
            await pg.wait_for_timeout(3500); await pg.screenshot(path=f'/home/claude/tools/dof_{z}.png')
        await pg.evaluate("(()=>{const c=__game.cam;c.zoom=1.2;c.dist=c.distT*1.2;const h=__game.hero;h.x=0.6;h.z=1.2})()")
        await pg.wait_for_timeout(2500)
        await pg.keyboard.down('ControlLeft'); await pg.wait_for_timeout(300); await pg.keyboard.up('ControlLeft'); await pg.wait_for_timeout(200)
        print(await pg.evaluate("JSON.stringify({roll:__game.hero.roll,vx:__game.hero.vx,vz:__game.hero.vz})"))
        await pg.screenshot(path='/home/claude/tools/roll.png')
        print(logs[:5]); await b.close()
asyncio.run(main())
