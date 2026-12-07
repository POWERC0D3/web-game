import asyncio, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':960,'height':600}, device_scale_factor=1)
        logs=[]
        pg.on('console', lambda m: logs.append(m.type+': '+m.text))
        pg.on('pageerror', lambda e: logs.append('ERR: '+str(e)))
        await pg.route('**/fonts.googleapis.com/**', lambda r: r.abort())
        await pg.goto('file:///home/claude/demo/index.html')
        await pg.wait_for_timeout(9000)
        print('\n'.join(logs))
        print(await pg.evaluate("document.getElementById('stats').textContent"))
        await pg.screenshot(path='/home/claude/tools/s1.png')
        await pg.evaluate("window.__demo && window.__demo.setMode(2)")
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path='/home/claude/tools/s2.png')
        await pg.evaluate("window.__demo.setMode(0); window.__demo.teleport(2,1.5)")
        await pg.wait_for_timeout(2500)
        await pg.screenshot(path='/home/claude/tools/s3.png')
        await b.close()
asyncio.run(main())
