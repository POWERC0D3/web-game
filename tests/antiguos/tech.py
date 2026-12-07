import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append(str(e)[:300])); pg.on('console', lambda m: logs.append(m.text[:300]) if m.type=='error' and '404' not in m.text else None)
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        await pg.evaluate("document.getElementById('bStart').click()")
        await pg.evaluate("(()=>{const h=__game.hero;h.x=0.6;h.z=1.6;h.face=Math.PI;__game.cam.yaw=__game.cam.yawT=0;__game.WX.day=0.3})()")
        await pg.wait_for_timeout(2500)
        await pg.evaluate("(()=>{const H=__game.HOL;__game.techKey('KeyQ',true);H.qT=0.3;__game.techKey('KeyQ',false);H.red.t=0.41})()")
        await pg.wait_for_timeout(2200); await pg.screenshot(path='/home/claude/tools/t_red.png')
        print(await pg.evaluate("JSON.stringify(__game.HOL.red)"))
        await pg.evaluate("(()=>{const H=__game.HOL;H.red=null;__game.techKey('KeyE',true);H.eT=0.3;__game.techKey('KeyE',false);H.blue.t=0.6})()")
        await pg.wait_for_timeout(2500); await pg.screenshot(path='/home/claude/tools/t_blue.png')
        await pg.evaluate("(()=>{const H=__game.HOL;H.blue=null;__game.hero.x=0.6;__game.hero.z=1.6;__game.techKey('KeyQ',true);__game.techKey('KeyE',true);H.qT=H.eT=0.3})()")
        await pg.wait_for_timeout(1500)
        await pg.evaluate("__game.HOL.t=0.58")
        await pg.wait_for_timeout(250); await pg.screenshot(path='/home/claude/tools/t_flash.png')
        print(await pg.evaluate("JSON.stringify({on:__game.HOL.on,t:__game.HOL.t,f:document.body.style.filter})"))
        await pg.evaluate("__game.HOL.t=3.5"); await pg.wait_for_timeout(2500); await pg.screenshot(path='/home/claude/tools/t_purple.png')
        print(logs[:5]); await b.close()
asyncio.run(main())
