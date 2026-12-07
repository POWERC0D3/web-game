import asyncio,sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append('PAGEERR '+str(e)[:500])); pg.on('console', lambda m: logs.append(m.type+' '+m.text[:300]) if m.type in ('error','warning') else None)
        await pg.route('**/fonts.googleapis.com/**', lambda r: r.abort()); await pg.route('**/favicon.ico', lambda r: r.abort())
        scene=sys.argv[1]; times=[float(x) for x in sys.argv[2].split(',')]
        await pg.goto('http://localhost:8765/demo.html?s='+scene); await pg.wait_for_timeout(12000)
        for k in range(20):
            ok=await pg.evaluate("String(globalThis.__ok)")
            if ok!='undefined': break
            await pg.wait_for_timeout(3000)
        print(ok)
        for l in logs[:12]: print(l)
        print(await pg.evaluate("document.getElementById('load')?document.getElementById('load').textContent:'loaded'"))
        for t in times:
            await pg.evaluate(f"__demo.setT({t})"); await pg.wait_for_timeout(2500)
            await pg.screenshot(path=f'/home/claude/tools/{scene}_{t}.png')
        print(await pg.evaluate("document.getElementById('stats').textContent"))
        for l in logs[:12]: print(l)
        await b.close()
asyncio.run(main())
