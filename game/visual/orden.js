// El orden nuevo se muestra al cabo de d fotogramas y dura otros d hasta el siguiente.
// Apuntar al centro de ese intervalo. Medir solo durante giros continuos, sin contar
// las pausas de sortHold ni el coste de un cambio de zona.
function adelantoGiro(estado, giro, recibido, activo, amplio = false) {
  if (!activo || Math.abs(giro) <= 1e-4 || Math.abs(giro) > 0.12 || giro * estado.giro < 0) {
    estado.duracion = estado.espera = 0;
    estado.factor = 1.5;
  } else {
    estado.duracion++;
    estado.espera++;
    if (recibido) {
      const d = estado.espera;
      estado.espera = 0;
      if (estado.duracion > 5) {
        const objetivo = Math.min(amplio ? 7 : 3, d + 0.5 * (d - 1));
        estado.factor += 0.28 * (objetivo - estado.factor);
      }
    }
  }
  estado.giro = giro;
  return estado.factor;
}

// No proyectar una cámara que ya puede haber cruzado el objeto o cambiado de dirección.
function prediccionLimitada(giro, factor, amplio) {
  if (!amplio) return factor;
  if (Math.abs(giro) > 0.12) return 0;
  return Math.min(factor, 0.1 / Math.max(1e-4, Math.abs(giro)));
}
