import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1000,'height':640})
        logs=[]; pg.on('pageerror', lambda e: logs.append('ERR '+str(e)[:300]))
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(18000)
        await pg.evaluate("document.getElementById('bStart').click()"); await pg.wait_for_timeout(1500)
        await pg.keyboard.press('KeyM'); await pg.wait_for_timeout(1500)
        await pg.screenshot(path='/home/claude/tools/mus.png')
        print(await pg.evaluate("document.getElementById('musicp').className"), logs[:5]); await b.close()
asyncio.run(main())
