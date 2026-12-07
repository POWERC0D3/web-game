"""Prueba de humo: genera el juego, lo sirve en local, lo abre en Chromium y comprueba que
carga sin errores, que los sistemas principales responden y saca capturas en tests/capturas/.

Uso:  python3 tests/humo.py            (necesita: pip install playwright && playwright install chromium)
      CHROME=/ruta/a/chrome python3 tests/humo.py   para usar otro navegador
"""
import asyncio, os, socket, subprocess, sys, threading, http.server, functools

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CAPT = os.path.join(RAIZ, 'tests', 'capturas')

# sitios que se fotografían: nombre, x, z, giro de cámara, zoom, hora (0.3 mediodía, 0.8 noche)
SITIOS = [('inicio', 0.4, 2.2, 0.0, 0.9, 0.3), ('capilla', -3.3, -0.4, 0.0, 0.8, 0.3), ('dado', 3.6, -0.8, 0.0, 0.7, 0.3),
          ('farolillos-noche', 1.2, 3.4, 0.3, 0.8, 0.8), ('isla-agua', 3.2, -18.0, 0.4, 0.7, 0.3), ('isla-barro', -10.2, 16.6, 0.2, 0.7, 0.3)]


def servir():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); port = s.getsockname()[1]; s.close()
    class Callado(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    h = functools.partial(Callado, directory=RAIZ)
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', port), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return port


async def main():
    from playwright.async_api import async_playwright
    subprocess.run(['node', os.path.join(RAIZ, 'scripts', 'build.mjs')], check=True)
    os.makedirs(CAPT, exist_ok=True)
    port = servir(); fallos = []
    async with async_playwright() as p:
        args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
        nav = await p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=args)
        pg = await nav.new_page(viewport={'width': 960, 'height': 600})
        pg.on('pageerror', lambda e: fallos.append('error: ' + str(e)[:300]))
        await pg.goto(f'http://127.0.0.1:{port}/index.html')
        await pg.wait_for_function('() => globalThis.__game && __game.G()', timeout=90000)
        await pg.wait_for_timeout(2000)
        for nombre, x, z, giro, zoom, hora in SITIOS:
            await pg.evaluate(f"""(()=>{{const g=__game,h=g.hero;h.x={x};h.z={z};h.y=1.5;h.vx=h.vz=h.vy=0;g.cam.tx=h.x;g.cam.tz=h.z;
              g.cam.yaw=g.cam.yawT={giro};g.cam.zoom={zoom};g.cam.dist=g.cam.distT*{zoom};g.WX.day={hora}}})()""")
            await pg.wait_for_timeout(4000)
            await pg.screenshot(path=os.path.join(CAPT, nombre + '.png'))
        # habilidades y personajes: que no revienten
        await pg.evaluate("""(()=>{const g=__game; g.castMagic('meteor'); g.castBasic('arcane'); g.castDash('ascend',null); g.castUlt('purple');
          for (let i=0;i<8;i++) g.setChar(i,true); g.setChar(4,true);})()""")
        await pg.wait_for_timeout(1500)
        await nav.close()
    for f in fallos: print(f)
    print('OK' if not fallos else f'{len(fallos)} errores', '· capturas en', CAPT)
    sys.exit(1 if fallos else 0)


asyncio.run(main())
