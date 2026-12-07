import asyncio,sys,json
from playwright.async_api import async_playwright
async def run(p, dbg, gfx):
    b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg = await b.new_page(viewport={'width':640,'height':400})
    await pg.add_init_script(f"localStorage.setItem('isla-dbg', '{json.dumps(dbg)}');localStorage.setItem('isla-gfx2','{json.dumps(gfx)}')")
    await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
    ms = await pg.evaluate("new Promise(r=>{let n=0,t0=performance.now();const f=()=>{if(++n<40)requestAnimationFrame(f);else r((performance.now()-t0)/40)};requestAnimationFrame(f)})")
    await b.close(); return ms
async def main():
    async with async_playwright() as p:
        for name,dbg,gfx in [('actual',{},{}),('sin base',{'noUnder':1},{}),('sin rocas facetadas',{'noRocks':1,'noUnder':1},{}),('sin lluvia',{},{'rain':False}),('sin nubes',{},{'clouds':False}),('radio medio',{},{'radius':7.5})]:
            print(name, round(await run(p,dbg,gfx),1),'ms/frame')
asyncio.run(main())
