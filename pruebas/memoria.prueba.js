// Pruebas de la memoria: las reglas de funciones/memoria.js, sin Groq y sin navegador.

// ── Qué aprende de una conversación ──────────────────────────────────────────

prueba("la memoria reconoce proyectos", () => {
  const R = reglasDe("memoria");
  const r = R.extraer("Estoy desarrollando Palta", 1000);
  igual(r.categoria, "proyecto");
  igual(r.contenido, "Proyecto: Palta");
});

prueba("la memoria corta el recuerdo donde termina la frase", () => {
  const R = reglasDe("memoria");
  const r = R.extraer("Estoy creando un juego de cartas. ¿Me ayudas con las reglas?", 1000);
  igual(r.contenido, "Proyecto: un juego de cartas");
});

prueba("la memoria reconoce preferencias sin invertir su sentido", () => {
  const R = reglasDe("memoria");
  igual(R.extraer("Prefiero trabajar con música", 1000).contenido, "Prefiere: trabajar con música");
  igual(R.extraer("Me encanta dibujar dinosaurios", 1000).contenido, "Le encanta: dibujar dinosaurios");
  igual(R.extraer("No me gusta el café", 1000).contenido, "No le gusta: el café");
  igual(R.extraer("No me gusta el café", 1000).categoria, "preferencia");
});

prueba("una preferencia nueva sobre lo mismo reemplaza a la anterior", () => {
  const R = reglasDe("memoria");
  let lista = R.guardar([], R.extraer("Me gusta el café", 1000), 1000);
  lista = R.guardar(lista, R.extraer("No me gusta el café", 2000), 2000);
  igual(lista.length, 1);
  igual(lista[0].contenido, "No le gusta: el café");
});

prueba("la memoria reconoce compromisos y conserva de qué se trata", () => {
  const R = reglasDe("memoria");
  const a = R.extraer("Debo entregar el informe mañana", 1000);
  igual(a.categoria, "compromiso");
  igual(a.contenido, "Compromiso: debo entregar el informe mañana");
  igual(R.extraer("Tengo una reunión el lunes a las 9", 1000).contenido, "Compromiso: tengo una reunión el lunes a las 9");
});

prueba("«recuerda que…» guarda una nota, o el tipo de recuerdo si lo reconoce", () => {
  const R = reglasDe("memoria");
  const nota = R.extraer("Recuerda que los martes tengo inglés", 1000);
  igual(nota.categoria, "nota");
  igual(nota.contenido, "los martes tengo inglés");
  igual(nota.origen, "explicito");

  const proyecto = R.extraer("Recuerda que mi proyecto se llama Palta", 1000);
  igual(proyecto.categoria, "proyecto");
  igual(proyecto.contenido, "Proyecto: Palta");
  igual(proyecto.origen, "explicito");
});

prueba("la memoria ignora la charla sin datos que recordar", () => {
  const R = reglasDe("memoria");
  igual(R.extraer("Hola, ¿cómo estás?", 1000), null);
  igual(R.extraer("", 1000), null);
  // El nombre lo detecta conversar.js (sabe si la mascota acaba de preguntarlo).
  igual(R.extraer("Me llamo Fede", 1000), null);
});

// ── Lo que nunca guarda ──────────────────────────────────────────────────────

prueba("la memoria no guarda claves, contraseñas ni la clave de Groq", () => {
  const R = reglasDe("memoria");
  igual(R.extraer("Recuerda que mi contraseña es hola1234", 1000), null);
  igual(R.extraer("Recuerda que mi clave API es gsk_123456789", 1000), null);
  igual(R.extraer("Recuerda que gsk_ABCDEFGHIJKLMNOPQRSTUV1234", 1000), null);
  igual(R.extraer("Estoy desarrollando un bot con la clave gsk_ABCDEFGHIJKLMNOPQRSTUV1234", 1000), null);
});

prueba("editar no deja meter un secreto en un recuerdo", () => {
  const R = reglasDe("memoria");
  const r = R.extraer("Estoy desarrollando Palta", 1000);
  const lista = R.guardar([], r, 1000);
  const editada = R.editar(lista, r.id, "mi token es gsk_ABCDEFGHIJKLMNOPQRSTUV1234", 2000);
  igual(editada[0].contenido, "Proyecto: Palta");
});

// ── El nombre (lo manda conversar.js) ────────────────────────────────────────

prueba("el nombre se guarda como identidad y el nuevo reemplaza al anterior", () => {
  const R = reglasDe("memoria");
  let lista = R.guardar([], R.desdeNombre("Fede", 1000), 1000);
  lista = R.guardar(lista, R.desdeNombre("Federico", 2000), 2000);
  igual(lista.length, 1);
  igual(lista[0].categoria, "identidad");
  igual(lista[0].contenido, "Nombre: Federico");
  igual(R.desdeNombre("", 1000), null);
});

// ── Guardar, editar, olvidar, buscar ─────────────────────────────────────────

prueba("la memoria no duplica un recuerdo repetido, sólo lo refresca", () => {
  const R = reglasDe("memoria");
  let lista = R.guardar([], R.extraer("Estoy desarrollando Palta", 1000), 1000);
  lista = R.guardar(lista, R.extraer("estoy desarrollando palta", 2000), 2000);
  igual(lista.length, 1);
  igual(lista[0].actualizado, 2000);
});

