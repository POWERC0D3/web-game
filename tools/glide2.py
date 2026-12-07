import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append(str(e)[:200]))
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        await pg.evaluate("document.getElementById('bStart').click()"); await pg.evaluate("__setDay(0.3)")
        await pg.evaluate("(()=>{const h=__game.hero,c=__game.cam;h.x=9.6;h.z=1.0;h.y=1.2;h.ground=false;h.vy=0;h.vx=2;c.tx=9.6;c.tz=1;c.yaw=c.yawT=-1.2})()")
        await pg.keyboard.down('Space'); await pg.keyboard.down('KeyD'); await pg.wait_for_timeout(2500)
        await pg.screenshot(path='/home/claude/tools/glide2.png'); print(await pg.evaluate("JSON.stringify({gl:__game.hero.gliding,y:__game.hero.y})"))
        await pg.keyboard.up('Space'); await pg.keyboard.up('KeyD')
        await pg.evaluate("(()=>{const h=__game.hero,c=__game.cam;h.x=0.4;h.z=2.2;h.y=0.15;h.ground=true;c.tx=0.4;c.tz=2.2;c.yaw=c.yawT=0})()"); await pg.evaluate("__setDay(0.1)")
        await pg.wait_for_timeout(3000); await pg.screenshot(path='/home/claude/tools/dawn.png')
        print(logs[:3]); await b.close()
asyncio.run(main())
