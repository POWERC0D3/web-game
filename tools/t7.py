import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1000,'height':640})
        logs=[]; pg.on('pageerror', lambda e: logs.append('ERR '+str(e)[:500]))
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        await pg.keyboard.press('KeyG'); await pg.wait_for_timeout(300); print(await pg.evaluate("document.getElementById('toast').textContent"))
        await pg.keyboard.press('KeyO'); await pg.wait_for_timeout(700); await pg.screenshot(path='/home/claude/tools/t7_o.png')
        await pg.evaluate("document.querySelector('#menu [data-tab=ctl]').click()"); await pg.wait_for_timeout(300); await pg.screenshot(path='/home/claude/tools/t7_o2.png')
        await pg.evaluate("document.querySelector('#menu [data-tog=rain]').click()"); 
        print(await pg.evaluate("JSON.stringify(__game.G && 1)"))
        await pg.keyboard.press('KeyO'); await pg.wait_for_timeout(300); await pg.keyboard.press('KeyP'); await pg.wait_for_timeout(700); await pg.screenshot(path='/home/claude/tools/t7_p.png')
        await pg.evaluate("document.querySelector('#admin [data-tab=tp]').click()"); await pg.wait_for_timeout(300); await pg.screenshot(path='/home/claude/tools/t7_p2.png')
        print(logs[:8]); await b.close()
asyncio.run(main())
