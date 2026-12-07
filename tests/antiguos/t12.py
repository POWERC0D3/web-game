import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':800,'height':500})
        logs=[]; pg.on('pageerror', lambda e: logs.append('ERR '+str(e)[:500]))
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        await pg.evaluate("__game.WX.day=0.8"); await pg.wait_for_timeout(3000)
        await pg.evaluate("(()=>{const h=__game.hero;h.x=-0.5;h.z=4.6})()"); await pg.wait_for_timeout(3000)
        print(await pg.evaluate("String(globalThis.__ok)"), logs[:8]); await b.close()
asyncio.run(main())
