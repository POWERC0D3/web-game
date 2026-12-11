// @ts-check
/* El servidor del online. Uso: npm run online [puerto]  (por defecto 2567). Ver servidor/arrancar.js. */
import { PROTO } from '../compartido/protocolo.js';
import { arrancarServidor } from './arrancar.js';

const PUERTO = Number(process.argv[2] || process.env.PUERTO || 2567);
await arrancarServidor(PUERTO);
console.log(`Servidor del online en ws://localhost:${PUERTO} (protocolo ${PROTO}). /salud para ver si está vivo.`);
