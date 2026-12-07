import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':960,'height':600})
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(16000)
        print(await pg.evaluate("""(()=>{const G=__game.G(),D=G.world.data,c=__game.cam,h=__game.hero;
        const cp=Math.cos(c.pitch),eye=[c.tx+Math.sin(c.yaw)*cp*c.dist,c.ty+Math.sin(c.pitch)*c.dist,c.tz+Math.cos(c.yaw)*cp*c.dist];
        const f=[c.tx-eye[0],c.ty-eye[1],c.tz-eye[2]],fl=Math.hypot(...f);f[0]/=fl;f[1]/=fl;f[2]/=fl;
        const focal=600/2/Math.tan(0.31);
        const cl0=G.clouds[0].ids[0][0];
        const cats=[['terreno+estructuras',0,G.grassStart],['hierba',G.grassStart,G.staticEnd],['personaje/rig',G.staticEnd,G.dyn0],['teseracto..',G.dyn0,G.rain0],['lluvia',G.rain0,cl0],['nubes',cl0,G.mote0],['motas/chispas/cascada/huellas/niebla/hojas/estrellas',G.mote0,G.world.count]];
        const out={};
        for(const [n,a,bq] of cats){let area=0,cnt=0;for(let i=a;i<bq;i++){const o=i*16;if(D[o+3]<=0)continue;
          const R1=GFX_R=10.3; const dx=D[o]-h.x,dz=D[o+2]-h.z; if(i<G.staticEnd&&dx*dx+dz*dz>R1*R1)continue;
          const v=[D[o]-eye[0],D[o+1]-eye[1],D[o+2]-eye[2]],z=v[0]*f[0]+v[1]*f[1]+v[2]*f[2];if(z<0.1)continue;
          const s=Math.sqrt(Math.max(Math.abs(D[o+4]),Math.abs(D[o+8]),Math.abs(D[o+10]),1e-8));const rp=Math.min(300,2.5*s/z*focal);area+=Math.PI*rp*rp;cnt++;}
          out[n]={splats:cnt,Mpx:+(area/1e6).toFixed(1)};}
        return JSON.stringify(out,null,1)})()"""))
        await b.close()
asyncio.run(main())
