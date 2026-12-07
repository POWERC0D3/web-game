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
        shots=[('meteor',"__game.castMagic('meteor')",2500),('bolt',"__game.castBasic('bolt')",400),('storm',"__game.castUlt('storm')",3000),('phoenix',"__game.castUlt('phoenix')",2500),('barrier',"__game.holdStart('barrier')",1500),('frost',"__game.holdEnd();__game.holdStart('frost')",1500),('geyser',"__game.holdEnd();__game.castMagic('geyser')",2000),('arcane',"__game.castBasic('arcane')",700),('blink',"__game.castDash('blink',null)",500),('comet',"__game.castDash('comet',null)",400),('shadow',"__game.castDodge('shadow',null)",400),('flip',"__game.castDodge('backflip',null)",500)]
        for n,js,w in shots:
            await pg.evaluate(js); await pg.wait_for_timeout(w); await pg.screenshot(path=f'/home/claude/tools/ab_{n}.png')
        print(await pg.evaluate("JSON.stringify({mus:__game.MUS.idx,bar:__game.MUS.bar})"))
        await pg.evaluate("__game.MUS.pending=5"); await pg.wait_for_timeout(4000)
        print(await pg.evaluate("JSON.stringify({mus:__game.MUS.idx,bar:__game.MUS.bar,toast:document.getElementById('toast').textContent})"))
        print(logs[:8]); await b.close()
asyncio.run(main())
