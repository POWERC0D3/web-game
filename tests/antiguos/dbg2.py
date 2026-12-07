import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        await pg.goto('http://localhost:8765/game.html'); await pg.wait_for_timeout(15000)
        print(await pg.evaluate("""(()=>{const G=__game.G(),h=__game.hero;let z=0,f=0,m=0;for(let i=0;i<G.staticEnd;i++){const s=G.st[i];if(s===0)z++;else if(s===255||s===254)f++;else m++;}
        let far=0,farVis=0;for(let i=0;i<G.staticEnd;i++){const o=i*16;const d=Math.hypot(G.base[o]-h.x,G.base[o+2]-h.z);if(d>5){far++;if(G.D[o+3]>0)farVis++;}}
        const ex=[];for(let i=0;i<G.staticEnd&&ex.length<6;i+=7){const o=i*16;const d=Math.hypot(G.base[o]-h.x,G.base[o+2]-h.z);if(d>5&&G.D[o+3]>0)ex.push([i,G.st[i],G.D[o+3].toFixed(2),G.base[o+3].toFixed(2),G.D[o].toFixed(2),G.base[o].toFixed(2)])}return JSON.stringify({z,f,m,far,farVis,ex,gs:G.grassStart})})()"""))
        await b.close()
asyncio.run(main())
