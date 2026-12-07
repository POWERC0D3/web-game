import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        logs=[]; pg.on('pageerror', lambda e: logs.append(str(e)[:300])); pg.on('console', lambda m: logs.append(m.text[:300]) if m.type in('error','warning') and 'GL Driver' not in m.text else None)
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        await pg.evaluate("document.getElementById('bStart').click()")
        await pg.evaluate("(()=>{const h=__game.hero;h.x=1.2;h.z=1.6; __game.WX.day=0.8})()")
        await pg.wait_for_timeout(8000)
        print(await pg.evaluate("""(()=>{const G=__game.G(),D=G.D,B=G.base,h=__game.hero;const r={};
  for(let i=0;i<G.world.count;i++){const o=i*16;if(Math.hypot(D[o]-h.x,D[o+2]-h.z)>1.3||D[o+3]<=0)continue;const cat=i<G.grassStart?(G.capH.ramp[i]?'sculpt':'sculptNoCap'):(i<G.staticEnd?(G.capH.ramp[i]?'grass':'grassNoCap'):'dyn');r[cat]=r[cat]||[0,0];r[cat][0]++;if(D[o+7]!==B[o+7])r[cat][1]++;}
  return JSON.stringify({r,gs:G.grassStart,se:G.staticEnd,lamp:G.lamp})})()"""))
        print(logs[:8]); await b.close()
asyncio.run(main())
