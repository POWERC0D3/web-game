import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':640,'height':400})
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(16000)
        print(await pg.evaluate("""(()=>{const G=__game.G(),B=G.base;let under=0,top=0,tall=0,mid=0;for(let i=0;i<G.grassStart;i++){const y=B[i*16+1];if(y<-0.3)under++;else if(y<0.3)top++;else if(y<1.2)mid++;else tall++;}
        return JSON.stringify({under,top,mid,tall,grass:G.staticEnd-G.grassStart,trees:G.treeIdx.length,lightList:G.lit.count})})()"""))
        await b.close()
asyncio.run(main())
