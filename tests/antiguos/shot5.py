import asyncio,sys
from playwright.async_api import async_playwright
url=sys.argv[1]; out=sys.argv[2]; wait=int(sys.argv[3]) if len(sys.argv)>3 else 6000
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append('PAGEERR '+str(e)[:400])); pg.on('console', lambda m: logs.append(m.type+' '+m.text[:300]) if m.type in ('error','warning') else None)
        await pg.goto(url); await pg.wait_for_timeout(wait)
        print(await pg.evaluate("String(window.__ok)"))
        for l in logs[:15]: print(l)
        await pg.screenshot(path=out)
        await b.close()
asyncio.run(main())
