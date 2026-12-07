import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append('ERR '+str(e)[:400]))
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(18000)
        await pg.evaluate("document.getElementById('bStart').click()"); await pg.wait_for_timeout(1000)
        await pg.evaluate("(()=>{const h=__game.hero;h.x=0.6;h.z=1.6;h.y=4;h.vy=0;h.ground=false;const c=__game.cam;c.zoom=0.7;c.dist=c.distT*0.7;c.yaw=c.yawT=0.4})()")
        await pg.keyboard.down('Space'); await pg.wait_for_timeout(5000)
        st=await pg.evaluate("JSON.stringify({g:__game.hero.gliding,y:__game.hero.y,vy:__game.hero.vy,v:Math.hypot(__game.hero.vx,__game.hero.vz),gV:__game.hero.gV})")
        await pg.screenshot(path='/home/claude/tools/glider.png'); await pg.keyboard.up('Space')
        print(st, logs[:5]); await b.close()
asyncio.run(main())
