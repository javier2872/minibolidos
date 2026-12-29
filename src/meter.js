/* El compás, igual para toda la música: así se pasa de un tema a otro sin saltos */
export const BPM = 132, // pulsos por minuto
  STEP_TIME = 60 / BPM / 4,
  BAR = 16, // semicorcheas de un compás
  LOOP = 8; // compases de cada vuelta de acordes

/* Marcas sueltas: cada `every` compases de la parte, en el compás `bar` y la semicorchea `s`; needs, lo que debe tener la parte */
export const marksAt = (marks, { part, at, s, chord }) =>
  marks.filter(m => at % m.every === m.bar && s === m.s && (!m.needs || part[m.needs])).map(m => m.make(chord.root, at));
