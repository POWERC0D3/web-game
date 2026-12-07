import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        await pg.route('**/fonts.googleapis.com/**', lambda r: r.abort())
        await pg.goto('http://localhost:8765/demo.html?s=dust')
        for k in range(30):
            if await pg.evaluate("String(globalThis.__ok)")!='undefined': break
            await pg.wait_for_timeout(2000)
        await pg.evaluate("__demo.setT(9)"); await pg.wait_for_timeout(3000)
        print(await pg.evaluate("""(()=>{const c=__demo.cur(),D=c.world.data,B=c.stage.base;let vis=0,moved=0,nan=0,tot=0,ex=[];
        for(let i=0;i<c.world.count;i++){const o=i*16; if(B[o]>2){tot++; if(D[o+3]>0)vis++; if(Math.abs(D[o]-B[o])>0.01)moved++; if(!isFinite(D[o]+D[o+1]+D[o+2]))nan++; if(ex.length<3&&moved)ex.push([D[o],D[o+1],D[o+2],D[o+3],D[o+7]].map(v=>+v.toFixed(2)))}}
        return JSON.stringify({tot,vis,moved,nan,ex,count:c.world.count, keys:Object.keys(c.world).slice(0,40)})})()"""))
        await b.close()
asyncio.run(main())
