  /* sol-luna: al fondo, en la parte alta de la vista; cruza de izquierda a derecha durante el día y de noche se vuelve carmesí y baja */
  {
    const az = 0.6 + WX.day * TAU,
      el = 0.34,
      dist = 34;
    const dir = [-Math.sin(az) * Math.cos(el), -Math.sin(el), -Math.cos(az) * Math.cos(el)],
      c = [dir[0] * dist, GY + dir[1] * dist, dir[2] * dist];
    // siempre de cara a la cámara: así el halo queda justo detrás del disco y el contorno sigue su borde redondo desde cualquier ángulo
    const cp = Math.cos(RC.pitch),
      eye = [RC.tx + Math.sin(RC.yaw) * cp * RC.dist, RC.ty + Math.sin(RC.pitch) * RC.dist, RC.tz + Math.cos(RC.yaw) * cp * RC.dist],
      fz = norm([eye[0] - c[0], eye[1] - c[1], eye[2] - c[2]]),
      fx = norm(cross([0, 1, 0], fz)),
      fy = cross(fz, fx);
    const face = [fx[0], fy[0], fz[0], fx[1], fy[1], fz[1], fx[2], fy[2], fz[2]];
    rig.set('moon', mul(face, rotM([0, 0, 1], t * 0.03)), [0, 0, 0], c);
  }

  rig.apply();
