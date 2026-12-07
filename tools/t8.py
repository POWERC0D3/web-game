import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append('ERR '+str(e)[:500]))
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        await pg.evaluate("(()=>{const h=__game.hero;h.x=3.6;h.z=-0.6;h.y=0.6})()"); await pg.wait_for_timeout(1500)
        print(await pg.evaluate("document.getElementById('zonep').textContent"))
        await pg.keyboard.press('KeyF'); await pg.wait_for_timeout(800)
        print(await pg.evaluate("document.getElementById('inv').className+'|'+document.getElementById('invClose').textContent"))
        await pg.keyboard.press('KeyF'); await pg.wait_for_timeout(500)
        print(await pg.evaluate("document.getElementById('inv').className"))
        await pg.evaluate("(()=>{const h=__game.hero;h.x=-3.3;h.z=-3.0;h.y=0.6})()"); await pg.wait_for_timeout(1500)
        await pg.keyboard.press('KeyF'); await pg.wait_for_timeout(800)
        print(await pg.evaluate("document.getElementById('inv').className+'|'+document.querySelector('#invCats h5').textContent.slice(0,30)"))
        print(logs[:8]); await b.close()
asyncio.run(main())
