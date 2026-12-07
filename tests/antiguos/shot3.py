import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]
        pg.on('pageerror', lambda e: logs.append('ERR '+str(e)))
        pg.on('console', lambda m: logs.append(m.type+' '+m.text) if m.type in ('error',) else None)
        await pg.route('**/fonts.googleapis.com/**', lambda r: r.abort())
        await pg.goto('file:///home/claude/demo2/index.html')
        await pg.wait_for_timeout(9000)
        print(logs)
        print(await pg.evaluate("document.getElementById('stats').textContent"))
        await pg.screenshot(path='/home/claude/tools/t1.png')
        await pg.evaluate("__demo.set({x:-1,z:-0.3,y:-0.27,swim:true,yaw:1.2,pitch:0.45})")
        await pg.focus('#c'); await pg.keyboard.down('a'); await pg.wait_for_timeout(1800); await pg.keyboard.up('a')
        await pg.screenshot(path='/home/claude/tools/t2.png')
        await pg.evaluate("__demo.set({x:4,z:-3.6,y:0.25,yaw:0.0,pitch:0.35,dist:6.5})")
        await pg.wait_for_timeout(2500)
        await pg.screenshot(path='/home/claude/tools/t3.png')
        await pg.click('#bP'); await pg.wait_for_timeout(700)
        await pg.screenshot(path='/home/claude/tools/t4.png')
        await b.close()
asyncio.run(main())
