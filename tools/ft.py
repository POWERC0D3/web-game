import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        await pg.evaluate("document.getElementById('start').style.display='none'")
        await pg.evaluate("(()=>{const h=__game.hero;h.x=-1.5;h.z=3.4;__game.cam.tx=-1.5;__game.cam.tz=3.4})()"); await pg.wait_for_timeout(2500)
        await pg.screenshot(path='/home/claude/tools/ft0.png')
        await pg.evaluate("globalThis.__ft=0.8"); await pg.wait_for_timeout(2500)
        await pg.screenshot(path='/home/claude/tools/ft1.png')
        await pg.evaluate("globalThis.__ftType=0"); await pg.wait_for_timeout(2500)
        await pg.screenshot(path='/home/claude/tools/ft2.png')
        await b.close()
asyncio.run(main())
