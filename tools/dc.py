import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1500,'height':900})
        await pg.add_init_script("""(()=>{const P=WebGL2RenderingContext.prototype;globalThis.__dc={f:0,calls:{}};
        for(const n of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){const o=P[n];P[n]=function(...a){const inst=n.endsWith('Instanced')?a[a.length-1]:1,cnt=n.startsWith('drawArrays')?a[2]:a[1];const fb=this.getParameter(this.FRAMEBUFFER_BINDING);const vp=this.getParameter(this.VIEWPORT);const k=n+' inst='+inst+' cnt='+cnt+' vp='+vp[2]+'x'+vp[3]+(fb?'':' SCREEN');__dc.calls[k]=(__dc.calls[k]||0)+1;return o.apply(this,a)}}
        const r=requestAnimationFrame;globalThis.requestAnimationFrame=f=>r(t=>{__dc.f++;f(t)});})()""")
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_timeout(15000)
        await pg.evaluate("__dc.f=0;__dc.calls={}"); await pg.wait_for_timeout(6000)
        d=await pg.evaluate("__dc")
        f=d['f'] or 1
        for k,v in sorted(d['calls'].items(), key=lambda x:-x[1]): print(round(v/f,2), k)
        print('frames',f)
        await b.close()
asyncio.run(main())
