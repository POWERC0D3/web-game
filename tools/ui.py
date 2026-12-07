import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1100,'height':720})
        logs=[]; pg.on('pageerror', lambda e: logs.append('ERR '+str(e)[:300]))
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(18000)
        await pg.screenshot(path='/home/claude/tools/ui_start.png')
        await pg.evaluate("document.getElementById('bStart').click()"); await pg.wait_for_timeout(1500)
        for k,n in [('KeyG','g'),('KeyH','h')]:
            await pg.keyboard.press(k); await pg.wait_for_timeout(1800); await pg.screenshot(path=f'/home/claude/tools/ui_{n}.png')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400)
        for k,n in [('KeyO','o'),('KeyP','p'),('KeyM','m')]:
            await pg.keyboard.press(k); await pg.wait_for_timeout(1500); await pg.screenshot(path=f'/home/claude/tools/ui_{n}.png'); await pg.keyboard.press(k); await pg.wait_for_timeout(300)
        await pg.screenshot(path='/home/claude/tools/ui_hud.png')
        print(logs[:5]); await b.close()
asyncio.run(main())
