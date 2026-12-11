// Sube el juego a la web (game.alvaro.cloud: S3 + CloudFront) con la consola de AWS (aws) ya configurada.
// Prepara publicar/ (scripts/publicar.mjs), lo sincroniza con el bucket (los .mjs como JavaScript, que S3 no los
// reconoce solo) y vacía la caché de CloudFront para que se vea al momento. Uso: npm run web
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..'),
  OUT = join(ROOT, 'publicar'),
  BUCKET = 's3://game-alvaro-cloud',
  DISTRIBUCION = 'E258LGCNS6X4ZM',
  aws = (...a) => execFileSync('aws', a, { cwd: OUT, stdio: 'inherit' });

execFileSync(process.execPath, [join(ROOT, 'scripts', 'publicar.mjs')], { stdio: 'inherit' });
aws('s3', 'sync', '.', BUCKET, '--delete', '--exclude', '*.mjs', '--only-show-errors');
aws(
  's3',
  'sync',
  '.',
  BUCKET,
  '--exclude',
  '*',
  '--include',
  '*.mjs',
  '--content-type',
  'text/javascript; charset=utf-8',
  '--only-show-errors'
);
aws(
  'cloudfront',
  'create-invalidation',
  '--distribution-id',
  DISTRIBUCION,
  '--paths',
  '/*',
  '--query',
  'Invalidation.Id',
  '--output',
  'text'
);
console.log('Subido: https://game.alvaro.cloud (la caché tarda un minuto en vaciarse).');
