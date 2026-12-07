import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append(str(e)[:200]))
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        await pg.evaluate("document.getElementById('start').style.display='none'")
        for n,d in enumerate([0.3]):
            await pg.evaluate(f"(()=>{{const W=__game.WX;W.day={d};}})()") if False else None
            await pg.evaluate(f"globalThis.__setDay&&__setDay({d})")
            await pg.wait_for_timeout(3500); await pg.screenshot(path=f'/home/claude/tools/day_{n}.png')
        print(logs[:3]); await b.close()
asyncio.run(main())
