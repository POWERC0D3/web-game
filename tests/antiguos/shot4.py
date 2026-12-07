import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('**/fonts.googleapis.com/**', lambda r: r.abort())
        await pg.goto('file:///home/claude/demo2/index.html'); await pg.wait_for_timeout(8000)
        await pg.mouse.move(600,300); await pg.mouse.down(); await pg.mouse.move(380,260,steps=10); await pg.mouse.up(); await pg.wait_for_timeout(800)
        await pg.screenshot(path='/home/claude/tools/u1.png')
        await pg.evaluate("__demo.set({x:-1,z:-0.3,y:-0.27,swim:true,yaw:1.9,pitch:0.55,dist:7})")
        await pg.focus('#c'); await pg.keyboard.down('a'); await pg.wait_for_timeout(1500); await pg.keyboard.up('a')
        await pg.screenshot(path='/home/claude/tools/u2.png')
        await pg.evaluate("__demo.set({x:4,z:-3.8,y:0.25,yaw:0.25,pitch:0.32,dist:6.8})"); await pg.wait_for_timeout(2000)
        await pg.screenshot(path='/home/claude/tools/u3.png')
        print('errors',errs)
        m = await b.new_page(viewport={'width':390,'height':844}, device_scale_factor=3, is_mobile=True, has_touch=True)
        await m.route('**/fonts.googleapis.com/**', lambda r: r.abort())
        await m.goto('file:///home/claude/demo2/index.html'); await m.wait_for_timeout(9000)
        await m.screenshot(path='/home/claude/tools/u4.png')
        await b.close()
asyncio.run(main())
