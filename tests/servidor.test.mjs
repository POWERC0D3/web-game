// Pruebas del servidor del online: lo arranca en un puerto de pruebas y entra con clientes de Colyseus en Node.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@colyseus/sdk';
import { arrancarServidor } from '../servidor/arrancar.js';
import { PROTO, TXT } from '../compartido/protocolo.js';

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
