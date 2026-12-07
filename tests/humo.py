"""Prueba de humo: genera el juego, lo sirve en local, lo abre en Chromium y comprueba que
- carga sin errores,
- cada habilidad del catálogo se puede lanzar, cada personaje se puede elegir,
- los menús (ajustes, admin, música), las zonas de interacción (F), el mapa y el parapente responden,
y saca capturas de los sitios principales en tests/capturas/.

Uso:  python3 tests/humo.py            (necesita: pip install playwright && playwright install chromium)
      CHROME=/ruta/a/chrome python3 tests/humo.py   para usar otro navegador
"""
import asyncio, functools, http.server, os, socket, subprocess, sys, threading

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CAPT = os.path.join(RAIZ, 'tests', 'capturas')

# sitios que se fotografían: nombre, x, z, giro de cámara, zoom, hora (0.3 mediodía, 0.8 noche)
SITIOS = [('inicio', 0.4, 2.2, 0.0, 0.9, 0.3), ('capilla', -3.3, -0.4, 0.0, 0.8, 0.3), ('dado', 3.6, -0.8, 0.0, 0.7, 0.3),
          ('farolillos-noche', 1.2, 3.4, 0.3, 0.8, 0.8), ('isla-agua', 3.2, -18.0, 0.4, 0.7, 0.3), ('isla-barro', -10.2, 16.6, 0.2, 0.7, 0.3)]


def servir():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); port = s.getsockname()[1]; s.close()

    class Callado(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(Callado, directory=RAIZ))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return port


async def main():
    from playwright.async_api import async_playwright
    subprocess.run(['node', os.path.join(RAIZ, 'scripts', 'build.mjs')], check=True)
    os.makedirs(CAPT, exist_ok=True)
    port = servir(); fallos = []; hechos = []

    def ok(cond, que):
        linea = ('✔ ' if cond else '✘ ') + que
        (hechos if cond else fallos).append(linea)
        print(linea, flush=True)

    async with async_playwright() as p:
        args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
        nav = await p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=args)
        pg = await nav.new_page(viewport={'width': 960, 'height': 600})
        pg.on('pageerror', lambda e: (fallos.append('✘ error de página: ' + str(e)[:300]), print(fallos[-1], flush=True)))
        await pg.goto(f'http://127.0.0.1:{port}/index.html')
        await pg.wait_for_function('() => globalThis.__game && __game.G()', timeout=120000)
        await pg.wait_for_timeout(2000)
        ev = pg.evaluate
        ok(True, 'el juego carga')

        async def ir(x, z, y=1.5):
            await ev(f"(()=>{{const h=__game.hero;h.x={x};h.z={z};h.y={y};h.vx=h.vz=h.vy=0}})()")

        # parapente: en el aire, manteniendo Espacio (lo primero, antes de que las habilidades cambien el estado)
        await ir(0.4, 2.2, 5.0); await pg.wait_for_timeout(200)
        await pg.keyboard.down('Space')
        try:  # en un navegador sin gráfica va a pocos fotogramas por segundo: se espera a que ocurra
            await pg.wait_for_function('() => __game.hero.gliding', timeout=30000); planea = True
        except Exception:
            planea = False
        await pg.keyboard.up('Space')
        ok(planea, 'el parapente se abre al mantener Espacio en el aire')
        await pg.wait_for_timeout(1500)
        # habilidades: todas las del catálogo, por hueco
        n = await ev("""(()=>{const g=__game; let n=0;
          for (const [id, a] of Object.entries(g.ABIL)) { n++;
            if (a.slot === 'Shift') (a.kind === 'Esquive' ? g.castDodge : g.castDash)(id, null);
            else if (a.slot === 'LMB') g.castBasic(id);
            else if (a.slot === 'RMB') { g.holdStart(id); g.holdEnd(); }
            else if (a.slot === 'Q' || a.slot === 'E') g.castMagic(id);
            else if (a.slot === 'X') g.castUlt(id); }
          return n; })()""")
        await pg.wait_for_timeout(2500)
        ok(n > 0, f'se lanzan las {n} habilidades del catálogo')
        await ir(0.4, 2.2)
        # personajes
        nc = await ev("(()=>{const g=__game; for (let i=0;i<g.CHARS.length;i++) g.setChar(i,true); g.setChar(4,true); return g.CHARS.length})()")
        await pg.wait_for_timeout(800)
        ok(nc > 0, f'se pueden elegir los {nc} personajes')
        # menús
        for tecla, panel in (('KeyO', 'menu'), ('KeyP', 'admin'), ('KeyM', 'musicp')):
            await pg.keyboard.press(tecla); await pg.wait_for_timeout(300)
            abierto = await ev(f"document.getElementById('{panel}').classList.contains('open')")
            await ev(f"document.querySelectorAll('#{panel} [data-tab]').forEach(b => b.click())")
            await pg.keyboard.press(tecla); await pg.wait_for_timeout(300)
            cerrado = not await ev(f"document.getElementById('{panel}').classList.contains('open')")
            ok(abierto and cerrado, f'{tecla[-1]} abre y cierra el panel {panel}')
        # zonas de interacción con F
        for nombre, (x, z), modo in (('grimorio', (3.6, -0.6), 'abil'), ('personajes', (-3.3, -3.0), 'char')):
            await ir(x, z, 0.6); await pg.wait_for_timeout(900)
            await pg.keyboard.press('KeyF'); await pg.wait_for_timeout(500)
            abierto = await ev("__game.invOpen")
            await pg.keyboard.press('KeyF'); await pg.wait_for_timeout(300)
            ok(abierto and not await ev("__game.invOpen"), f'F abre y cierra el {nombre} en su zona')
        await ir(0.4, 2.2, 0.6); await pg.wait_for_timeout(600)
        await pg.keyboard.press('KeyF'); await pg.wait_for_timeout(300)
        ok(not await ev("__game.invOpen"), 'F no abre nada fuera de las zonas')
        # mapa (rueda hacia fuera al máximo) y vuelta
        await pg.mouse.move(480, 300)
        for _ in range(10):
            await pg.mouse.wheel(0, 400); await pg.wait_for_timeout(120)
        await pg.wait_for_timeout(800)
        en_mapa = await ev("__game.MAP.on")
        for _ in range(4):
            await pg.mouse.wheel(0, -400); await pg.wait_for_timeout(120)
        await pg.wait_for_timeout(800)
        ok(en_mapa and not await ev("__game.MAP.on"), 'el mapa se abre al alejar del todo y se cierra al acercar')
        # capturas
        for nombre, x, z, giro, zoom, hora in SITIOS:
            await ev(f"""(()=>{{const g=__game,h=g.hero;h.x={x};h.z={z};h.y=1.5;h.vx=h.vz=h.vy=0;g.cam.tx=h.x;g.cam.tz=h.z;
              g.cam.yaw=g.cam.yawT={giro};g.cam.zoom={zoom};g.cam.dist=g.cam.distT*{zoom};g.WX.day={hora}}})()""")
            await pg.wait_for_timeout(4000)
            await pg.screenshot(path=os.path.join(CAPT, nombre + '.png'))
        await nav.close()
    print('\nTODO BIEN' if not fallos else f'\n{len(fallos)} fallos', '· capturas en', CAPT)
    sys.exit(1 if fallos else 0)


asyncio.run(main())
