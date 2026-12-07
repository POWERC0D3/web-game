import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append(str(e)[:300]))
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        await pg.evaluate("document.getElementById('bStart').click()")
        await pg.evaluate("(()=>{const h=__game.hero;h.x=10.8;h.z=11.86;h.y=-1.05;h.vy=0;__game.WX.day=0.3})()")
        await pg.wait_for_timeout(2500)
        y0=await pg.evaluate("__game.hero.y")
        await pg.keyboard.down('Space'); await pg.wait_for_timeout(6000)
        st=await pg.evaluate("JSON.stringify({y:__game.hero.y,g:__game.hero.gliding,inf:__game.hero.inflate})")
        await pg.screenshot(path='/home/claude/tools/lift.png'); await pg.keyboard.up('Space')
        print(y0, st, logs[:5]); await b.close()
asyncio.run(main())
