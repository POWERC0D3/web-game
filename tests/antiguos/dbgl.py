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
        print(await pg.evaluate("""(()=>{const G=__game.G(),D=G.D,h=__game.hero;let n=0,g=0,lit=0;const lampC=new Set([21,59,31,60,38].map(k=>0));
          for(const c of G.gcells){for(let i=c.a;i<c.b;i++){const o=i*16; if(Math.hypot(D[o]-h.x,D[o+2]-h.z)<1.5){n++; }}}
          
          const cols={};for(const c of G.gcells){for(let i=c.a;i<c.b;i++){const o=i*16; if(Math.hypot(D[o]-h.x,D[o+2]-h.z)<1.2){const v=D[o+7];cols[v]=(cols[v]||0)+1;}}}
          let has=0,near=0,hist={};const L=G.lamp;for(const c of G.gcells){for(let i=c.a;i<c.b;i++){const o=i*16;const d=Math.hypot(D[o]-L.p[0],D[o+1]-L.p[1],D[o+2]-L.p[2]);if(d<L.r){near++; if(G.capH.ramp[i]){has++; const f=1-d/L.r, add=f*f*L.s*(0.2+0.8*Math.max(0,(L.p[1]-D[o+1])/d)); const b=Math.floor((0.55+add)*6); hist[b]=(hist[b]||0)+1;}}}}
          return JSON.stringify({has,near,hist,cols, litH:!!G.litH, lamp:G.lamp, n, night:G.nightWas, lights:G.litOn})})()"""))
        print(logs[:8]); await b.close()
asyncio.run(main())
