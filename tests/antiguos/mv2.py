import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append('PAGEERR '+str(e)[:300]))
        await pg.goto('http://localhost:8765/game.html'); await pg.wait_for_timeout(15000)
        await pg.click('#bStart')
        g="JSON.stringify({x:__game.hero.x.toFixed(2),z:__game.hero.z.toFixed(2),y:__game.hero.y.toFixed(2),vy:__game.hero.vy.toFixed(2),sp:Math.hypot(__game.hero.vx,__game.hero.vz).toFixed(2),g:__game.hero.ground,gl:!!__game.hero.gliding,wj:!!__game.hero.wallJumped,wt:__game.hero.wallT,wf:__game.hero.wallF,now:__game.G().now,fr:__game.G().fr})"
        # put hero near east edge facing east (cam yaw so W = +x): forward=(-sin yaw,-cos yaw) -> yaw=-pi/2
        await pg.evaluate("(()=>{const h=__game.hero,c=__game.cam;h.x=8.3;h.z=1.0;c.yaw=c.yawT=-Math.PI/2;c.tx=8.3;c.tz=1})()")
        await pg.keyboard.down('KeyW'); await pg.keyboard.down('Space')
        for k in range(5):
            await pg.wait_for_timeout(1500); print(await pg.evaluate(g))
        await pg.screenshot(path='/home/claude/tools/glide.png')
        await pg.keyboard.up('KeyW'); await pg.keyboard.up('Space')
        # wall jump: chapel back wall from inside, facing -z (yaw 0 -> forward -z)
        await pg.evaluate("(()=>{const h=__game.hero,c=__game.cam;h.x=-3.3;h.z=-3.4;h.y=0.15;h.vx=h.vz=h.vy=0;h.ground=true;c.yaw=c.yawT=0;c.tx=-3.3;c.tz=-3.4})()")
        await pg.keyboard.down('KeyW'); await pg.wait_for_timeout(1200)
        await pg.keyboard.press('Space'); await pg.wait_for_timeout(500); print('j1',await pg.evaluate(g))
        await pg.keyboard.press('Space'); await pg.wait_for_timeout(400); print('wj',await pg.evaluate(g))
        await pg.keyboard.up('KeyW')
        print(logs[:5]); await b.close()
asyncio.run(main())
