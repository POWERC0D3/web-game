import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1100,'height':760})
        logs=[]; pg.on('pageerror', lambda e: logs.append(str(e)[:300])); pg.on('console', lambda m: logs.append(m.text[:300]) if m.type=='error' and '404' not in m.text else None)
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        await pg.evaluate("document.getElementById('bStart').click()")
        await pg.wait_for_timeout(1500)
        await pg.keyboard.press('KeyF'); await pg.wait_for_timeout(2500)
        await pg.screenshot(path='/home/claude/tools/inv1.png')
        print(await pg.evaluate("(()=>{const b=document.querySelector('.islot[data-slot=RMB]').getBoundingClientRect();const e=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);return JSON.stringify([b.x,b.y,b.width,e&&e.id,e&&e.className,e&&e.tagName])})()"))
        await pg.evaluate("document.querySelector('.islot[data-slot=RMB]').click()"); await pg.wait_for_timeout(1500)
        await pg.mouse.move(245,230); await pg.wait_for_timeout(1500)
        await pg.screenshot(path='/home/claude/tools/inv2.png')
        print(await pg.evaluate("localStorage.getItem('isla-inv')"))
        await pg.evaluate("localStorage.removeItem('isla-inv')")
        print(logs[:5]); await b.close()
asyncio.run(main())
