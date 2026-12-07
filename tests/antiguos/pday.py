import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append(str(e)[:400])); pg.on('console', lambda m: logs.append(m.type+' '+m.text[:300]) if m.type in ('error','warning') and '404' not in m.text and 'GL Driver' not in m.text else None)
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        await pg.evaluate("document.getElementById('bStart').click()")
        await pg.evaluate("(()=>{__game.WX.day=0.3})()")
        await pg.wait_for_timeout(3000)
        await pg.keyboard.down('KeyX'); await pg.wait_for_timeout(300); await pg.keyboard.up('KeyX')
        await pg.wait_for_timeout(1500)
        print(await pg.evaluate("JSON.stringify({on:__game.HOL.on,t:__game.HOL.t,st:0})"))
        await pg.keyboard.down('KeyQ'); await pg.keyboard.down('KeyE'); await pg.wait_for_timeout(8000)
        print(await pg.evaluate("JSON.stringify({on:__game.HOL.on,t:__game.HOL.t,q:__game.HOL.q,e:__game.HOL.e,qT:__game.HOL.qT})"))
        await pg.keyboard.up('KeyQ'); await pg.keyboard.up('KeyE')
        print(await pg.evaluate("document.getElementById('hudclock').textContent")); print(logs[:8]); await b.close()
asyncio.run(main())
