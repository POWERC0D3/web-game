import asyncio,sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append('PAGEERR '+str(e)[:300]))
        await pg.add_init_script("localStorage.setItem('isla-gfx2', JSON.stringify({prof:true,sort:%s}))" % sys.argv[1])
        await pg.goto('http://localhost:8765/game.html'); await pg.wait_for_timeout(15000)
        await pg.click('#bStart')
        await pg.keyboard.down('KeyW'); await pg.wait_for_timeout(5000)
        print(await pg.evaluate("document.getElementById('stats').textContent"))
        await pg.keyboard.up('KeyW')
        await pg.screenshot(path='/home/claude/tools/prof.png')
        print(logs[:5]); await b.close()
asyncio.run(main())
