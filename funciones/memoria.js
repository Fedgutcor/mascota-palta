/*
 * Memoria: tu mascota aprende de lo que le cuentas y lo recuerda en este navegador.
 *
 * - No usa otra API ni gasta llamadas a Groq: reconoce frases con reglas.
 * - Aprende tu nombre (se lo avisa conversar.js), tus proyectos, lo que te gusta,
 *   lo que tienes que hacer y lo que le pidas con «recuerda que…».
 * - Nunca guarda contraseñas, claves ni la clave de Groq.
 * - En su panel (botón 🧠 Memoria) ves, buscas, corriges y borras lo que recuerda.
 * - Guarda todo en "memoria". En "recuerdos" deja los 30 que conversar.js le
 *   manda a Groq en cada mensaje (el nombre siempre va primero).
 * - Las reglas no tocan la pantalla y tienen pruebas: pruebas/memoria.prueba.js.
 */
Mascota.agregarFuncion({
  nombre: "memoria",

  reglas: {
    MAXIMO: 100,
    A_LA_CONVERSACION: 30,
    CATEGORIAS: ["identidad", "proyecto", "preferencia", "compromiso", "nota"],

    // Cómo se reconoce cada tipo de recuerdo. `armar` recibe lo que encontró la
    // expresión y devuelve el texto que se guarda.
    PATRONES: [
      {
        categoria: "proyecto",
        regex: /\b(?:estoy trabajando en|estoy desarrollando|estoy creando|estoy construyendo|mi proyecto(?: actual)? (?:es|se llama)|el proyecto se llama)\s+(.{3,180})/iu,
        armar: (m) => `Proyecto: ${m[1]}`,
      },
      {
        categoria: "preferencia",
        // El verbo se queda: «no me gusta el café» no puede volverse «el café».
        regex: /\b(no me gustan?|no soporto|prefiero|me encantan?|me gustan?)\s+(.{3,180})/iu,
        armar: (m) => {
          const verbos = {
            "no me gusta": "No le gusta",
            "no me gustan": "No le gustan",
            "no soporto": "No soporta",
            prefiero: "Prefiere",
            "me encanta": "Le encanta",
            "me encantan": "Le encantan",
            "me gusta": "Le gusta",
            "me gustan": "Le gustan",
          };
          return `${verbos[m[1].toLocaleLowerCase()]}: ${m[2]}`;
        },
      },
      {
        categoria: "compromiso",
        // El compromiso se guarda entero: «debo entregar el informe», no «el informe».
        regex: /\b((?:tengo que|debo|me comprometí a|me comprometi a|no puedo olvidar|no debo olvidar)\s+.{3,180}|tengo (?:una |un )?(?:reunión|reunion|cita|entrega|examen|parcial|presentación|presentacion|clase)\b.{0,180})/iu,
        armar: (m) => `Compromiso: ${m[1].charAt(0).toLocaleLowerCase()}${m[1].slice(1)}`,
      },
    ],

    _cuenta: 0,
    nuevoId(ahora = Date.now()) {
      this._cuenta += 1;
      return `r-${Number(ahora).toString(36)}-${this._cuenta.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    },

    limpiar(texto) {
      return String(texto || "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 240);
    },

    // Claves de API (gsk_…, sk-…) y palabras que delatan un dato que no se guarda.
    sensible(texto) {
      const t = String(texto || "");
      return (
        /\b(?:gsk|sk)[-_][A-Za-z0-9_-]{8,}/.test(t) ||
        /\b(?:contraseña|contrasena|password|clave|token|secret|api[_ -]?key|pin|tarjeta de crédito|número de tarjeta|cédula|documento de identidad|dirección de mi casa|teléfono personal)\b/i.test(t)
      );
    },

    // Las frases de un mensaje, sin las preguntas. Corta en . ! ? … seguidos de un
    // espacio, así «Node.js» o «v1.2» no se parten.
    frases(texto) {
      return String(texto || "")
        .replace(/([.!?…]+)(\s+|$)/g, "$1\u0000")
        .split("\u0000")
        .map((f) => f.trim())
        .filter((f) => f && !/\?$/.test(f) && !/^¿/.test(f));
    },

    sinCierre(texto) {
      return this.limpiar(texto).replace(/[\s.!?…,;:]+$/, "");
    },

    recuerdo(contenido, categoria, origen, ahora) {
      return { id: this.nuevoId(ahora), contenido, categoria, origen, creado: ahora, actualizado: ahora };
    },

    // Todo lo que se puede aprender de un mensaje: a lo más un recuerdo por frase.
    extraerTodos(texto, ahora = Date.now()) {
      const original = String(texto || "");
      if (!original.trim() || original.length > 500 || this.sensible(original)) return [];
      let t = original.replace(/\s+/g, " ").trim();
      let origen = "conversacion";
      const pedido = /^(?:recuerda|acu[eé]rdate(?:\s+de)?|no\s+(?:te\s+)?olvides(?:\s+de)?|anota)\s+que\s+(.+)$/iu.exec(t);
      if (pedido) {
        t = pedido[1];
        origen = "explicito";
      }
      const encontrados = [];
      for (const frase of this.frases(t)) {
        for (const p of this.PATRONES) {
          const m = p.regex.exec(frase);
          if (!m) continue;
          const partes = m.map((x) => (x === undefined ? x : this.sinCierre(x)));
          const contenido = this.limpiar(p.armar(partes));
          if (partes[partes.length - 1].length >= 3) encontrados.push(this.recuerdo(contenido, p.categoria, origen, ahora));
          break;
        }
      }
      // «Recuerda que…» sin un tipo conocido: se guarda tal cual, como nota.
      if (origen === "explicito" && !encontrados.length) {
        const nota = this.sinCierre(t);
        if (nota.length >= 3) encontrados.push(this.recuerdo(nota, "nota", origen, ahora));
      }
      return encontrados;
    },

    extraer(texto, ahora = Date.now()) {
      return this.extraerTodos(texto, ahora)[0] || null;
    },

    // El nombre lo detecta conversar.js y llega por el evento conversacion:mensaje.
    desdeNombre(nombre, ahora = Date.now()) {
      const n = this.sinCierre(nombre);
      if (!n || this.sensible(n)) return null;
      return this.recuerdo(`Nombre: ${n}`, "identidad", "conversacion", ahora);
    },

    // Valida una lista leída del navegador: tipos conocidos, sin secretos, sin
    // repetidos (por contenido o por id), ordenada del más viejo al más nuevo.
    normalizar(lista) {
      if (!Array.isArray(lista)) return [];
      const porContenido = new Map();
      const ids = new Set();
      for (const x of lista) {
        if (!x || typeof x !== "object" || !this.CATEGORIAS.includes(x.categoria) || !x.id) continue;
        const contenido = this.limpiar(x.contenido);
        if (!contenido || this.sensible(contenido) || ids.has(String(x.id))) continue;
        const creado = Number(x.creado) || 0;
        const actualizado = Number(x.actualizado) || creado;
        const clave = `${x.categoria}:${contenido.toLocaleLowerCase()}`;
        const previo = porContenido.get(clave);
        if (previo) {
          previo.actualizado = Math.max(previo.actualizado, actualizado);
          continue;
        }
        ids.add(String(x.id));
        porContenido.set(clave, { id: String(x.id), contenido, categoria: x.categoria, origen: String(x.origen || "conversacion"), creado, actualizado });
      }
      return [...porContenido.values()].sort((a, b) => a.actualizado - b.actualizado).slice(-this.MAXIMO);
    },

    objetoDe(r) {
      return r.contenido.split(": ").slice(1).join(": ").toLocaleLowerCase();
    },

    guardar(lista, nuevo, ahora = Date.now()) {
      const actual = this.normalizar(lista);
      const r = this.normalizar([nuevo])[0];
      if (!r) return actual;
      const clave = r.contenido.toLocaleLowerCase();
      const repetido = actual.find((x) => x.categoria === r.categoria && x.contenido.toLocaleLowerCase() === clave);
      if (repetido) {
        return this.normalizar(actual.map((x) => (x === repetido ? { ...x, actualizado: ahora } : x)));
      }
      const quedan = actual.filter((x) => {
        if (x.categoria !== r.categoria) return true;
        if (r.categoria === "identidad") return false; // un solo nombre: el último
        if (r.categoria === "preferencia") return this.objetoDe(x) !== this.objetoDe(r); // «me gusta X» → «no me gusta X»
        return true;
      });
      return this.normalizar([...quedan, { ...r, actualizado: ahora }]);
    },

    editar(lista, id, contenido, ahora = Date.now()) {
      const texto = this.limpiar(contenido);
      const actual = this.normalizar(lista);
      if (!texto || this.sensible(texto)) return actual;
      return this.normalizar(actual.map((x) => (x.id === id ? { ...x, contenido: texto, actualizado: ahora } : x)));
    },

    eliminar(lista, id) {
      return this.normalizar(lista).filter((x) => x.id !== id);
    },

    buscar(lista, consulta = "") {
      const q = String(consulta || "").trim().toLocaleLowerCase();
      return this.normalizar(lista).filter((x) => !q || x.contenido.toLocaleLowerCase().includes(q) || x.categoria.includes(q));
    },

    // Lo que viaja a Groq: el nombre primero y después los más recientes.
    paraConversar(lista, maximo = this.A_LA_CONVERSACION) {
      const todos = this.normalizar(lista);
      const identidad = todos.filter((x) => x.categoria === "identidad").slice(-1);
      const cupo = Math.max(0, maximo - identidad.length);
      const resto = cupo ? todos.filter((x) => x.categoria !== "identidad").slice(-cupo) : [];
      return [...identidad, ...resto].map((x) => x.contenido);
    },

    // La primera vez, trae los recuerdos que guardaba conversar.js (textos sueltos) y
    // aprende de lo que ya le habías contado en la conversación guardada.
    // Si ya hay memoria, no importa nada: así recargar no duplica.
    migrar(guardada, viejos, ahora = Date.now(), historial = []) {
      if (Array.isArray(guardada)) return this.normalizar(guardada);
      let lista = [];
      let t = ahora;
      for (const texto of Array.isArray(viejos) ? viejos : []) {
        if (typeof texto !== "string") continue;
        const nombre = /^el nombre de mi humano es\s+(.+)$/iu.exec(texto.trim());
        const r = nombre ? this.desdeNombre(nombre[1], t) : this.recuerdo(this.limpiar(texto), "nota", "anterior", t);
        if (r) lista = this.guardar(lista, r, t);
        t += 1;
      }
      for (const m of Array.isArray(historial) ? historial : []) {
        if (!m || m.role !== "user" || typeof m.content !== "string") continue;
        for (const r of this.extraerTodos(m.content, t)) lista = this.guardar(lista, r, t);
        t += 1;
      }
      return lista;
    },
  },

  iniciar(M, reglas) {
    const TIPOS = { identidad: "Tu nombre", proyecto: "Proyecto", preferencia: "Gustos", compromiso: "Pendiente", nota: "Nota" };
    let recuerdos = reglas.migrar(M.leer("memoria", null), M.leer("recuerdos", []), Date.now(), M.leer("conversacion", []));

    const estilo = document.createElement("style");
    estilo.textContent = `
      .memoria .nota { font-size: .85rem; color: var(--tinta-suave); margin: .4rem 0; }
      .memoria .error { color: var(--alerta); }
      .memoria .fila { display: flex; flex-wrap: wrap; gap: .4rem; margin-top: .5rem; align-items: center; }
      .memoria input { flex: 1; min-width: 0; font: inherit; padding: .45em .8em; border-radius: 999px;
        border: 2px solid var(--borde); background: var(--superficie); color: var(--tinta); }
      .memoria ul { list-style: none; margin: .6rem 0; padding: 0; display: flex; flex-direction: column; gap: .5rem;
        max-height: 45vh; overflow: auto; }
      .memoria li { border: 2px solid var(--borde); border-radius: 14px; padding: .5rem .6rem; }
      .memoria input[type="search"] { width: 100%; box-sizing: border-box; }
      .memoria li input { flex-basis: 100%; } /* el recuerdo en su propia línea, los botones debajo */
      .memoria li.vacia { border: none; padding: 0; }
      .memoria .tipo { font-size: .75rem; color: var(--tinta-suave); text-transform: uppercase; letter-spacing: .04em; }
    `;
    document.head.append(estilo);

    const panel = M.panel(`Memoria de ${M.nombre}`);
    panel.cuerpo.classList.add("memoria");
    const crear = (etiqueta, props = {}) => Object.assign(document.createElement(etiqueta), props);

    const ayuda = crear("p", {
      className: "nota",
      textContent: `${M.nombre} aprende de lo que le cuentas al conversar: tu nombre, tus proyectos, lo que te gusta y lo que tienes que hacer. Todo queda sólo en este navegador. La memoria nunca guarda claves ni contraseñas (la conversación sí, hasta que pulses «Borrar conversación»).`,
    });
    const busqueda = crear("input", { type: "search", placeholder: "Buscar en sus recuerdos…", maxLength: 100 });
    busqueda.setAttribute("aria-label", "Buscar recuerdos");
    const cuenta = crear("p", { className: "nota" });
    const aviso = crear("p", { className: "nota error", hidden: true });
    aviso.setAttribute("role", "alert");
    const lista = crear("ul");
    lista.setAttribute("aria-live", "polite");
    const formNuevo = crear("form", { className: "fila" });
    const entradaNueva = crear("input", { type: "text", placeholder: "Ej.: Los martes tengo inglés", maxLength: 240, autocomplete: "off" });
    entradaNueva.setAttribute("aria-label", "Nuevo recuerdo");
    formNuevo.append(entradaNueva, crear("button", { type: "submit", textContent: "Guardar" }));
    const vaciar = crear("button", { type: "button", textContent: "Olvidar todo" });
    const filaVaciar = crear("div", { className: "fila" });
    filaVaciar.append(vaciar);
    panel.cuerpo.append(ayuda, busqueda, cuenta, aviso, lista, formNuevo, filaVaciar);

    function avisar(texto) {
      aviso.textContent = texto;
      aviso.hidden = !texto;
    }

    function persistir() {
      recuerdos = reglas.normalizar(recuerdos);
      const ok = M.guardar("memoria", recuerdos) && M.guardar("recuerdos", reglas.paraConversar(recuerdos));
      if (!ok) avisar("Tu navegador no me deja guardar (¿ventana privada?): recuerdo sólo hasta que cierres la página.");
      pintar();
    }

    function pintar() {
      lista.replaceChildren();
      const total = recuerdos.length;
      cuenta.textContent = total
        ? `${total} ${total === 1 ? "recuerdo" : "recuerdos"}. A la conversación van ${Math.min(total, reglas.A_LA_CONVERSACION)}, con tu nombre primero.`
        : "";
      const visibles = reglas.buscar(recuerdos, busqueda.value).reverse(); // los más nuevos arriba
      if (!visibles.length) {
        const texto = total ? "Ningún recuerdo coincide con la búsqueda." : `Todavía no recuerdo nada. Cuéntame en qué trabajas o qué te gusta, o escríbeme «recuerda que…».`;
        lista.append(crear("li", { className: "nota vacia", textContent: texto }));
        return;
      }
      for (const r of visibles) {
        const li = crear("li");
        const form = crear("form", { className: "fila" });
        const campo = crear("input", { type: "text", value: r.contenido, maxLength: 240, autocomplete: "off" });
        campo.setAttribute("aria-label", `Editar recuerdo: ${r.contenido}`);
        const olvidar = crear("button", { type: "button", textContent: "Olvidar" });
        form.append(campo, crear("button", { type: "submit", textContent: "Guardar cambios" }), olvidar);
        form.addEventListener("submit", (e) => {
          e.preventDefault();
          if (reglas.sensible(campo.value)) {
            campo.value = r.contenido;
            avisar("Eso parece una clave o una contraseña: no la guardo.");
            return;
          }
          avisar("");
          recuerdos = reglas.editar(recuerdos, r.id, campo.value);
          persistir();
        });
        olvidar.addEventListener("click", () => {
          recuerdos = reglas.eliminar(recuerdos, r.id);
          avisar("");
          persistir();
        });
        li.append(crear("span", { className: "tipo", textContent: TIPOS[r.categoria] }), form);
        lista.append(li);
      }
    }

    // Aprende de cada mensaje que le mandas en Conversar.
    M.en("conversacion:mensaje", (dato) => {
      if (!dato) return;
      const ahora = Date.now();
      const nuevos = [reglas.desdeNombre(dato.nombre, ahora), ...reglas.extraerTodos(dato.texto, ahora)].filter(Boolean);
      if (!nuevos.length) return;
      for (const r of nuevos) recuerdos = reglas.guardar(recuerdos, r, ahora);
      persistir();
      if (nuevos.some((r) => r.origen === "explicito")) M.decir("¡Anotado! Lo voy a recordar.");
    });

    busqueda.addEventListener("input", pintar);

    formNuevo.addEventListener("submit", (e) => {
      e.preventDefault();
      const texto = entradaNueva.value.trim();
      if (!texto) return;
      if (reglas.sensible(texto)) {
        avisar("Eso parece una clave o una contraseña: no la guardo.");
        return;
      }
      avisar("");
      const ahora = Date.now();
      // Si lo reconoce (un proyecto, un gusto…) lo guarda con su tipo; si no, como nota.
      const r = reglas.extraer(texto, ahora) || reglas.recuerdo(reglas.sinCierre(texto), "nota", "manual", ahora);
      recuerdos = reglas.guardar(recuerdos, r, ahora);
      entradaNueva.value = "";
      persistir();
      M.decir("¡Anotado! Lo voy a recordar.");
    });

    vaciar.addEventListener("click", () => {
      if (!recuerdos.length) return;
      if (!confirm(`¿Seguro? ${M.nombre} va a olvidar los ${recuerdos.length} recuerdos.`)) return;
      recuerdos = [];
      avisar("");
      persistir();
      M.decir("Listo, empezamos de cero.");
    });

    M.boton({
      etiqueta: "🧠 Memoria",
      alPulsar: () => {
        panel.alternar();
        if (!panel.elemento.hidden) pintar();
      },
    });
    persistir();
  },
});
