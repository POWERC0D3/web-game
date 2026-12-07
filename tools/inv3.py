import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1100,'height':760})
        logs=[]; pg.on('pageerror', lambda e: logs.append('ERR '+str(e)[:300]))
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        await pg.evaluate("document.getElementById('bStart').click()"); await pg.wait_for_timeout(1500)
        await pg.keyboard.press('ShiftLeft'); await pg.wait_for_timeout(500)
        print('roll', await pg.evaluate("__game.hero.roll"))
        await pg.keyboard.press('KeyG'); await pg.wait_for_timeout(2500)
        await pg.screenshot(path='/home/claude/tools/inv3.png')
        await pg.evaluate("document.querySelector('.icard[data-ab=blink]').click()"); await pg.wait_for_timeout(500)
        print(await pg.evaluate("JSON.stringify(__game.EQUIP)"))
        await pg.keyboard.press('KeyG'); await pg.wait_for_timeout(500)
        await pg.keyboard.press('ShiftLeft'); await pg.wait_for_timeout(600)
        print('blink cd', await pg.evaluate("JSON.stringify(__game.ABX.cd)"))
        await pg.evaluate("localStorage.removeItem('isla-inv')")
        print(logs[:5]); await b.close()
asyncio.run(main())