prueba("cada recuerdo tiene un id propio, aunque nazcan en el mismo instante", () => {
  const R = reglasDe("memoria");
  const a = R.extraer("Estoy desarrollando Palta", 1000);
  const b = R.extraer("Estoy desarrollando Palta", 1000);
  verdadero(a.id !== b.id, `los dos recuerdos salieron con el id ${a.id}`);
});

prueba("la memoria permite editar y olvidar un recuerdo por su id", () => {
  const R = reglasDe("memoria");
  const a = R.extraer("Estoy desarrollando Palta", 1000);
  const b = R.extraer("Prefiero trabajar con música", 1000);
  const lista = R.guardar(R.guardar([], a, 1000), b, 1000);
  const editada = R.editar(lista, a.id, "Proyecto: Palta IA", 2000);
  igual(editada.length, 2);
  igual(editada.find((r) => r.id === a.id).contenido, "Proyecto: Palta IA");
  const sinA = R.eliminar(lista, a.id);
  igual(sinA.length, 1);
  igual(sinA[0].id, b.id);
});

prueba("la memoria busca por contenido y por tipo", () => {
  const R = reglasDe("memoria");
  const lista = R.guardar(R.guardar([], R.extraer("Estoy desarrollando Palta", 1000)), R.extraer("Prefiero trabajar con música", 2000));
  igual(R.buscar(lista, "palta").length, 1);
  igual(R.buscar(lista, "preferencia").length, 1);
  igual(R.buscar(lista, "").length, 2);
});

prueba("la memoria se queda con los 100 recuerdos más recientes", () => {
  const R = reglasDe("memoria");
  let lista = [];
  for (let i = 0; i < 110; i++) {
    lista = R.guardar(lista, { id: `id-${i}`, contenido: `Nota número ${i}`, categoria: "nota", origen: "manual", creado: i + 1, actualizado: i + 1 }, i + 1);
  }
  igual(lista.length, 100);
  igual(lista[0].contenido, "Nota número 10");
});

// ── Lo que viaja a la conversación ───────────────────────────────────────────

prueba("a la conversación van como mucho 30 recuerdos, con el nombre primero", () => {
  const R = reglasDe("memoria");
  let lista = R.guardar([], R.desdeNombre("Fede", 1), 1);
  for (let i = 0; i < 40; i++) {
    lista = R.guardar(lista, { id: `n-${i}`, contenido: `Nota ${i}`, categoria: "nota", origen: "manual", creado: 10 + i, actualizado: 10 + i }, 10 + i);
  }
  const textos = R.paraConversar(lista);
  igual(textos.length, 30);
  igual(textos[0], "Nombre: Fede");
  igual(textos[29], "Nota 39");
});

// ── La memoria vieja de conversar.js ─────────────────────────────────────────

prueba("la primera vez importa los recuerdos viejos, y el nombre como identidad", () => {
  const R = reglasDe("memoria");
  const lista = R.migrar(null, ["El nombre de mi humano es Fede.", "Estoy estudiando IA"], 1000);
  igual(lista.length, 2);
  igual(lista[0].categoria, "identidad");
  igual(lista[0].contenido, "Nombre: Fede");
  igual(lista[1].categoria, "nota");
  igual(lista[1].contenido, "Estoy estudiando IA");
  verdadero(lista[0].id !== lista[1].id, "los recuerdos importados repiten id");
});

prueba("la primera vez también aprende de lo que ya le contaste en la conversación", () => {
  const R = reglasDe("memoria");
  const historial = [
    { role: "user", content: "Hola" },
    { role: "assistant", content: "¡Hola! ¿En qué estás trabajando?" },
    { role: "user", content: "Estoy desarrollando B34N, un agente de ciencia" },
    { role: "assistant", content: "Yo estoy creando un poema" },
    { role: "user", content: "Me gusta programar de noche" },
    { role: "user", content: "Recuerda que mi contraseña es hola1234" },
  ];
  const lista = R.migrar(null, ["El nombre de mi humano es Fede."], 1000, historial);
  igual(lista.map((r) => r.contenido).join(" | "), "Nombre: Fede | Proyecto: B34N, un agente de ciencia | Le gusta: programar de noche");
});

prueba("al recargar no vuelve a importar ni duplica lo que ya sabe", () => {
  const R = reglasDe("memoria");
  // Primera carga: ya hay memoria nueva y su copia en el formato viejo.
  let lista = R.guardar([], R.extraer("Estoy desarrollando Palta", 1000), 1000);
  lista = R.guardar(lista, R.desdeNombre("Fede", 1000), 1000);
  const copiaVieja = R.paraConversar(lista);
  // Dos recargas seguidas.
  const historial = [{ role: "user", content: "Me encanta el té" }];
  const segunda = R.migrar(lista, copiaVieja, 2000, historial);
  const tercera = R.migrar(segunda, R.paraConversar(segunda), 3000, historial);
  igual(tercera.length, 2);
  igual(tercera.map((r) => r.id).join(","), lista.map((r) => r.id).join(","));
});
