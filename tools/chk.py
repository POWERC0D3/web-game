import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':640,'height':400})
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        await pg.evaluate("(()=>{const g=__game;g.hero.x=12.8;g.hero.z=-2.6;g.cam.tx=12.8;g.cam.tz=-2.6})()")
        for k in range(3):
            await pg.wait_for_timeout(1500); print(await pg.evaluate("JSON.stringify({y:__game.hero.y.toFixed(2),g:__game.hero.ground,x:__game.hero.x.toFixed(2)})"))
        await b.close()
asyncio.run(main())
