import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append('ERR '+str(e)[:400])); pg.on('console', lambda m: logs.append(m.type+' '+m.text[:300]) if m.type in ('error','warning') and '404' not in m.text and 'GL Driver' not in m.text else None)
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        await pg.evaluate("document.getElementById('bStart').click()")
        await pg.evaluate("(()=>{const h=__game.hero;h.x=0.6;h.z=1.6;h.face=Math.PI;__game.cam.yaw=__game.cam.yawT=0;__game.WX.day=0.3})()")
        await pg.wait_for_timeout(2500)
        await pg.screenshot(path='/home/claude/tools/n_day.png')
        shots=[('fireball',"__game.castMagic('fireball')",450),('roots',"__game.castMagic('roots')",500),('frostnova',"__game.castMagic('frostnova')",350),('leafstorm',"__game.castMagic('leafstorm')",900),('stars',"__game.castBasic('stars')",250),('boomerang',"__game.castBasic('boomerang')",350),('dragon',"__game.holdStart('dragon')",900),('sing',"__game.holdEnd();__game.castUlt('singularity')",2000),('grapple',"__game.castDash('grapple',null)",250)]
        for n,js,w in shots:
            await pg.evaluate(js); await pg.wait_for_timeout(w); await pg.screenshot(path=f'/home/claude/tools/n_{n}.png')
        await pg.wait_for_timeout(3500); await pg.screenshot(path='/home/claude/tools/n_sing_end.png')
        print(await pg.evaluate("JSON.stringify({x:__game.hero.x,y:__game.hero.y,z:__game.hero.z})"))
        for i in (6,7):
            await pg.evaluate(f"(()=>{{const c=__game.cam;c.zoom=0.55;c.dist=c.distT*0.55;__game.hero.face=0.5;__game.setChar({i},true)}})()")
            await pg.wait_for_timeout(2500); await pg.screenshot(path=f'/home/claude/tools/n_ch{i}.png')
        await pg.keyboard.press('KeyH'); await pg.wait_for_timeout(2000); await pg.screenshot(path='/home/claude/tools/n_hmenu.png')
        await pg.keyboard.press('KeyG'); await pg.wait_for_timeout(2000); await pg.screenshot(path='/home/claude/tools/n_gmenu.png')
        print(await pg.evaluate("(()=>{const e=document.querySelector('#inv .ibox');return e.offsetWidth-e.clientWidth})()"))
        print(logs[:8]); await b.close()
asyncio.run(main())
