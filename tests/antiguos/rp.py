import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        await pg.add_init_script("""(()=>{const P=WebGL2RenderingContext.prototype,o=P.readPixels;globalThis.__rp={n:0,st:{}};P.readPixels=function(...a){__rp.n++;const s=(new Error().stack||'').split('\\n').slice(2,5).map(l=>l.trim().replace(/https?:\\/\\/[^/]+\\//,'')).join(' < ');__rp.st[s]=(__rp.st[s]||0)+1;return o.apply(this,a)};})()""")
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        await pg.evaluate("__rp.n=0;__rp.st={}"); await pg.wait_for_timeout(4000)
        print(await pg.evaluate("JSON.stringify({n:__rp.n,frames:0,st:__rp.st},null,1)"))
        await b.close()
asyncio.run(main())
