import asyncio,json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        await pg.add_init_script("localStorage.setItem('isla-gfx2', JSON.stringify({prof:true}))")
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        await pg.evaluate("document.getElementById('bStart').click()")
        print(await pg.evaluate("""(()=>{const G=__game.G();const c={total:G.world.count,staticEnd:G.staticEnd,grass:G.staticEnd-G.grassStart,water:G.water.length,disk:G.disk.length,rain:G.rain.length*3,clouds:G.clouds.reduce((a,c)=>a+c.ids.length,0),falls:G.falls.length,mist:G.mist.length,cells:G.cells.length,lightSplats:G.lit?G.lit.count:0,dyn:G.world.count-G.dyn0};return JSON.stringify(c)})()"""))
        async def meas(label):
            await pg.keyboard.down('KeyW'); await pg.wait_for_timeout(5000); await pg.keyboard.up('KeyW')
            print(label, (await pg.evaluate("document.getElementById('stats').textContent")).split('\n')[-1])
        await meas('base')
        for k,v in [('rain','false'),('clouds','false'),('wind','false'),('lights','false'),('radius','5'),('sort','1')]:
            await pg.evaluate(f"document.querySelector('[data-k={k}][data-v=\"{v}\"]').click()")
            await meas(f'{k}={v}')
        await b.close()
asyncio.run(main())
