import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append('PAGEERR '+str(e)[:300]))
        await pg.goto('http://localhost:8765/game.html'); await pg.wait_for_timeout(14000)
        await pg.click('#bStart')
        g="JSON.stringify({x:__game.hero.x.toFixed(2),z:__game.hero.z.toFixed(2),sp:Math.hypot(__game.hero.vx,__game.hero.vz).toFixed(2),y:__game.hero.y.toFixed(2),g:__game.hero.ground})"
        await pg.keyboard.down('KeyW'); await pg.wait_for_timeout(1500); print('walk',await pg.evaluate(g))
        await pg.keyboard.press('ShiftLeft'); await pg.wait_for_timeout(150); print('dash',await pg.evaluate(g))
        await pg.keyboard.down('Space'); await pg.wait_for_timeout(1500); print('bhop',await pg.evaluate(g))
        await pg.keyboard.up('Space'); await pg.keyboard.up('KeyW'); await pg.wait_for_timeout(1200); print('stop',await pg.evaluate(g))
        await pg.click('#bGfx'); await pg.wait_for_timeout(1500); await pg.screenshot(path='/home/claude/tools/gfx.png')
        print(logs[:5]); await b.close()
asyncio.run(main())
