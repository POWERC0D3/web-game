import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append('PAGEERR '+str(e)[:300])); pg.on('console', lambda m: logs.append(m.text[:200]) if m.type=='error' else None)
        await pg.goto('file:///home/claude/out/Isla%20flotante.html'); await pg.wait_for_timeout(18000)
        print(await pg.evaluate("String(globalThis.__ok).slice(0,300)"))
        await pg.evaluate("document.getElementById('start').style.display='none'"); await pg.wait_for_timeout(3000)
        await pg.screenshot(path='/home/claude/tools/file.png'); print(logs[:6]); await b.close()
asyncio.run(main())
