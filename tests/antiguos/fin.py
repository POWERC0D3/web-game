import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append('ERR '+str(e)[:500]))
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(16000)
        print(await pg.evaluate("JSON.stringify({day:__game.WX.day, eq:__game.EQUIP, start:!!document.getElementById('start')})"))
        await pg.evaluate("__game.WX.day=0.3"); await pg.wait_for_timeout(2500); await pg.screenshot(path='/home/claude/tools/f_day.png')
        await pg.mouse.click(400,300); await pg.wait_for_timeout(300)
        await pg.evaluate("__game.castMagic('meteor');__game.castBasic('arcane');__game.castDash('ascend',null)"); await pg.wait_for_timeout(800)
        # map centred on player at agua island
        await pg.evaluate("(()=>{const h=__game.hero;h.x=2.4;h.z=-16.5;h.y=1.5})()"); await pg.wait_for_timeout(3000)
        for k in range(8): await pg.mouse.wheel(0,400); await pg.wait_for_timeout(150)
        await pg.wait_for_timeout(2500); await pg.screenshot(path='/home/claude/tools/f_map.png')
        print(logs[:8]); await b.close()
asyncio.run(main())
