import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append(str(e)[:200]))
        await pg.add_init_script("localStorage.setItem('isla-gfx2', JSON.stringify({prof:true}))")
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        await pg.evaluate("document.getElementById('bStart').click()")
        await pg.keyboard.down('KeyW')
        for k in range(3):
            await pg.wait_for_timeout(3000); print((await pg.evaluate("document.getElementById('stats').textContent")).split('\n')[-1])
        await pg.keyboard.up('KeyW'); print(logs[:3]); await b.close()
asyncio.run(main())
