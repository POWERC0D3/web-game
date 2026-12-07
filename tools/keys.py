import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append('ERR '+str(e)[:300]))
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        await pg.evaluate("document.getElementById('bStart').click()"); await pg.wait_for_timeout(2000)
        await pg.keyboard.press('ShiftLeft'); await pg.wait_for_timeout(600)
        print('roll', await pg.evaluate("__game.hero.roll"))
        await pg.keyboard.press('KeyF'); await pg.wait_for_timeout(600)
        print('dashT', await pg.evaluate("__game.hero.dashT"))
        await pg.keyboard.press('KeyG'); await pg.wait_for_timeout(800)
        print('inv', await pg.evaluate("document.getElementById('inv').className"), await pg.evaluate("[...document.querySelectorAll('.islot .ikey')].map(e=>e.textContent).join(',')"))
        print(logs[:5]); await b.close()
asyncio.run(main())
