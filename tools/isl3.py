import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append('ERR '+str(e)[:500])); pg.on('console', lambda m: logs.append(m.type+' '+m.text[:300]) if m.type in ('error','warning') and 'GL Driver' not in m.text else None)
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(16000)
        print(logs[:8])
        await pg.evaluate("document.getElementById('bStart').click()"); await pg.wait_for_timeout(800)
        await pg.evaluate("__game.WX.day=0.3")
        print(await pg.evaluate("JSON.stringify({chi:document.querySelector('#ptag')?.textContent, n:__game.G().GLR.idx.length, r:__game.G().world.N})"))
        for n,(x,y,z) in {'barro':(-10.0,0,16.0),'agua':(1.8,0,-16.0)}.items():
            await pg.evaluate(f"(()=>{{const g=__game,h=g.hero;h.x={x};h.z={z};h.y=10;h.vy=0;g.cam.tx=h.x;g.cam.tz=h.z}})()")
            await pg.wait_for_timeout(5000); await pg.screenshot(path=f'/home/claude/tools/i_{n}.png')
            await pg.evaluate("(()=>{const c=__game.cam;c.zoom=0.55;c.dist=c.distT*0.55})()"); await pg.wait_for_timeout(2500); await pg.screenshot(path=f'/home/claude/tools/i_{n}_c.png')
            await pg.evaluate("(()=>{const c=__game.cam;c.zoom=1.2;c.dist=c.distT})()")
        await pg.evaluate("(()=>{const h=__game.hero;h.x=0.4;h.z=1.2;h.y=6;h.vy=0;h.gliding=true})()")
        print(logs[:8]); await b.close()
asyncio.run(main())
