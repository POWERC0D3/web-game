// Pruebas del servidor del online: lo arranca en un puerto de pruebas y entra con clientes de Colyseus en Node.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@colyseus/sdk';
import { arrancarServidor } from '../servidor/arrancar.js';
import {
  PROTO,
  TXT,
  BYTES,
  codificarEstado,
  decodificarFoto,
  decodificarMobs,
  duenoDe,
  hora32
} from '../compartido/protocolo.js';
import { diaEn } from '../compartido/reloj.js';
import { cuantEstado, BIT } from '../compartido/cuantizar.js';
import { TIPOS_PUERTA } from '../compartido/instancias.js';

const PUERTO = 25670,
  URL = `ws://localhost:${PUERTO}`;
let servidor;
before(async () => {
  servidor = await arrancarServidor(PUERTO);
});
after(async () => {
  await servidor.gracefullyShutdown(false);
});
const entrar = (opc, mapa = 'prueba') => new Client(URL).joinOrCreate('mundo', { mapa, proto: PROTO, pj: 0, ...opc });
const espera = ms => new Promise(r => setTimeout(r, ms));

test('servidor: /salud', async () => {
  const r = await (await fetch(`http://localhost:${PUERTO}/salud`)).json();
  assert.equal(r.ok, true);
  assert.equal(r.proto, PROTO);
});
test('servidor: entrar, nombre repetido, hora y salir', async () => {
  const a = await entrar({ nombre: 'Ana' }),
    b = await entrar({ nombre: 'Ana' });
  await espera(300);
  assert.equal(a.roomId, b.roomId);
  const nombres = [...a.state.jugadores.values()].map(j => j.nombre).sort();
  assert.equal(nombres[0], 'Ana');
  assert.match(nombres[1], /^Ana#\d{4}$/);
  const ids = [...a.state.jugadores.values()].map(j => j.id);
  assert.notEqual(ids[0], ids[1]);
  const hora = await new Promise(r => {
    a.onMessage(TXT.hora, r);
    a.send(TXT.hora, { t: 123 });
  });
  assert.equal(hora.t, 123);
  assert.ok(Math.abs(hora.s - Date.now()) < 2000);
  await b.leave();
  await espera(300);
  assert.equal(a.state.jugadores.size, 1);
  await a.leave();
});
test('servidor: otra versión o nombre no válido, fuera', async () => {
  await assert.rejects(entrar({ nombre: 'Ana', proto: PROTO + 1 }), /recarga la página/);
  await assert.rejects(entrar({ nombre: '<b>' }), /Nombre/);
});
test('servidor: cada mapa, su sala', async () => {
  const a = await entrar({ nombre: 'Uno' }, 'prueba'),
    b = await entrar({ nombre: 'Dos' }, 'principal');
  assert.notEqual(a.roomId, b.roomId);
  await a.leave();
  await b.leave();
});
test('servidor: posiciones (fotos con los cercanos) y vigilancia', async () => {
  const a = await entrar({ nombre: 'Cerca' }),
    b = await entrar({ nombre: 'Otro' }),
    c = await entrar({ nombre: 'Lejos' }),
    fotos = [];
  a.onMessage(BYTES.foto, f => fotos.push(decodificarFoto(f)));
  const pose = (x, z, tp = false) => ({ x, y: 1, z, giro: 0, estado: cuantEstado('anda', { tp }), fase: 0 });
  a.sendBytes(BYTES.estado, codificarEstado(0, pose(0, 0), Date.now()));
  b.sendBytes(BYTES.estado, codificarEstado(0, pose(3, 4), Date.now()));
  c.sendBytes(BYTES.estado, codificarEstado(0, pose(500, 0), Date.now()));
  await espera(300);
  const idB = b.state.jugadores.get(b.sessionId).id,
    ult = () => fotos[fotos.length - 1];
  assert.ok(fotos.length >= 3);
  assert.deepEqual(
    ult().lista.map(p => p.id),
    [idB]
  );
  assert.equal(ult().lista[0].x, 3);
  // un salto de 100 m sin aviso no vale; con la bandera tp, sí
  b.sendBytes(BYTES.estado, codificarEstado(1, pose(100, 4), Date.now()));
  await espera(200);
  assert.equal(ult().lista[0].x, 3);
  b.sendBytes(BYTES.estado, codificarEstado(2, pose(10, 4, true), Date.now()));
  await espera(200);
  assert.equal(ult().lista[0].x, 10);
  assert.ok(ult().lista[0].estado & BIT.tp);
  // cada posición llega con la hora que le puso quien la mandó; una hora disparatada se cambia por la de llegada
  const horaDe = () => hora32(ult().t32, Date.now()) - ult().lista[0].antes,
    t0 = Date.now() - 40;
  b.sendBytes(BYTES.estado, codificarEstado(3, pose(10.5, 4), t0));
  await espera(150);
  assert.equal(horaDe(), t0);
  b.sendBytes(BYTES.estado, codificarEstado(4, pose(11, 4), Date.now() + 3600e3));
  await espera(150);
  assert.ok(Math.abs(horaDe() - Date.now()) < 300);
  await Promise.all([a.leave(), b.leave(), c.leave()]);
});
test('servidor: chat (a los demás, como texto, una línea por segundo)', async () => {
  const a = await entrar({ nombre: 'Habla' }),
    b = await entrar({ nombre: 'Oye' }),
    oidos = [],
    avisos = [];
  b.onMessage(TXT.chat, m => oidos.push(m));
  a.onMessage(TXT.chat, m => oidos.push({ ...m, mio: true }));
  a.onMessage(TXT.aviso, m => avisos.push(m));
  await espera(100);
  a.send(TXT.chat, { txt: '  hola\u0007 <b>mundo</b>  ' + 'x'.repeat(300) });
  a.send(TXT.chat, { txt: 'otra' });
  await espera(300);
  assert.equal(oidos.length, 1);
  assert.equal(oidos[0].id, a.state.jugadores.get(a.sessionId).id);
  assert.ok(oidos[0].txt.startsWith('hola  <b>mundo</b>'));
  assert.equal(oidos[0].txt.length, 200);
  assert.equal(avisos.length, 1);
  await Promise.all([a.leave(), b.leave()]);
});
test('servidor: puertas e instancias (sorteo, sala por id, cofres, se cierra al vaciarse)', async () => {
  const a = await entrar({ nombre: 'Abre' }),
    b = await entrar({ nombre: 'Mira' }),
    resp = [];
  a.onMessage(TXT.puerta, m => resp.push(m));
  b.onMessage(TXT.puerta, m => resp.push({ ...m, b: true }));
  a.send(TXT.puerta, { id: 'puerta-1' });
  await espera(400);
  assert.deepEqual(resp, [{ id: 'puerta-1', nueva: true }]);
  const P = b.state.puertas.get('puerta-1');
  assert.ok(P && TIPOS_PUERTA.includes(P.tipo) && P.semilla > 0 && P.sala);
  b.send(TXT.puerta, { id: 'puerta-1' });
  await espera(200);
  assert.deepEqual(resp[1], { id: 'puerta-1', nueva: false, b: true });
  // los dos entran en la instancia por su id
  const ia = await new Client(URL).joinById(P.sala, { nombre: 'Abre', proto: PROTO, pj: 0 }),
    ib = await new Client(URL).joinById(P.sala, { nombre: 'Mira', proto: PROTO, pj: 1 });
  await espera(200);
  assert.equal(ia.state.tipo, P.tipo);
  assert.equal(ia.state.semilla, P.semilla);
  assert.equal(ib.state.jugadores.size, 2);
  ia.send(TXT.cofre, { k: 2 });
  ia.send(TXT.cofre, { k: 2 });
  await espera(200);
  assert.deepEqual([...ib.state.abiertos], [2]);
  // se van: la instancia se cierra y la puerta también
  await ia.leave();
  await ib.leave();
  await espera(2600);
  assert.equal(b.state.puertas.has('puerta-1'), false);
  await Promise.all([a.leave(), b.leave()]);
});
test('servidor: dónde está alguien (para /tp)', async () => {
  const a = await entrar({ nombre: 'Busca' }),
    b = await entrar({ nombre: 'Lejano' }),
    resp = [];
  a.onMessage(TXT.donde, m => resp.push(m));
  await espera(200);
  const idB = b.state.jugadores.get(b.sessionId).id;
  a.send(TXT.donde, { id: idB });
  await espera(200);
  assert.deepEqual(resp[0], { id: idB, nada: true });
  b.sendBytes(BYTES.estado, codificarEstado(0, { x: 900, y: 2, z: -40, giro: 0, estado: 0, fase: 0 }, Date.now()));
  await espera(600);
  a.send(TXT.donde, { id: idB });
  await espera(200);
  assert.deepEqual(resp[1], { id: idB, x: 900, y: 2, z: -40 });
  await Promise.all([a.leave(), b.leave()]);
});
test('servidor: la hora y el clima son de la sala', async () => {
  const a = await entrar({ nombre: 'Cambia' }, 'cielo'),
    b = await entrar({ nombre: 'Mira' }, 'cielo'),
    avisos = [];
  b.onMessage(TXT.cielo, m => avisos.push(m));
  await espera(200);
  const diaSala = s => (s.horaParada ? s.horaDia : (diaEn(Date.now()) + s.horaDesfase) % 1);
  a.send(TXT.cielo, { dia: 0.5, clima: 'lluvia' });
  await espera(250);
  assert.ok(Math.abs(diaSala(b.state) - 0.5) < 0.001);
  assert.equal(b.state.clima, 'lluvia');
  assert.equal(avisos.length, 1);
  assert.equal(avisos[0].clima, 'lluvia');
  // dos por segundo como mucho; un clima que no existe no vale
  a.send(TXT.cielo, { clima: 'nieve' });
  await espera(600);
  a.send(TXT.cielo, { clima: 'nieve' });
  await espera(250);
  assert.equal(b.state.clima, 'lluvia');
  // parar la hora: se queda donde estaba; seguir: corre desde ahí
  a.send(TXT.cielo, { parada: true, clima: '' });
  await espera(250);
  assert.ok(b.state.horaParada);
  assert.ok(Math.abs(b.state.horaDia - 0.5) < 0.01);
  assert.equal(b.state.clima, '');
  await Promise.all([a.leave(), b.leave()]);
});
test('servidor: habilidades (a los demás, vigiladas)', async () => {
  const a = await entrar({ nombre: 'Lanza' }, 'habs'),
    b = await entrar({ nombre: 'Mirando' }, 'habs'),
    vistas = [];
  b.onMessage(TXT.hab, m => vistas.push(m));
  a.sendBytes(BYTES.estado, codificarEstado(0, { x: 1, y: 0, z: 1, giro: 0, estado: 0, fase: 0 }, Date.now()));
  await espera(150);
  a.send(TXT.hab, { h: 'bolt', x: 1, y: 0, z: 1, a: 0.5, t: Date.now() });
  a.send(TXT.hab, { h: 'meteor', x: 50, y: 0, z: 1, a: 0, t: Date.now() }); // (lejos de donde está: no)
  a.send(TXT.hab, { h: 'barrier', f: 'mantener', x: 1, y: 0, z: 1, a: 0, t: Date.now() });
  a.send(TXT.hab, { h: '<b>', x: 1, y: 0, z: 1, a: 0, t: Date.now() });
  await espera(250);
  const idA = a.state.jugadores.get(a.sessionId).id;
  assert.deepEqual(
    vistas.map(v => [v.id, v.h, v.f]),
    [
      [idA, 'bolt', undefined],
      [idA, 'barrier', 'mantener']
    ]
  );
  await Promise.all([a.leave(), b.leave()]);
});
test('servidor: mobs (foco, fotos, golpes, mueren y se parten)', async () => {
  const a = await entrar({ nombre: 'Cazador' }, 'mobs'),
    b = await entrar({ nombre: 'Testigo' }, 'mobs'),
    fotos = [],
    avisosA = [],
    avisosB = [];
  a.onMessage(BYTES.mobs, m => fotos.push(decodificarMobs(m)));
  a.onMessage(TXT.mob, m => avisosA.push(m));
  b.onMessage(TXT.mob, m => avisosB.push(m));
  b.onMessage(BYTES.mobs, () => {});
  const pose = { x: 0, y: 0, z: 0, giro: 0, estado: 0, fase: 0 };
  a.sendBytes(BYTES.estado, codificarEstado(0, pose, Date.now()));
  b.sendBytes(BYTES.estado, codificarEstado(0, { ...pose, x: 3 }, Date.now()));
  // un foco de un slime grande, en suelo llano (rejilla de 61 × 61 a 0,5 m, a 123,45 m), a 10 m: se llena solo
  const n = 61, // (una rejilla grande: más de 4 KB)
    rej = { x0: -5, z0: -15, paso: 0.5, n, h: new Array(n * n).fill(12345) },
    foco = { clave: 'prueba-1', mob: 'slime', opc: { color: 'azul', tam: 'g' }, p: [10, 0, 0], r: 0, max: 1, cada: 30 };
  a.send(TXT.mob, { foco: { ...foco, rej } });
  a.send(TXT.mob, { foco: { ...foco, rej } }); // (repetido: no cambia nada)
  a.send(TXT.mob, { foco: { ...foco, clave: 'roto', rej: { ...rej, n: 500 } } }); // (no vale)
  await espera(600);
  assert.equal(a.state.mobs.size, 1);
  const [[id, M]] = [...a.state.mobs.entries()];
  assert.equal(M.tipo, 'slime');
  assert.deepEqual(JSON.parse(M.opc), { color: 'azul', tam: 'g' });
  assert.equal(M.vida, 6);
  const ult = fotos.at(-1);
  assert.ok(fotos.length >= 1, 'llegan fotos de mobs (los quietos, solo al cambiar o cada segundo)');
  assert.equal(ult.lista.length, 1);
  assert.equal(ult.lista[0].id, Number(id));
  assert.ok(
    Math.abs(ult.lista[0].x - 10) < 4 && Math.abs(ult.lista[0].y - 123.45) < 0.2,
    'en su sitio, sobre el suelo'
  );
  // golpes: los cuenta el servidor; el otro ve el destello; al morir, todos lo saben y salen los hijos
  a.send(TXT.mob, { golpes: [[Number(id), 2, 1, 0, 2]] });
  await espera(200);
  assert.equal(a.state.mobs.get(id).vida, 4);
  assert.deepEqual(avisosB, [{ golpe: Number(id) }]);
  assert.equal(avisosA.length, 0);
  await espera(400); // (que caiga: sin inmunidad, pero que llegue el siguiente)
  a.send(TXT.mob, { golpes: [[Number(id), 9, 1, 0, 2]] });
  await espera(300);
  assert.ok(avisosA.some(m => m.muere === Number(id)));
  assert.ok(avisosB.some(m => m.muere === Number(id)));
  const hijos = [...a.state.mobs.values()];
  assert.ok(hijos.length === 2 || hijos.length === 3, 'se parte en 2 o 3');
  assert.ok(hijos.every(h => JSON.parse(h.opc).tam === 'm' && JSON.parse(h.opc).color === 'azul'));
  // un golpe desde lejos no vale
  b.sendBytes(BYTES.estado, codificarEstado(1, { ...pose, x: 3, z: 30 }, Date.now() + 1));
  await espera(150);
  const [idH, H] = [...a.state.mobs.entries()][0];
  b.send(TXT.mob, { golpes: [[Number(idH), 1, 1, 0, 1]] });
  await espera(200);
  assert.equal(H.vida, 3);
  const salud = await (await fetch(`http://localhost:${PUERTO}/salud`)).json();
  assert.ok(salud.mobs >= 2 && salud.mobsBytes > 0);
  await Promise.all([a.leave(), b.leave()]);
});
test('servidor: puesto a mano (entidades y mobs)', async () => {
  const a = await entrar({ nombre: 'Pone' }, 'amano'),
    b = await entrar({ nombre: 'Ve' + 'Todo' }, 'amano'),
    fotos = [];
  a.onMessage(BYTES.mobs, m => fotos.push(decodificarMobs(m)));
  b.onMessage(BYTES.mobs, () => {});
  a.sendBytes(BYTES.estado, codificarEstado(0, { x: 0, y: 0, z: 0, giro: 0, estado: 0, fase: 0 }, Date.now()));
  await espera(150);
  // entidades: crear, cambiar, borrar; una que no vale (lejos, prototipo raro) no entra
  a.send(TXT.ent, { id: 'casa-3-ab', datos: { proto: 'casa', pos: [1, 0, 2], giro: 0.5, escala: 1.2 } });
  a.send(TXT.ent, { id: 'lejos-1', datos: { proto: 'casa', pos: [500, 0, 0] } });
  a.send(TXT.ent, { id: 'raro-1', datos: { proto: '<b>', pos: [1, 0, 1] } });
  await espera(250);
  assert.deepEqual([...b.state.ents.keys()], ['casa-3-ab']);
  assert.deepEqual(JSON.parse(b.state.ents.get('casa-3-ab').datos), {
    proto: 'casa',
    pos: [1, 0, 2],
    giro: 0.5,
    escala: 1.2
  });
  a.send(TXT.ent, { id: 'casa-3-ab', borrar: true });
  await espera(250);
  assert.equal(b.state.ents.get('casa-3-ab').borrada, true);
  // mobs: crear uno suelto, moverlo y borrarlo
  const n = 9,
    rej = x0 => ({ x0, z0: -2, paso: 0.5, n, h: new Array(n * n).fill(0) });
  a.send(TXT.mob, { crear: { tipo: 'animal', opc: { especie: 'cerdo' }, pos: [2, 0, 0], rej: rej(0) } });
  await espera(300);
  const [[id, M]] = [...b.state.mobs.entries()];
  assert.equal(M.tipo, 'animal');
  assert.equal(JSON.parse(M.opc).especie, 'cerdo');
  a.send(TXT.mob, { mover: { id: Number(id), pos: [10, 0, 0], rej: rej(8) } });
  await espera(400);
  const p = fotos.at(-1).lista.find(o => o.id === Number(id));
  assert.ok(Math.abs(p.x - 10) < 1.5, 'movido');
  a.send(TXT.mob, { borrar: Number(id) });
  await espera(250);
  assert.equal(b.state.mobs.size, 0);
  await Promise.all([a.leave(), b.leave()]);
});
test('servidor: gestos (a los demás) y cambio de personaje (en el estado)', async () => {
  const a = await entrar({ nombre: 'Saluda' }, 'gestos'),
    b = await entrar({ nombre: 'Mira' }, 'gestos'),
    vistos = [];
  b.onMessage(TXT.gesto, m => vistos.push(m));
  a.send(TXT.gesto, { g: [0.1, 0, 0, 0.3] });
  a.send(TXT.gesto, { g: [9] }); // (demasiado grande: no)
  a.send(TXT.pj, { pj: 3 });
  a.send(TXT.pj, { pj: 1.5 }); // (no)
  await espera(250);
  const idA = a.state.jugadores.get(a.sessionId).id;
  assert.deepEqual(vistos, [{ id: idA, g: [0.1, 0, 0, 0.3] }]);
  assert.equal(b.state.jugadores.get(a.sessionId).pj, 3);
  await Promise.all([a.leave(), b.leave()]);
});
test('servidor: islas (el dueño la abre, los demás la visitan, cerrada, se va el dueño)', async () => {
  const secreto = 'mi-secreto-largo',
    dueno = duenoDe(secreto),
    isla = opc => new Client(URL).joinOrCreate('isla', { proto: PROTO, pj: 0, ...opc }),
    visitar = opc => new Client(URL).join('isla', { proto: PROTO, pj: 0, dueno, ...opc });
  assert.match(dueno, /^[0-9a-f]{16}$/);
  await assert.rejects(visitar({ nombre: 'Pronto' }), /no está|no existe|not found|no rooms/i);
  await assert.rejects(isla({ nombre: 'Falso', dueno, secreto: 'otro' }), /dueño/);
  const a = await isla({ nombre: 'Duena', dueno, secreto });
  a.send(TXT.isla, { ficha: JSON.stringify({ ents: { version: 1, entidades: [] }, bloqueados: ['hueso'] }) });
  await espera(200);
  const lista = await (await fetch(`http://localhost:${PUERTO}/islas`)).json();
  assert.ok(lista.some(i => i.dueno === dueno && i.nombre === 'Duena' && i.jugadores === 1));
  const b = await visitar({ nombre: 'Visita' }),
    salida = new Promise(ok => b.onLeave(ok));
  await espera(250);
  assert.equal(b.roomId, a.roomId);
  assert.deepEqual(JSON.parse(b.state.ficha).bloqueados, ['hueso']);
  // el visitante no cambia nada; el dueño sí
  b.send(TXT.ent, { id: 'x-1', datos: { proto: 'casa', pos: [0, 0, 0] } });
  a.send(TXT.ent, { id: 'y-1', datos: { proto: 'casa', pos: [0, 0, 0] } });
  await espera(250);
  assert.deepEqual([...b.state.ents.keys()], ['y-1']);
  // cerrada: no entra nadie más
  a.send(TXT.isla, { privada: true });
  await espera(200);
  await assert.rejects(visitar({ nombre: 'Tarde' }), /cerrada/);
  // se va la dueña: fuera los visitantes
  await a.leave();
  assert.equal(await salida, 4100);
});
test('servidor: vida y PvP (golpes entre jugadores cercanos, daño de mobs, caer)', async () => {
  const a = await entrar({ nombre: 'Atacante' }, 'pvp'),
    b = await entrar({ nombre: 'Blanco' }, 'pvp'),
    c = await entrar({ nombre: 'Lejano', vida: 99 }, 'pvp'),
    d = await entrar({ nombre: 'Herido', vida: 12 }, 'pvp'),
    oidoA = [],
    oidoB = [];
  a.onMessage(TXT.jug, m => oidoA.push(m));
  b.onMessage(TXT.jug, m => oidoB.push(m));
  for (const s of [c, d]) s.onMessage(TXT.jug, () => {});
  const pose = x => codificarEstado(0, { x, y: 0, z: 0, giro: 0, estado: 0, fase: 0 }, Date.now());
  a.sendBytes(BYTES.estado, pose(0));
  b.sendBytes(BYTES.estado, pose(2));
  c.sendBytes(BYTES.estado, pose(200));
  d.sendBytes(BYTES.estado, pose(4));
  await espera(200);
  const id = s => s.state.jugadores.get(s.sessionId).id,
    vida = s => a.state.jugadores.get(s.sessionId).vida;
  // al entrar se trae la vida de la sala anterior, pero nunca más que la llena
  assert.equal(vida(c), 30);
  assert.equal(vida(d), 12);
  a.send(TXT.jug, { golpes: [[id(b), 5, 1, 0, 3]] });
  a.send(TXT.jug, { golpes: [[id(c), 5, 1, 0, 3]] }); // (lejos: no)
  a.send(TXT.jug, { golpes: [[id(a), 5, 1, 0, 3]] }); // (a sí mismo: no)
  b.send(TXT.jug, { dano: 3 }); // (lo que le ha quitado un mob)
  await espera(250);
  assert.deepEqual(oidoB[0], { golpe: id(a), dano: 5, d: [1, 0], emp: 3 });
  assert.equal(vida(b), 22);
  assert.equal(vida(c), 30);
  assert.equal(vida(a), 30);
  // a 0 cae, y todos lo saben; a quien ha caído ya no se le puede golpear
  a.send(TXT.jug, {
    golpes: [
      [id(b), 99, 0, 1, 0],
      [id(b), 8, 0, 1, 0],
      [id(b), 8, 0, 1, 0]
    ]
  });
  await espera(250);
  assert.equal(vida(b), 0);
  assert.deepEqual(oidoA.at(-1), { muere: id(b), por: id(a) });
  assert.equal(oidoB.filter(m => m.golpe).length, 4); // (99 se queda en COMBATE.danoMax: 22 − 8 − 8 − 8)
  a.send(TXT.jug, { golpes: [[id(b), 5, 0, 1, 0]] });
  await espera(150);
  assert.equal(oidoB.filter(m => m.golpe).length, 4); // (99 se queda en COMBATE.danoMax: 22 − 8 − 8 − 8)
  await Promise.all([a.leave(), b.leave(), c.leave(), d.leave()]);
});

test('Huerto: la Mano comparte vida, despertar y muerte entre dos jugadores', async () => {
  const a = await entrar({ nombre: 'Aurora' }, 'meridiano'),
    b = await entrar({ nombre: 'Sol' }, 'meridiano');
  const avisos = [];
  try {
    for (const c of [a, b]) {
      c.onMessage(BYTES.mobs, () => {});
      c.onMessage(TXT.mob, m => avisos.push(m));
      c.sendBytes(
        BYTES.estado,
        codificarEstado(0, { x: -2800, y: 13, z: -2600, giro: 0, estado: 0, fase: 0 }, Date.now())
      );
      c.send(TXT.mob, {
        foco: {
          clave: 'huer-jefe',
          mob: 'mano',
          p: [-2800, 13, -2605],
          r: 0,
          max: 1,
          cada: 30,
          opc: {},
          rej: { x0: -2805, z0: -2610, paso: 0.5, n: 21, h: new Array(441).fill(1300) }
        }
      });
    }
    await espera(600);
    assert.equal(a.state.mobs.size, 1);
    const [[id, jefe]] = [...b.state.mobs.entries()];
    assert.equal(jefe.compas, 'quieto');
    assert.ok(jefe.turno);
    a.send(TXT.mob, { golpes: [[+id, 1, 1, 0, 1]] });
    await espera(350);
    assert.equal(jefe.vida, 119);
    assert.equal(jefe.compas, 'despertar');
    assert.equal(jefe.turno, a.state.mobs.get(id).turno);
    for (let i = 0; i < 3; i++) {
      b.send(TXT.mob, { golpes: Array.from({ length: 5 }, () => [+id, 9, 0, 1, 0]) });
      await espera(160);
    }
    await espera(250);
    assert.equal(jefe.vida, 0);
    assert.equal(jefe.compas, 'derrumbe');
    assert.equal(avisos.filter(o => o.muere === +id && o.largo).length, 2);
  } finally {
    await Promise.all([a.leave(), b.leave()]);
  }
});
