import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append('PAGEERR '+str(e)[:300]))
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        print(await pg.evaluate("String(globalThis.__ok).slice(0,200)"))
        await pg.evaluate("document.getElementById('bStart').click()")
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path='/home/claude/tools/hud.png')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(1500)
        await pg.screenshot(path='/home/claude/tools/menu.png')
        print(await pg.evaluate("JSON.stringify({mus:!!Snd_mus(),})".replace("Snd_mus()","document.getElementById('menu').classList.contains('open')")))
        print(logs[:5]); await b.close()
asyncio.run(main())
