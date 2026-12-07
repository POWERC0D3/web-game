/* ---- canciones (música procedural) ---- */
const P5 = [0, 2, 4, 7, 9],
  M5 = [0, 3, 5, 7, 10],
  DOR = [0, 2, 3, 5, 7, 9, 10],
  MAJ = [0, 2, 4, 5, 7, 9, 11],
  PHR = [0, 1, 3, 5, 7, 8, 10],
  MIN = [0, 2, 3, 5, 7, 8, 10];
const SONGS = [
  {
    name: 'Isla flotante',
    bpm: 76,
    scale: P5,
    lead0: 72,
    progs: [
      ['Am', 'F', 'C', 'G'],
      ['F', 'G', 'Em', 'Am'],
      ['C', 'Em', 'F', 'G'],
      ['Dm', 'G', 'C', 'Am']
    ],
    lead: 'p25',
    leadVol: 0.16,
    legato: 1,
    bassW: 'triangle',
    bass: 'root5',
    arp: 'p12',
    arpPat: [0, 1, 2, 1],
    arpOct: 12,
    arpStep: 1,
    arpVol: 0.07,
    drums: { k: [0, 0, 0, 0, 0, 0, 0, 0], s: [0, 0, 0, 0, 0, 0, 0, 0], h: [0, 1, 0, 2, 0, 1, 0, 2] },
    cut: 2400,
    swing: 0
  },
  {
    name: 'Pinar en calma',
    bpm: 64,
    scale: M5,
    lead0: 69,
    progs: [
      ['Am', 'Dm', 'Em', 'Am'],
      ['Am', 'G', 'F', 'Em'],
      ['Dm', 'Am', 'G', 'Am']
    ],
    lead: 'triangle',
    leadVol: 0.2,
    legato: 1.3,
    bassW: 'triangle',
    bass: 'whole',
    arp: 'triangle',
    arpPat: [0, 2, 1, 2],
    arpOct: 12,
    arpStep: 2,
    arpVol: 0.06,
    drums: null,
    cut: 1800,
    swing: 0.12,
    bell: true
  },
  {
    name: 'Viento del molino',
    bpm: 108,
    scale: MAJ,
    lead0: 72,
    progs: [
      ['C', 'G', 'Am', 'F'],
      ['F', 'C', 'G', 'C'],
      ['C', 'F', 'G', 'G']
    ],
    lead: 'square',
    leadVol: 0.09,
    legato: 0.8,
    bassW: 'triangle',
    bass: 'root5',
    arp: 'p12',
    arpPat: [0, 2, 1, 2],
    arpOct: 12,
    arpStep: 1,
    arpVol: 0.05,
    drums: { k: [1, 0, 0, 0, 1, 0, 0, 0], s: [0, 0, 1, 0, 0, 0, 1, 0], h: [1, 1, 1, 1, 1, 1, 1, 1] },
    cut: 3000,
    swing: 0.18
  },
  {
    name: 'Pantano nocturno',
    bpm: 58,
    scale: DOR,
    lead0: 64,
    progs: [
      ['Dm', 'C', 'Dm', 'Am'],
      ['Dm', 'G', 'Dm', 'C'],
      ['Am', 'Dm', 'G', 'Am']
    ],
    lead: 'sawtooth',
    leadVol: 0.07,
    legato: 1.4,
    bassW: 'sine',
    bass: 'whole',
    arp: 'p25',
    arpPat: [0, 1, 2, 1],
    arpOct: 0,
    arpStep: 2,
    arpVol: 0.05,
    drums: { k: [1, 0, 0, 0, 0, 0, 0, 0], s: [0, 0, 0, 0, 0, 0, 0, 0], h: [0, 0, 1, 0, 0, 0, 1, 1] },
    cut: 1200,
    swing: 0.1
  },
  {
    name: 'Templo del teseracto',
    bpm: 92,
    scale: PHR,
    lead0: 69,
    progs: [
      ['Am', 'Bb', 'Am', 'Gm'],
      ['Am', 'Bb', 'C', 'Bb'],
      ['Dm', 'Bb', 'Am', 'Am']
    ],
    lead: 'p12',
    leadVol: 0.12,
    legato: 0.9,
    bassW: 'triangle',
    bass: 'root5',
    arp: 'p25',
    arpPat: [0, 1, 2, 1, 2, 1],
    arpOct: 24,
    arpStep: 1,
    arpVol: 0.05,
    drums: { k: [1, 0, 0, 1, 0, 0, 1, 0], s: [0, 0, 0, 0, 1, 0, 0, 0], h: [0, 1, 0, 1, 0, 1, 0, 1] },
    cut: 2600,
    swing: 0
  },
  {
    name: 'Tormenta arcana',
    bpm: 132,
    scale: MIN,
    lead0: 69,
    progs: [
      ['Am', 'F', 'G', 'Em'],
      ['Am', 'G', 'F', 'G'],
      ['Dm', 'Am', 'Em', 'Am']
    ],
    lead: 'square',
    leadVol: 0.1,
    legato: 0.85,
    bassW: 'p25',
    bass: 'eighths',
    arp: null,
    arpPat: [0],
    arpOct: 0,
    arpStep: 1,
    arpVol: 0,
    drums: { k: [1, 0, 0, 1, 1, 0, 0, 0], s: [0, 0, 1, 0, 0, 0, 1, 0], h: [1, 1, 1, 1, 1, 1, 1, 2] },
    cut: 3400,
    swing: 0
  },
  {
    name: 'Nana de la hoguera',
    bpm: 70,
    scale: P5,
    lead0: 76,
    progs: [
      ['C', 'Am', 'F', 'G'],
      ['F', 'C', 'G', 'C'],
      ['C', 'Em', 'Am', 'G']
    ],
    lead: 'triangle',
    leadVol: 0.15,
    legato: 1.2,
    bassW: 'triangle',
    bass: 'whole',
    arp: 'sine',
    arpPat: [0, 1, 2, 1],
    arpOct: 12,
    arpStep: 2,
    arpVol: 0.06,
    drums: null,
    cut: 1600,
    swing: 0.15,
    bell: true
  }
];
const MUS = { idx: 0, auto: true, pending: null, bar: 0, onChange: null };
try {
  const m = JSON.parse(localStorage.getItem('isla-mus') || 'null');
  if (m) {
    MUS.idx = clamp(m.idx | 0, 0, SONGS.length - 1);
    MUS.auto = m.auto !== false;
  }
} catch (e) {}
