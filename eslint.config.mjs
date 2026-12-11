// Se revisa el juego ya juntado (game-app.mjs): como todo comparte el mismo ámbito, así se detectan
// nombres sin definir o repetidos entre archivos distintos de game/.
const navegador = [
  'PerformanceObserver',
  'screen',
  'window',
  'document',
  'navigator',
  'console',
  'localStorage',
  'performance',
  'location',
  'innerWidth',
  'innerHeight',
  'addEventListener',
  'removeEventListener',
  'matchMedia',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'setTimeout',
  'clearTimeout',
  'setInterval',
  'clearInterval',
  'devicePixelRatio',
  'AudioContext',
  'webkitAudioContext',
  'OffscreenCanvas',
  'Image',
  'URL',
  'URLSearchParams',
  'Blob',
  'fetch',
  'globalThis',
  'Worker',
  'self', // (solo dentro del código de los hilos generadores del terreno, ver mundo/terreno.js)
  'TextEncoder',
  'TextDecoder'
];
const motor = ['KIT', 'PixelLook', 'makeBuilder', 'makeSculpt']; // los define engine/dist/ink-studio.bake.js
export default [
  { ignores: ['engine/**', 'tests/antiguos/**', 'tests/*.py', 'node_modules/**', 'publicar/**'] },
  // lo compartido, el servidor, los bots y las pruebas: módulos ES de Node (compartido/ tampoco usa nada de Node)
  {
    files: ['compartido/**/*.js', 'servidor/**/*.js', 'scripts/bots.mjs', 'scripts/carga.mjs', 'tests/*.mjs'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: Object.fromEntries(
        [
          'console',
          'performance',
          'process',
          'setTimeout',
          'clearTimeout',
          'setInterval',
          'clearInterval',
          'fetch',
          'Buffer'
        ].map(n => [n, 'readonly'])
      )
    },
    rules: {
      'no-undef': 'error',
      'no-redeclare': 'error',
      'no-dupe-keys': 'error',
      'no-unreachable': 'error',
      'no-const-assign': 'error',
      'no-unused-vars': 'error'
    }
  },
  {
    files: ['game-app.mjs'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: Object.fromEntries([...navegador, ...motor].map(n => [n, 'readonly']))
    },
    rules: {
      'no-undef': 'error',
      'no-redeclare': 'error',
      'no-dupe-keys': 'error',
      'no-unreachable': 'error',
      'no-const-assign': 'error'
    }
  }
];
