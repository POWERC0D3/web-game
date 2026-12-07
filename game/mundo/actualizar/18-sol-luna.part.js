  /* sol-luna: al fondo, en la parte alta de la vista; cruza de izquierda a derecha durante el día y de noche se vuelve carmesí y baja */
  {
    const az = 0.6 + WX.day * TAU,
      el = 0.34,
      dist = 34;
    const dir = [-Math.sin(az) * Math.cos(el), -Math.sin(el), -Math.cos(az) * Math.cos(el)],
      c = [dir[0] * dist, GY + dir[1] * dist, dir[2] * dist];
    rig.set('moon', mul(mul(rotM([0, 1, 0], az), rotM([1, 0, 0], -el)), rotM([0, 0, 1], t * 0.03)), [0, 0, 0], c);
  }

  rig.apply();
