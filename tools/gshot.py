import asyncio,sys,json
from playwright.async_api import async_playwright
# usage: gshot.py name x,z,yaw;x,z,yaw ...
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append('PAGEERR '+str(e)[:600])); pg.on('console', lambda m: logs.append(m.type+' '+m.text[:400]) if m.type in ('error','warning') else None)
        await pg.goto('http://localhost:8765/game.html'); await pg.wait_for_timeout(10000)
        for k in range(30):
            ok=await pg.evaluate("String(globalThis.__ok)")
            if ok!='undefined': break
            await pg.wait_for_timeout(3000)
        print(ok[:1500])
        for l in logs[:10]: print(l)
        await pg.evaluate("document.getElementById('start')&&(document.getElementById('start').style.display='none')")
        for n,spec in enumerate(sys.argv[2].split(';')):
            x,z,yaw,*rest=[float(v) for v in spec.split(',')]
            view=int(rest[0]) if rest else 0
            await pg.evaluate(f"(()=>{{const g=__game;g.hero.x={x};g.hero.z={z};g.cam.tx={x};g.cam.tz={z};g.cam.yaw=g.cam.yawT={yaw};const V=[[0.86,8.5],[1.15,9.5],[0.66,8.2]][{view}];g.cam.pitch=g.cam.pitchT=V[0];g.cam.dist=g.cam.distT=V[1];g.cam.view={view}}})()")
            await pg.wait_for_timeout(4000)
            await pg.screenshot(path=f'/home/claude/tools/{sys.argv[1]}_{n}.png')
        print(await pg.evaluate("document.getElementById('stats').textContent"))
        for l in logs[:10]: print(l)
        await b.close()
asyncio.run(main())
