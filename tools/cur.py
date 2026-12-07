import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append(str(e)[:400]))
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        await pg.evaluate("document.getElementById('bStart').click()")
        await pg.wait_for_timeout(2000)
        print(await pg.evaluate("JSON.stringify({z:__game.cam.zoom})"))
        await pg.evaluate("(()=>{const v=document.getElementById('vcur');v.style.display='block';v.style.transform='translate(470px,290px)'})()")
        await pg.screenshot(path='/home/claude/tools/cur.png', clip={'x':440,'y':270,'width':80,'height':70})
        print(logs[:5]); await b.close()
asyncio.run(main())
