import asyncio,json,collections
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        await pg.evaluate("document.getElementById('bStart').click()")
        cdp = await pg.context.new_cdp_session(pg)
        await cdp.send('Profiler.enable'); await cdp.send('Profiler.start')
        await pg.keyboard.down('KeyW'); await pg.wait_for_timeout(6000); await pg.keyboard.up('KeyW')
        prof = (await cdp.send('Profiler.stop'))['profile']
        nodes = {n['id']: n for n in prof['nodes']}; cnt = collections.Counter(prof['samples'])
        self_t = collections.Counter()
        for nid, c in cnt.items():
            cf = nodes[nid]['callFrame']; self_t[(cf['functionName'] or '(anon)', cf['url'].split('/')[-1], cf['lineNumber'])] += c
        tot = sum(cnt.values())
        for k, v in self_t.most_common(22): print(f"{100*v/tot:5.1f}%  {k[0]}  {k[1]}:{k[2]}")
        await b.close()
asyncio.run(main())
