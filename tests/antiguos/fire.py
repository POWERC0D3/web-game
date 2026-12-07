import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append(str(e)[:300]))
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        await pg.evaluate("document.getElementById('bStart').click()")
        await pg.evaluate("(()=>{const h=__game.hero,c=__game.cam;h.x=8.9;h.z=7.0;h.y=-1.05;h.vy=0;c.yaw=c.yawT=0; __game.WX.day=0.75; setTimeout(()=>{__game.G().nightWas=1},50)})()")
        await pg.wait_for_timeout(7000); await pg.screenshot(path='/home/claude/tools/fire.png')
        await pg.mouse.move(480,300); await pg.mouse.down(); await pg.wait_for_timeout(1200)
        await pg.screenshot(path='/home/claude/tools/mana.png'); await pg.mouse.up()
        print(logs[:5]); await b.close()
asyncio.run(main())
