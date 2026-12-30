/* Bloque Prospectiva: lo publicado en el Observatorio Nacional de Prospectiva de CEPLAN, ordenado. Los títulos, temas y
   archivos vienen de datos/observatorio.json, y el texto y los gráficos de cada ficha, de datos/capas: los genera recolectar.py
   en cada vuelta. Lo que falte en esa copia se pide en directo al Observatorio. Usa las funciones comunes de app.js. */
"use strict";

const OBS = "https://observatorio.ceplan.gob.pe";

/* Contenido de cada pestaña: lista del catálogo, nombre del botón, nombre de una ficha, página del Observatorio y qué es
   (definición del propio Observatorio). */
const SECCIONES = {
  tendencias: [
    ["f7", "Megatendencias", "Megatendencia", "megatendencia", "Grandes fuerzas de cambio de escala global, que poseen el potencial de afectar el desarrollo de las regiones inclusive más allá del 2030."],
    ["f11", "Globales", "Tendencia global", "tendencia-global", "Fenómeno de escala mundial consistente en el tiempo, que interactúa o que podría incidir en el desarrollo nacional actual y hacia el mediano o largo plazo."],
    ["f5", "Nacionales", "Tendencia nacional", "tendencia-nacional", "Fenómeno consistente en el tiempo que se manifiesta en el país y que incide en el desarrollo nacional, en la actualidad y en el mediano o largo plazo."],
    ["f12", "Territoriales", "Tendencia territorial", "tendencia-territorial", "Fenómeno que tiene lugar al interior del país, en o entre las regiones, el cual es consistente en el tiempo."],
    ["f13", "Sectoriales", "Tendencia sectorial", "tendencia-sectorial", "Fenómeno consistente en el tiempo que se manifiesta en un sector determinado e incide en su desarrollo actual y en el mediano o largo plazo."]],
  riesgos: [
    ["f6", "Riesgos nacionales", "Riesgo nacional", "riesgo-global", "Condiciones o eventos potenciales que, de ocurrir, tendrían un impacto negativo sobre el bienestar de la población peruana o el desarrollo nacional."],
    ["f4", "Oportunidades nacionales", "Oportunidad nacional", "oportunidad-global", "Condiciones o eventos que favorecen el proceso de construcción de futuro deseable para el bienestar de la población o el desarrollo nacional."],
    ["f22", "Riesgos territoriales", "Riesgo territorial", "riesgo-territorial", "Condiciones o eventos potenciales que, de ocurrir, tendrían un impacto negativo sobre el bienestar de la población regional o el desarrollo territorial."],
    ["f23", "Oportunidades territoriales", "Oportunidad territorial", "oportunidad-territorial", "Condiciones o eventos que favorecen el proceso de construcción de futuro deseable para el bienestar de la población o el desarrollo regional."]],
  futuros: [
    ["eventos", "Eventos futuros", "Evento futuro", "evento", "¿Qué eventos futuros afectarían el desarrollo nacional? Cada uno se ubica por periodo y por objetivo nacional del PEDN."],
    ["f9", "Escenarios de largo plazo", "Escenario de largo plazo", "escenario", "Narrativas construidas sobre la base de futuros alternativos, sustentados por diferentes visiones que facilitan la identificación de posibles problemas u oportunidades."],
    ["f14", "Escenarios del PEDN", "Escenario del PEDN", "escenario", "Posibles contextos que representen desafíos para el desarrollo sostenible del país, planteados en el Plan Estratégico de Desarrollo Nacional al 2050."],
    ["f20", "Fuerzas primarias", "Fuerza primaria", "", ""]],
  publicaciones: [
    ["publicaciones", "Publicaciones", "Publicación", "publicacion", "Estudios, informes, guías y reportes de CEPLAN, con su archivo para descargar."],
    ["actualidad", "Actualidad", "Actualidad", "actualidad", "Noticias y estudios de prospectiva que difunde el Observatorio."],
    ["encuentros", "Encuentros", "Encuentro", "encuentro", "Foros, cursos y eventos de prospectiva que difunde el Observatorio."],
    ["foros", "Foros del Futuro", "Foro del Futuro", "forosdelfuturo", "Discuten y reflexionan sobre la situación actual y perspectivas a futuro de una temática priorizada."],
    ["podcast", "Pódcast", "Episodio", "podcast", "Informa sobre las fuerzas de cambio, a nivel global y nacional, que afectan al Perú."]]
};
const SECCION = Object.fromEntries(Object.entries(SECCIONES).flatMap(([p, l]) => l.map(([k, varios, uno, pagina, que]) => [k, { p, varios, uno, pagina, que }])));
/* Clases de evento futuro, con la definición del Observatorio. */
const CLASES_EVENTO = {
  SD: ["Señal débil", "Indicio temprano y poco visible de un posible cambio futuro con alta incertidumbre."],
  RD: ["Ruptura o disrupción", "Cambio abrupto y profundo que altera significativamente el curso de un sistema o una tendencia establecida."],
  CS: ["Carta salvaje", "Evento poco probable, pero de alto impacto que puede transformar escenarios de forma inesperada."],
  EC: ["Evento catastrófico", "Fenómeno extremo con efectos devastadores e inmediatos que provocan crisis graves y generalizadas."],
  TE: ["Tecnología emergente", "Innovaciones en las etapas iniciales de desarrollo, con gran potencial para impactar en la sociedad y la economía."]
};
const AZULES = ["#dbe6f1", "#b3cce4", "#7fa8d0", "#4a80b6", "#1f5a96"];
const FIGURA = {
  SD: '<circle r="5.5"/>', RD: '<path d="M0-7.4 7.4 0 0 7.4-7.4 0z"/>', CS: '<path d="M0-6.8 6.8 5.4H-6.8z"/>',
  EC: '<rect x="-5.2" y="-5.2" width="10.4" height="10.4"/>', TE: '<circle r="4.4" class="hueca"/>'
};
const BAJAR = '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v8M4.6 7 8 10.4 11.4 7M2.5 13.5h11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const enLista = k => SECCION[k].p === "tendencias" && k !== "f7" ? `Tendencias ${SECCION[k].varios.toLowerCase()}` : SECCION[k].varios;
const esEdicion = k => k === "f6" || k === "f4";
const esTerritorial = k => k === "f12" || k === "f22" || k === "f23";
const cambiaVista = k => esEdicion(k) || k === "eventos" || k === "f5";  // se ve como gráfico o como lista
const soloVista = v => v.lista === "f7" ? C.rel.size > 0 : (esEdicion(v.lista) || v.lista === "eventos") && v.vista === "grafico";
const enMosaico = v => v.lista === "f13" || v.lista === "f5" && v.vista === "grafico";
const conBarras = k => k === "f11" ? C.rel.size > 0 : k === "f13" && C.delSector.size > 0;
const porAnio = k => k === "publicaciones" || k === "actualidad" || k === "encuentros";
const nombreDep = d => d === "26" ? "Lima Metropolitana" : DEPARTAMENTOS[+d - 1] || "";
const horizonte = e => `${e} - ${e + 10}`;
const fechaLarga = f => f?.length === 10 ? `${dia(f)} ${f.slice(0, 4)}` : f || "";
const claveTitulo = t => sinTildes(t).replace(/[^a-z0-9]/g, "");

/* ------------------------------------------------------------ catálogo */
let C = null, _pidiendo = null;

async function cargarCatalogo() {
  const huella = D.bloques.observatorio?.huella || "";
  if (C && C.huella === huella) return C;
  _pidiendo ??= pedir(`datos/observatorio.json?v=${huella}`).then(ordenarCatalogo).finally(() => { _pidiendo = null; });
  return C = await _pidiendo;
}

function ordenarCatalogo({ huella, partes: p, mas = {} }) {
  const juntar = pares => pares.reduce((m, [a, b]) => m.set(a, [...(m.get(a) || []), b]), new Map());
  const puntos = new Map(p.puntos.map(([id, prob, imp]) => [id, { prob, imp }]));
  const temasPub = juntar(p.tema_de), clasesPub = juntar(p.clase_de), idTema = new Map(p.temas.map(([id, n]) => [sinTildes(n), id]));
  const c = { huella, listas: {}, indice: new Map(), temas: new Map(p.temas.map(([id, nombre, color]) => [id, { nombre, color }])),
    sectores: new Map(p.sectores), periodos: new Map(p.periodos), objetivos: new Map(p.objetivos), clases: new Map(p.clases),
    ediciones: Object.fromEntries(["f6", "f4"].map(k => [k, p.ediciones.filter(e => "f" + e[0] === k)
      .map(([, desde, informe]) => ({ desde, informe })).sort((a, b) => a.desde - b.desde)])) };
  for (const [k, l] of Object.entries(p)) {
    if (!/^f\d+$/.test(k) && !(k in SECCION)) continue;
    c.listas[k] = l.map(f => {
      const n = +f.cod.replace(/\D/g, ""), x = { ...f, lista: k, temas: f.tema ? [f.tema] : [] };
      if (k === "publicaciones") { x.temas = temasPub.get(n) || []; x.clases = clasesPub.get(n) || []; }
      if (k === "foros") x.temas = [idTema.get(sinTildes(f.nombre_tema || ""))].filter(Boolean);
      if (esEdicion(k)) Object.assign(x, puntos.get(f.id));
      if (k === "f8" || k === "f18" || k === "f24")
        x.clase = f.clase || (k === "f24" ? "TE" : { c: "CS", e: "EC", r: "RD" }[f.cod[0].toLowerCase()] || "SD");
      x.busca = sinTildes([f.tit, f.corto, f.etq, f.de, nombreDep(f.dep)].join(" "));
      return x;
    }).sort(esEdicion(k) ? (a, b) => (b.imp || 0) - (a.imp || 0) || (b.prob || 0) - (a.prob || 0)
      : (a, b) => (b.fecha || "").localeCompare(a.fecha || "") || a.tit.localeCompare(b.tit));
  }
  c.listas.eventos = [...c.listas.f8, ...c.listas.f18, ...c.listas.f24].sort((a, b) => b.fecha.localeCompare(a.fecha));
  for (const l of Object.values(c.listas)) for (const f of l) c.indice.set(f.cod, f);
  // relación entre megatendencias y tendencias globales, tendencias de cada sector, series y reportes para descargar
  c.rel = new Map();
  for (const [m, t, n] of p.relaciones || []) if (n > 1 && c.indice.has(m) && c.indice.has(t)) c.rel.set(m, (c.rel.get(m) || new Map()).set(t, n));
  c.nivel = (m, t) => c.rel.get(m)?.get(t) || 0;
  c.delSector = new Map(Object.entries(mas.sector || {}).map(([s, l]) => [s, new Set(l)]));
  for (const [s, l] of c.delSector) for (const cod of l) { const f = c.indice.get(cod); if (f?.lista === "f13") f.sec ??= +s; }
  for (const [cod, [titulo, unidad, nombre, puntos]] of Object.entries(mas.panel || {})) if (c.indice.has(cod)) c.indice.get(cod).serie = { titulo, unidad, nombre, puntos };
  c.reportes = new Map([...(p.reportes_dep || []).map(([t, d, u]) => [`f${t}/${String(d).padStart(2, "0")}`, u]), ...(p.reportes_sec || []).map(([s, u]) => [`f13/${s}`, u])].filter(([, u]) => u));
  return c;
}

const edicionActual = k => C.ediciones[k].at(-1).desde;
const vigentes = k => esEdicion(k) ? C.listas[k].filter(f => f.ed === edicionActual(k)) : C.listas[k];
const listaDe = f => ["f8", "f18", "f24"].includes(f.lista) ? "eventos" : f.lista;
const color = f => C.temas.get(f.temas[0])?.color || "var(--eje)";
const punto = c => `<i class="tema" style="background:${c}"></i>`;

/* Qué es, dónde y de cuándo: la línea gris de cada elemento. */
function donde(f, corta) {
  const k = listaDe(f), fecha = fechaLarga(f.fecha);
  if (corta && esEdicion(k)) return f.prob ? `Probabilidad ${nf(f.prob, 1)}, impacto ${nf(f.imp, 1)}` : "";
  if (corta && esTerritorial(k)) return nombreDep(f.dep);
  return [esTerritorial(k) ? nombreDep(f.dep) : k === "f13" ? C.sectores.get(f.sec) : k === "eventos" ? (corta ? CLASES_EVENTO[f.clase][0] : C.periodos.get(f.per))
    : f.de || (f.ep ? `N.° ${f.ep}` : ""), corta && k === "eventos" ? "" : fecha].filter(Boolean).join(", ");
}

/* ------------------------------------------------------------ explorador: filtros, lista o gráfico, y ficha */
const estadoNuevo = (lista, mas) => ({ lista, tema: 0, lugar: "", ed: 0, q: "", archivo: false, obj: 0, clase: "", anio: "", desde: 0, cod: "", vista: "grafico", ...mas });
const estadoDe = f => estadoNuevo(listaDe(f), { cod: f.cod, ed: f.ed || 0, lugar: esTerritorial(f.lista) ? f.dep : "", buscarPagina: true });
const V = Object.fromEntries(Object.keys(SECCIONES).map(p => [p, estadoNuevo(SECCIONES[p][0][0])]));

/* Fichas entre las que se filtra. Un sector reúne sus tendencias y las nacionales que el Observatorio le vincula; una
   megatendencia, las globales con las que se relaciona. */
function universo(v) {
  const l = C.listas[v.lista], mega = v.lista === "f7" && soloVista(v) ? v.mega : v.lista === "f11" ? v.lugar : "";
  if (mega) return [...(v.lista === "f7" ? [C.indice.get(mega)] : []), ...relacionadas(mega).map(([f]) => f)];
  if (v.lista === "f13" && v.lugar && C.delSector.has(v.lugar)) return [...l, ...C.listas.f5].filter(f => C.delSector.get(v.lugar).has(f.cod));
  return v.lugar ? l.filter(f => (f.dep || String(f.sec)) === v.lugar) : l;
}
function cumple(f, v, sinTema) {
  const q = sinTildes(v.q);
  return (sinTema || !v.tema || f.temas.includes(v.tema)) && (!v.ed || f.ed === v.ed) && (!v.obj || f.obj === v.obj)
    && (!v.clase || f.clase === v.clase || f.clases?.includes(+v.clase)) && (!v.anio || f.fecha?.startsWith(v.anio)) && (!v.archivo || f.arch)
    && (!q || q.split(/\s+/).every(x => f.busca.includes(x)));
}
const filtradas = (v, sinTema) => universo(v).filter(f => cumple(f, v, sinTema));

async function explorar(p) {
  const caja = $(p);
  if (!caja.firstChild) caja.innerHTML = '<p class="lectura">Cargando el contenido del Observatorio…</p>';
  try { await cargarCatalogo(); } catch {
    if (!C) { caja.innerHTML = `<p class="lectura">El contenido del Observatorio no está disponible por ahora. Puedes verlo en ${aFuente("su página", OBS)}.</p>`; return; }
  }
  if (caja.hidden) return;
  const directa = C.indice.get(V[p].ruta);  // ficha pedida en la dirección
  if (directa && SECCION[listaDe(directa)].p === p) { V[p] = estadoDe(directa); caja.dataset.armada = ""; }
  delete V[p].ruta;
  if (caja.dataset.armada !== C.huella + V[p].lista) armar(p);
  listar(p);
}

function armar(p) {
  const v = V[p], k = v.lista, caja = $(p), { uno } = SECCION[k], foco = caja.contains(document.activeElement) && document.activeElement.dataset.filtro;
  if (esEdicion(k) && !v.ed) v.ed = edicionActual(k);
  const [que, todos, lugares] = esTerritorial(k) ? ["Departamento", "Todo el Perú", [...Array(26)].map((_, i) => String(i + 1).padStart(2, "0")).map(d => [d, nombreDep(d)]).sort((a, b) => a[1].localeCompare(b[1]))]
    : k === "f13" ? ["Sector", "Todos los sectores", [...C.sectores].map(([id, n]) => [String(id), n])]
    : k === "f11" && C.rel.size ? ["Megatendencia", "Todas las megatendencias", porCodigo(C.listas.f7).map(f => [f.cod, nombreCorto(f)])] : [];
  const opciones = (l, actual) => l.map(([id, n]) => `<option value="${esc(id)}" ${String(id) === String(actual) ? "selected" : ""}>${esc(n)}</option>`).join("");
  caja.innerHTML = `<div class="filtros">
      <div class="segmento" role="group" aria-label="Contenido">${SECCIONES[p].map(([c, nombre]) =>
        `<button type="button" data-lista="${c}" aria-pressed="${c === k}">${nombre} <small>${nf(vigentes(c).length)}</small></button>`).join("")}</div>
      ${cambiaVista(k) ? `<div class="segmento" role="group" aria-label="Vista"><button type="button" data-vista="grafico">${k === "eventos" ? "Radar" : k === "f5" ? "Gráficos" : "Mapa"}</button><button type="button" data-vista="lista">Lista</button></div>` : ""}
      ${esEdicion(k) ? `<select data-filtro="ed" aria-label="Edición">${opciones([...C.ediciones[k]].reverse().map(e => [e.desde, horizonte(e.desde)]), v.ed)}</select>
        <button type="button" data-cambio title="Recorre las ediciones y muestra cómo se movió cada punto">Ver el cambio</button>` : ""}
      ${lugares ? `<select data-filtro="lugar" aria-label="${que}"><option value="">${todos}</option>${opciones(lugares, v.lugar)}</select>` : ""}
      ${k === "publicaciones" ? `<select data-filtro="clase" aria-label="Clase"><option value="">Todas las clases</option>${opciones([...C.clases].filter(([id]) => C.listas[k].some(f => f.clases.includes(id))).sort((a, b) => a[1].localeCompare(b[1])), v.clase)}</select>` : ""}
      <input type="search" data-filtro="q" placeholder="Buscar en ${esc(enLista(k).toLowerCase())}" aria-label="Buscar en ${esc(enLista(k).toLowerCase())}" value="${esc(v.q)}">
      ${k !== "publicaciones" && C.listas[k].some(f => f.arch) ? `<label class="solo"><input type="checkbox" data-filtro="archivo" ${v.archivo ? "checked" : ""}>Con datos para descargar</label>` : ""}
    </div>
    <div class="explorador">
      <div class="tarjeta columna">
        <div class="temas" role="group" aria-label="Tema"></div>
        <div class="cuerpo"><div class="vista"></div><ul class="fichas" aria-label="${esc(enLista(k))}"></ul></div>
        <div class="paginas"><button type="button" data-paso="-1">Anteriores</button><span></span><button type="button" data-paso="1">Siguientes</button><a class="boton" data-reporte target="_blank" rel="noopener" hidden></a></div>
      </div>
      <article class="tarjeta columna detalle" aria-live="polite" aria-label="${esc(uno)}"></article>
    </div>`;
  caja.dataset.armada = C.huella + k;
  if (foco) caja.querySelector(`[data-filtro=${foco}]`)?.focus();
  pintarPedn();
}

function listar(p, soloFicha) {
  const v = V[p], k = v.lista, caja = $(p);
  if (k === "f7") v.mega = C.indice.get(v.cod)?.lista === "f7" ? v.cod : v.mega || porCodigo(C.listas.f7)[0].cod;
  const sinTema = filtradas(v, true), l = v.tema ? sinTema.filter(f => f.temas.includes(v.tema)) : sinTema;
  const elegida = l.findIndex(f => f.cod === v.cod);
  if (elegida < 0) v.cod = l[0]?.cod || "";
  const grafico = soloVista(v), mosaico = enMosaico(v), cuerpo = caja.querySelector(".cuerpo"), lista = caja.querySelector(".fichas");
  if (!soloFicha) {
    cuerpo.className = `cuerpo ${grafico ? "solo-vista" : esTerritorial(k) ? "con-mapa" : conBarras(k) ? "con-mapa con-barras" : porAnio(k) ? "con-anios" : ""}`;
    lista.classList.toggle("mosaico", mosaico);
    caja.querySelector(".explorador").classList.toggle("amplio", mosaico || k === "f7" || k === "f11");
    caja.querySelectorAll("[data-vista]").forEach(b => b.setAttribute("aria-pressed", b.dataset.vista === v.vista));
    caja.querySelector(".paginas").hidden = grafico;
    const cuenta = id => sinTema.filter(f => f.temas.includes(id)).length;
    caja.querySelector(".temas").innerHTML = `<button type="button" data-tema="0" aria-pressed="${!v.tema}">Todos <small>${nf(sinTema.length)}</small></button>` +
      [...C.temas].map(([id, t]) => [id, t, cuenta(id)]).filter(([id, , n]) => n || id === v.tema)
        .map(([id, t, n]) => `<button type="button" data-tema="${id}" aria-pressed="${id === v.tema}">${punto(t.color)}${esc(t.nombre)} <small>${nf(n)}</small></button>`).join("");
    const reporte = caja.querySelector("[data-reporte]"), suyo = C.reportes.get(`${k}/${v.lugar}`);
    reporte.hidden = !suyo;
    if (suyo) { reporte.href = suyo; reporte.innerHTML = `${BAJAR}Reporte de ${esc(esTerritorial(k) ? nombreDep(v.lugar) : C.sectores.get(+v.lugar))}`; }
  }
  if (grafico || !soloFicha) {
    const conFoco = document.activeElement?.matches?.(".nodo");
    dibujarVista(p, l);
    if (conFoco) cuerpo.querySelector(".nodo.elegido")?.focus();
  }
  if (!grafico && !soloFicha) {
    const [columnas, renglones] = mosaico ? medidaMosaico(lista) : [1, caben(lista, 38, 10)], porPagina = v.porPagina = columnas * renglones;
    lista.style.setProperty("--columnas", columnas); lista.style.setProperty("--renglones", renglones);
    if (elegida >= 0 && v.buscarPagina) v.desde = Math.floor(elegida / porPagina) * porPagina;
    v.buscarPagina = false;
    if (v.desde >= l.length) v.desde = 0;
    const detalle = f => v.lugar && esTerritorial(k) ? fechaLarga(f.fecha) : k === "f11" && v.lugar ? `Relación ${RELACION[C.nivel(v.lugar, f.cod)][0]}` : donde(f, true);
    lista.innerHTML = l.slice(v.desde, v.desde + porPagina).map(f => mosaico ? tesela(f, v) : `<li><button type="button" class="fila" data-cod="${esc(f.cod)}" title="${esc(f.tit)}" aria-current="${f.cod === v.cod}">
        ${punto(color(f))}<span>${esc(f.tit)}</span><small>${esc(detalle(f))}</small>${f.arch ? BAJAR : "<i></i>"}</button></li>`).join("")
      || `<li class="sub">${v.lugar && esTerritorial(k) ? `Nada coincide en ${esc(nombreDep(v.lugar))}. En el mapa, los departamentos en azul sí tienen resultados: haz clic en uno.` : "Nada coincide con los filtros. Prueba con otro tema o borra la búsqueda."}</li>`;
    const [antes, texto, despues] = caja.querySelector(".paginas").children;
    antes.disabled = !v.desde; despues.disabled = v.desde + porPagina >= l.length;
    texto.textContent = l.length ? `${nf(v.desde + 1)} a ${nf(Math.min(l.length, v.desde + porPagina))} de ${nf(l.length)}` : "";
  }
  pintarFicha(p, l);
  if (!$(p).hidden) history.replaceState(null, "", `#${p}${v.cod ? "/" + encodeURIComponent(v.cod) : ""}`);
}

function dibujarVista(p, l) {
  const v = V[p], k = v.lista, vista = $(p).querySelector(".vista");
  if (k === "f7" && soloVista(v)) mapaMegas(vista, v, l);
  else if (conBarras(k)) barras(vista, v);
  else if (esEdicion(k) && v.vista === "grafico") mapaRiesgos(vista, v, l);
  else if (k === "eventos" && v.vista === "grafico") radar(vista, v, l);
  else if (esTerritorial(k)) {  // más oscuro, más fichas que cumplen los filtros
    const cuenta = {};
    for (const f of filtradas({ ...v, lugar: "" })) cuenta[f.dep] = (cuenta[f.dep] || 0) + 1;
    const tope = Math.max(...Object.values(cuenta), 1);
    mapaPeru(vista, {
      clave: d => d.ubigeo.startsWith("1501") ? "26" : d.ubigeo.slice(0, 2), elegida: v.lugar,
      color: (_, dep) => cuenta[dep] ? AZULES[Math.ceil(cuenta[dep] / tope * AZULES.length) - 1] : "#e4e4e2",
      globo: dep => [`${cuenta[dep] || 0} ${(cuenta[dep] === 1 ? SECCION[k].uno : enLista(k)).toLowerCase()}`, nombreDep(dep)],
      alElegir: dep => { v.lugar = v.lugar === dep ? "" : dep; v.desde = 0; $(p).querySelector("[data-filtro=lugar]").value = v.lugar; listar(p); }
    });
  }
  else if (porAnio(k)) {
    const cuenta = {};
    for (const f of filtradas({ ...v, anio: "" })) if (f.fecha) cuenta[f.fecha.slice(0, 4)] = (cuenta[f.fecha.slice(0, 4)] || 0) + 1;
    const anios = Object.keys(cuenta).sort(), todos = anios.length ? Array.from({ length: anios.at(-1) - anios[0] + 1 }, (_, i) => String(+anios[0] + i)) : [], tope = Math.max(...Object.values(cuenta), 1);
    vista.innerHTML = todos.map(a => `<button type="button" data-anio="${a}" aria-pressed="${a === v.anio}" aria-label="${a}: ${cuenta[a] || 0}"><b>${cuenta[a] || ""}</b><i style="--h:${(cuenta[a] || 0) / tope}"></i><span>${a}</span></button>`).join("");
  } else vista.innerHTML = "";
}

/* ------------------------------------------------------------ mapa de riesgos y oportunidades: probabilidad por impacto */
function mapaRiesgos(vista, v, l) {
  const W = vista.clientWidth, H = deslizable() ? 400 : vista.clientHeight, k = v.lista, letra = W > 850 ? 13.5 : 11.5;
  if (W < 120 || H < 120) return;
  const conPunto = C.listas[k].filter(f => f.prob), ed = conPunto.filter(f => f.ed === v.ed), ver = new Set(l.map(f => f.cod));
  const elegida = C.indice.get(v.cod);  // y su recorrido por las ediciones que la incluyen
  const camino = elegida?.prob ? conPunto.filter(f => claveTitulo(f.tit) === claveTitulo(elegida.tit)).sort((a, b) => a.ed - b.ed) : [];
  const marco = v.pase ? conPunto : [...ed, ...camino];  // al recorrer las ediciones, la escala no se mueve
  const rango = c => [Math.min(...marco.map(f => f[c])) - .1, Math.max(...marco.map(f => f[c])) + .1];
  const [x0, x1] = rango("prob"), [y0, y1] = rango("imp"), m = { i: 38, d: 10, a: 8, b: 36 };
  const X = x => m.i + (x - x0) / (x1 - x0) * (W - m.i - m.d), Y = y => m.a + (y1 - y) / (y1 - y0) * (H - m.a - m.b);
  const media = c => ed.reduce((s, f) => s + f[c], 0) / ed.length, mx = media("prob"), my = media("imp"), que = enLista(k).toLowerCase();
  const pasos = (a, b) => { const r = []; for (let t = Math.ceil(a * 2) / 2; t <= b; t += .5) r.push(t); return r; };
  let s = `<rect x="${X(mx)}" y="${m.a}" width="${W - m.d - X(mx)}" height="${Y(my) - m.a}" class="zona-alta"/>`;
  for (const t of pasos(x0, x1)) s += `<line x1="${X(t)}" x2="${X(t)}" y1="${m.a}" y2="${H - m.b}" class="malla"/><text x="${X(t)}" y="${H - m.b + 14}" text-anchor="middle">${nf(t, 1)}</text>`;
  for (const t of pasos(y0, y1)) s += `<line x1="${m.i}" x2="${W - m.d}" y1="${Y(t)}" y2="${Y(t)}" class="malla"/><text x="${m.i - 6}" y="${Y(t) + 4}" text-anchor="end">${nf(t, 1)}</text>`;
  s += `<path d="M${X(mx)} ${m.a}V${H - m.b}M${m.i} ${Y(my)}H${W - m.d}" class="promedio"/>
    <text x="${X(mx) + 5}" y="${H - m.b - 6}">Promedio ${nf(mx, 1)}</text><text x="${m.i + 4}" y="${Y(my) - 5}">Promedio ${nf(my, 1)}</text>
    <text x="${X(mx) + 6}" y="${m.a + 13}" class="rotulo">Más probables y de mayor impacto</text>
    <text x="${(W + m.i) / 2}" y="${H - 5}" text-anchor="middle" class="eje">Probabilidad de ocurrencia (1 a 5)</text>
    <text transform="translate(10 ${(H - m.b) / 2}) rotate(-90)" text-anchor="middle" class="eje">Magnitud de impacto (1 a 5)</text>`;
  if (camino.length > 1) s += `<path d="M${camino.map(f => `${X(f.prob)} ${Y(f.imp)}`).join("L")}" class="camino"/>` + camino.filter(f => f.ed !== v.ed)
    .map(f => `<circle cx="${X(f.prob)}" cy="${Y(f.imp)}" r="3.5" class="antes"/><text x="${X(f.prob) + 6}" y="${Y(f.imp) + 12}" class="borde">${f.ed}</text>`).join("");
  const antes = vista._pos || new Map(), pos = new Map(), orden = [...ed].sort((a, b) => (a.cod === v.cod) - (b.cod === v.cod));
  const nodos = orden.map(f => {
    const c = claveTitulo(f.tit), aqui = [X(f.prob), Y(f.imp)], [ax, ay] = antes.get(c) || aqui;
    pos.set(c, aqui);
    return `<g class="nodo${f.cod === v.cod ? " elegido" : ""}${ver.has(f.cod) ? "" : " apagado"}" data-cod="${esc(f.cod)}" data-x="${aqui[0]}" data-y="${aqui[1]}" tabindex="0" role="button" aria-label="${esc(f.tit)}: probabilidad ${nf(f.prob, 1)}, impacto ${nf(f.imp, 1)}"
      style="transform:translate(${ax}px,${ay}px);--c:${color(f)}"><circle r="13" class="toque"/><circle r="${f.cod === v.cod ? 8 : 5.5}"/></g>`;
  }).join("");
  // nombres: primero la elegida, después los de mayor probabilidad e impacto, mientras no se encimen
  const cajas = ed.map(f => [X(f.prob) - 6, Y(f.imp) - 6, X(f.prob) + 6, Y(f.imp) + 6]);
  cajas.push([X(mx), m.a, X(mx) + 200, m.a + 17], ...camino.filter(f => f.ed !== v.ed).map(f => [X(f.prob) - 4, Y(f.imp) - 4, X(f.prob) + 32, Y(f.imp) + 13]));
  const libre = b => b[0] > m.i && b[2] < W - 2 && b[1] > m.a && b[3] < H - m.b && !cajas.some(c => b[0] < c[2] && b[2] > c[0] && b[1] < c[3] && b[3] > c[1]);
  const nombres = [...ed].filter(f => ver.has(f.cod)).sort((a, b) => (b.cod === v.cod) - (a.cod === v.cod) || (b.prob + b.imp) - (a.prob + a.imp)).map(f => {
    const w = (f.corto || f.tit).length * (f.cod === v.cod ? 6.6 : 5.7) * letra / 11.5, x = X(f.prob), y = Y(f.imp);
    const suya = f.cod === v.cod, lejos = suya ? 12 : 9;
    for (const [bx, by, ancla] of [[x + lejos, y - 6, "start"], [x - lejos - w, y - 6, "end"], [x - w / 2, y - 21, "middle"], [x - w / 2, y + lejos, "middle"]]) {
      const b = [bx, by, bx + w, by + 12];
      if (!libre(b) && !(suya && ancla === "end")) continue;
      cajas.push(b);
      return `<text x="${ancla === "start" ? bx : ancla === "end" ? bx + w : x}" y="${by + 10}" text-anchor="${ancla}" class="borde${f.cod === v.cod ? " fuerte" : ""}">${esc(f.corto || f.tit)}</text>`;
    }
    return "";
  }).join("");
  vista.innerHTML = `<svg viewBox="0 0 ${W} ${H}" style="--letra:${letra}px" role="group" aria-label="Mapa de ${que}, edición ${horizonte(v.ed)}">${s}<g class="nombres">${nombres}</g>${nodos}</svg>`;
  vista._pos = pos;
  requestAnimationFrame(() => requestAnimationFrame(() => vista.querySelectorAll(".nodo").forEach(n => { n.style.transform = `translate(${n.dataset.x}px,${n.dataset.y}px)`; })));
}

/* ------------------------------------------------------------ radar de eventos futuros: periodo por objetivo nacional */
function radar(vista, v, l) {
  const W = vista.clientWidth, H = deslizable() ? 430 : vista.clientHeight;
  if (W < 120 || H < 120) return;
  const R = Math.min(H / 2 - 4, W / 2 - (W > 560 ? 130 : 4)), cx = W / 2 + (W > 560 ? 26 : 0), cy = H / 2, ver = new Set(l.map(f => f.cod));
  const anillos = [.07, .42, .72, 1], sentido = { 1: [1, -1], 2: [-1, -1], 3: [-1, 1], 4: [1, 1] };
  let s = [3, 2, 1].map(n => `<circle cx="${cx}" cy="${cy}" r="${R * anillos[n]}" class="anillo a${n}"/>`).join("");
  if (v.obj) { const [a, b] = sentido[v.obj]; s += `<path d="M${cx} ${cy}h${a * R}A${R} ${R} 0 0 ${a * b > 0 ? 1 : 0} ${cx} ${cy + b * R}z" class="cuadrante"/>`; }
  s += `<path d="M${cx - R} ${cy}h${2 * R}M${cx} ${cy - R}v${2 * R}" class="cruz"/>`;
  let nodos = "";
  for (let obj = 1; obj <= 4; obj++) for (let per = 1; per <= 3; per++) {
    const celda = C.listas.eventos.filter(f => f.obj === obj && f.per === per).sort((a, b) => a.cod === b.cod ? 0 : a.clase.localeCompare(b.clase) || a.tit.localeCompare(b.tit));
    const desde = R * anillos[per - 1] + 8, hasta = R * anillos[per] - 8, [a, b] = sentido[obj];
    // arriba, la fila más externa de cada anillo deja libre el sitio de su nombre
    const arco = r => Math.PI / 2 - (b < 0 && r > R * anillos[per] - 20 ? Math.asin(Math.min(.9, 46 / r)) : 0);
    let filas = 0, cupos = [];
    for (let paso = 21; paso > 9; paso -= 2) {  // tantas filas como hagan falta para que no se encimen
      filas = Math.max(1, Math.floor((hasta - desde) / paso) + 1);
      cupos = Array.from({ length: filas }, (_, i) => (filas > 1 ? desde + i * (hasta - desde) / (filas - 1) : (desde + hasta) / 2)).map(r => [r, Math.max(1, Math.floor((r * arco(r) - 10) / paso))]);
      if (cupos.reduce((t, [, n]) => t + n, 0) >= celda.length) break;
    }
    const total = cupos.reduce((t, [, n]) => t + n, 0);
    let i = 0;
    cupos.forEach(([r, n], fila) => {
      const cuantos = fila === filas - 1 ? celda.length - i : Math.min(n, Math.round(n / total * celda.length), celda.length - i);
      for (let j = 0; j < cuantos; j++, i++) {
        const f = celda[i], g = (j + .5) / cuantos * arco(r), x = cx + a * r * Math.cos(g), y = cy + b * r * Math.sin(g);
        nodos += `<g class="nodo${f.cod === v.cod ? " elegido" : ""}${ver.has(f.cod) ? "" : " apagado"}" data-cod="${esc(f.cod)}" style="transform:translate(${x}px,${y}px);--c:${color(f)}" tabindex="0" role="button" aria-label="${esc(f.tit)}"><circle r="12" class="toque"/>${FIGURA[f.clase]}</g>`;
      }
    });
  }
  s += [1, 2, 3].map(n => `<text x="${cx}" y="${cy - R * anillos[n] + 13}" text-anchor="middle" class="borde periodo">${esc(C.periodos.get(n))}</text>`).join("");
  const cuantos = (campo, x) => C.listas.eventos.filter(f => f[campo] === x).length;
  vista.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="Radar de eventos futuros">${s}${nodos}</svg>
    ${[1, 2, 3, 4].map(n => `<button type="button" class="objetivo-radar q${n}" data-obj="${n}" aria-pressed="${v.obj === n}"><i class="cod">ON ${n}</i>${esc(C.objetivos.get(n))} <small>${cuantos("obj", n)}</small></button>`).join("")}
    <div class="clases">${Object.entries(CLASES_EVENTO).map(([c, [n, que]]) => `<button type="button" data-clase="${c}" aria-pressed="${v.clase === c}" title="${esc(que)}"><svg viewBox="-8 -8 16 16" aria-hidden="true">${FIGURA[c]}</svg>${n} <small>${cuantos("clase", c)}</small></button>`).join("")}</div>`;
}

/* ------------------------------------------------------------ ficha: datos del catálogo, texto y gráficos */
const _copias = new Map();
function copia(que, lista) {
  const ruta = `datos/capas/${que}_${lista}.json?v=${C.huella}`;
  if (!_copias.has(ruta)) _copias.set(ruta, pedir(ruta).catch(() => { _copias.delete(ruta); return {}; }));
  return _copias.get(ruta);
}
const leerFicha = async f => (await copia("textos", f.lista))[f.cod] || textoDirecto(f);

const _textos = new Map();
function textoDirecto(f) {
  const n = f.cod.replace(/\D/g, ""), ruta = { publicaciones: `publ/get-one/${n}`, actualidad: `news/get-one/${f.id}`, encuentros: `news/get-one/${f.id}`, foros: `forosdelfuturo/get-one/${n}`,
    podcast: `podcast/get-one/${n}` }[f.lista] || `t3/get4code/${encodeURIComponent(f.cod)}`;
  if (!_textos.has(f.cod)) {
    _textos.set(f.cod, pedir(`${OBS}/api/v1/obs/${ruta}`, { signal: AbortSignal.timeout?.(15000) }).then(j => j.data));
    _textos.get(f.cod).catch(() => _textos.delete(f.cod));
  }
  return _textos.get(f.cod);
}
const parrafos = t => new DOMParser().parseFromString(String(t || "").replace(/<br\s*\/?>|<\/p>/gi, "\n"), "text/html").body.textContent
  .split(/\n+/).map(x => x.trim()).filter(Boolean).map(x => `<p>${esc(x)}</p>`).join("");
const enElObservatorio = f => `${OBS}/${{ publicaciones: `publicacion/detalle/${f.cod.replace(/\D/g, "")}`, actualidad: `actualidad/${f.cod.replace(/^n(?=\d+$)/, "")}`, encuentros: `encuentro/${f.cod.replace(/^n(?=\d+$)/, "")}`,
  foros: "forosdelfuturo", podcast: "podcast" }[f.lista] || `ficha/${encodeURIComponent(f.cod)}`}`;
const imagen = u => /^https?:/.test(u) ? u : OBS + encodeURI("/" + u.replace(/^\//, ""));
const tipoArchivo = u => ({ xls: "Excel", xlsx: "Excel", doc: "Word", docx: "Word", ppt: "PowerPoint", pptx: "PowerPoint", pdf: "PDF", csv: "CSV", zip: "ZIP" }[u.split("?")[0].split(".").pop().toLowerCase()]);

/* Probabilidad e impacto frente al promedio de su edición. */
function medidas(f) {
  if (!f.prob) return "";
  const ed = C.listas[f.lista].filter(x => x.ed === f.ed && x.prob), previa = C.listas[f.lista].filter(x => x.prob && x.ed < f.ed && claveTitulo(x.tit) === claveTitulo(f.tit)).sort((a, b) => b.ed - a.ed)[0];
  const medida = (c, nombre) => {
    const media = ed.reduce((s, x) => s + x[c], 0) / ed.length, puesto = 1 + ed.filter(x => x[c] > f[c]).length;
    return `<div><span>${nombre}</span><b>${nf(f[c], 1)}</b><span class="medidor" title="Escala de 1 a 5. Promedio de la edición: ${nf(media, 1)}"><i style="width:${(f[c] - 1) * 25}%"></i><em style="left:${(media - 1) * 25}%"></em></span>
      <small>Puesto ${puesto} de ${ed.length}${previa ? `. En ${horizonte(previa.ed)}: ${nf(previa[c], 1)}` : ""}</small></div>`;
  };
  return `<div class="medidas">${medida("prob", "Probabilidad")}${medida("imp", "Impacto")}</div>`;
}

async function pintarFicha(p, l) {
  const v = V[p], f = C.indice.get(v.cod), caja = $(p).querySelector(".detalle");
  if (!f) { caja.innerHTML = '<p class="sub">Elige un elemento de la lista para leerlo.</p>'; caja.dataset.cod = ""; return; }
  const k = listaDe(f), i = l.findIndex(x => x.cod === f.cod), clave = f.cod + C.huella;
  const pasos = `<div class="pasos"><button type="button" data-otra="-1" aria-label="Anterior" ${i <= 0 ? "disabled" : ""}>‹</button><span>${nf(i + 1)} de ${nf(l.length)}</span><button type="button" data-otra="1" aria-label="Siguiente" ${i >= l.length - 1 ? "disabled" : ""}>›</button></div>`;
  if (caja.dataset.cod === clave) { caja.querySelector(".pasos").outerHTML = pasos; ajustarTexto(caja); return; }
  caja.dataset.cod = clave;
  const informe = esEdicion(k) && C.ediciones[k].find(e => e.desde === f.ed)?.informe;
  caja.innerHTML = `<div class="cab"><p class="sub">${f.temas.map(t => C.temas.get(t)).filter(Boolean).map(t => `<span class="etiqueta-tema">${punto(t.color)}${esc(t.nombre)}</span>`).join(" ")}
        ${esc(k === "eventos" ? CLASES_EVENTO[f.clase][0] : SECCION[k].uno)}${f.ed ? `, edición ${horizonte(f.ed)}` : ""}${k === "eventos" && f.obj ? `, ON ${f.obj} ${esc(C.objetivos.get(f.obj))}` : ""}. ${esc([esEdicion(k) ? fechaLarga(f.fecha) : donde(f), f.pag && `${f.pag} páginas`].filter(Boolean).join(", "))}</p>${pasos}</div>
    <div class="titular"><div><h3>${esc(f.tit)}</h3>${medidas(f)}</div></div>
    <div class="texto"><p class="sub">Leyendo la ficha…</p></div>
    <button type="button" class="enlace" data-completo hidden>Leer completo</button>
    <div class="botones">${(f.arch || []).map(u => `<a class="boton principal" href="${enlaceSeguro(u)}" target="_blank" rel="noopener">${BAJAR}Descargar ${tipoArchivo(u) === "Excel" ? "datos en Excel" : tipoArchivo(u) || "archivo"}</a>`).join("")}
      ${informe ? `<a class="boton" href="${enlaceSeguro(informe)}" target="_blank" rel="noopener">${BAJAR}Informe ${horizonte(f.ed)}</a>` : ""}
      <a class="boton" data-observatorio href="${enlaceSeguro(enElObservatorio(f))}" target="_blank" rel="noopener">Ver en el Observatorio</a>
      <button type="button" class="enlace" data-copiar>Copiar enlace</button></div>`;
  caja.classList.remove("con-figura");
  const [x, figuras] = await Promise.all([leerFicha(f).catch(() => null), figurasDe(f)]);
  if (caja.dataset.cod !== clave) return;  // mientras llegaba, se eligió otra
  const texto = caja.querySelector(".texto"), foto = x && !figuras.l.length && (x.img || x.urlimg || f.img);
  if (figuras.l.length) {  // con gráficos no se pone la foto, para que quepan más grandes
    caja._figs = figuras.l; caja._fig = 0;
    caja.classList.add("con-figura");
    caja.querySelector("[data-completo]").insertAdjacentHTML("afterend", '<figure class="figura"></figure>');
    pintarFigura(caja);
  }
  if (figuras.fuera) caja.querySelector("[data-observatorio]").textContent = `Ver ${figuras.fuera} ${figuras.fuera > 1 ? "gráficos" : "gráfico"}${figuras.l.length ? " más" : ""} en el Observatorio`;
  if (!x) { texto.innerHTML = '<p class="sub">El Observatorio no responde en este momento. La ficha completa está en el enlace de abajo.</p>'; return; }
  if (foto) {
    const img = Object.assign(new Image(), { alt: "", loading: "lazy", className: k === "publicaciones" ? "portada" : "foto", onerror() { this.remove(); } });
    img.src = imagen(foto);
    caja.querySelector(".titular").prepend(img);
  }
  const videos = (() => { try { return [].concat(typeof x.urls === "string" ? JSON.parse(x.urls) : x.urls || []); } catch { return []; } })().map(u => String(u).replace(/youtube\.com\/embed\/([\w-]+).*/, "youtube.com/watch?v=$1"));
  const enlaces = [...videos.map(u => ["Ver el video", u]), ["Escuchar en Spotify", x.urlSpotify], ["Ver en YouTube", x.urlYoutube],
    [f.lista === "encuentros" ? "Ir a la página del evento" : "Ir a la fuente", /^(actualidad|encuentros)$/.test(f.lista) && !/sendib|mailchi|list-manage|sendgrid|\/track|click\./.test(x.source || "") && x.source]].filter(([, u]) => /^https?:\/\//.test(u || ""));
  caja.querySelector(".botones").insertAdjacentHTML("afterbegin", enlaces.map(([n, u]) => `<a class="boton" href="${enlaceSeguro(u)}" target="_blank" rel="noopener">${n}</a>`).join(""));
  texto.innerHTML = (parrafos(x.summary || x.content || x.description) || (x.appointment ? "" : '<p class="sub">El Observatorio no publica un resumen de este elemento.</p>'))
    + (x.topdata && x.topdata !== x.summary ? `<h4>Dato destacado</h4>${parrafos(x.topdata)}` : "")
    + (x.appointment ? `<h4>Cómo citar</h4>${parrafos(x.appointment)}` : "");
  ajustarTexto(caja);
}

/* Si el texto no entra completo, aparece el botón que lo abre en una ventana. */
function ajustarTexto(caja) {
  const t = caja.querySelector(".texto"), b = caja.querySelector("[data-completo]");
  if (!t) return;
  t.classList.remove("cortado"); b.hidden = true;
  if (!deslizable() && t.scrollHeight > t.clientHeight + 2) { b.hidden = false; t.classList.add("cortado"); }
}

/* ------------------------------------------------------------ panorama */
let _lomas = "observatorio";

async function pintarPanorama() {
  const caja = $("panorama");
  try { await cargarCatalogo(); } catch { if (!C) { $("pan-lectura").innerHTML = `El contenido del Observatorio no está disponible por ahora. Puedes verlo en ${aFuente("su página", OBS)}.`; return; } }
  if (caja.dataset.armada !== C.huella) {
    const fichas = Object.keys(C.listas).filter(k => k in SECCION && SECCION[k].p !== "publicaciones").reduce((s, k) => s + vigentes(k).length, 0);
    const archivos = Object.entries(C.listas).filter(([k]) => k in SECCION).reduce((s, [k]) => s + vigentes(k).filter(f => f.arch).length, 0);
    $("pan-lectura").innerHTML = `El ${aFuente("Observatorio Nacional de Prospectiva", OBS)} de CEPLAN reúne <b>${nf(fichas)} fichas</b> y <b>${nf(C.listas.publicaciones.length)} publicaciones</b>; <b>${nf(archivos)}</b> tienen un archivo para descargar.`;
    $("pan-mega").innerHTML = [...C.listas.f7].sort((a, b) => a.cod.localeCompare(b.cod, "es", { numeric: true })).map(f => `<button type="button" data-ficha="${esc(f.cod)}">
      <span class="miniatura">${f.img ? `<img src="${esc(f.foto || imagen(f.img))}" alt="">` : ""}</span><span>${esc(f.tit)}</span></button>`).join("");
    pintarTemas();
    caja.dataset.armada = C.huella;
  }
  else moverTemas();
  pintarNovedades();
}

function pintarNovedades() {
  const propias = _lomas === "observatorio", hoy = new Date(D.generado) - 7 * 864e5;
  document.querySelectorAll("[data-lomas]").forEach(b => b.setAttribute("aria-pressed", b.dataset.lomas === _lomas));
  const l = Object.entries(C.listas).filter(([k]) => k in SECCION && propias === !["actualidad", "encuentros"].includes(k)).flatMap(([, l]) => l)
    .filter(f => f.fecha?.length === 10 && f.fecha <= D.generado.slice(0, 10)).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 14);
  $("pan-nuevo").innerHTML = l.map(f => `<li><button type="button" data-ficha="${esc(f.cod)}">${esc(f.tit)}</button><span class="sub">${new Date(f.fecha + "T12:00:00-05:00") > hoy ? '<b class="nuevo">Nuevo</b>' : ""}${esc(SECCION[listaDe(f)].uno)}${f.dep ? ` de ${esc(nombreDep(f.dep))}` : ""}, ${fechaLarga(f.fecha)}${f.arch ? BAJAR : ""}</span></li>`).join("");
  soloCompletos($("pan-nuevo"));
}

/* Franja bajo las pestañas: qué es lo que se está viendo, con la definición del Observatorio. */
function pintarContexto(id) {
  const s = id in V ? { ...SECCION[V[id].lista], nombre: enLista(V[id].lista) } : { nombre: "Observatorio Nacional de Prospectiva", que: "Lo que publica CEPLAN, ordenado por tipo y tema. Lo nuevo aparece aquí solo, minutos después de publicarse.", pagina: "" };
  $("pedn").className = "pedn contexto";
  $("pedn").innerHTML = `<strong>${esc(s.nombre)}</strong><span class="define" title="${esc(s.que)}">${esc(s.que)}</span>
    <a class="enlace" href="${OBS}/${s.pagina}" target="_blank" rel="noopener">Abrir en el Observatorio</a>`;
}

/* ------------------------------------------------------------ abrir desde cualquier parte */
async function verFicha(cod) {
  try { await cargarCatalogo(); } catch { return; }
  const f = C.indice.get(cod);
  if (!f) return;
  const { p } = SECCION[listaDe(f)];
  V[p] = estadoDe(f);
  $(p).dataset.armada = "";
  $("ventana").close();
  abrirPestana(p);
}

function verLista(k, filtros) {
  const p = SECCION[k].p;
  V[p] = estadoNuevo(k, filtros);
  $(p).dataset.armada = "";
  $("ventana").close();
  abrirPestana(p);
}

let _pase = 0;
function verCambio(p) {  // recorre las ediciones una por una
  const v = V[p], eds = C.ediciones[v.lista].map(e => e.desde), turno = ++_pase, titulo = claveTitulo(C.indice.get(v.cod)?.tit || "");
  v.vista = "grafico"; v.pase = true;
  eds.forEach((ed, i) => setTimeout(() => {
    if (turno !== _pase || $(p).hidden) { v.pase = false; return; }
    v.ed = ed; $(p).querySelector("[data-filtro=ed]").value = ed;
    v.cod = C.listas[v.lista].find(f => f.ed === ed && claveTitulo(f.tit) === titulo)?.cod || "";
    listar(p);
    if (i === eds.length - 1) setTimeout(() => { v.pase = false; if (turno === _pase && !$(p).hidden) listar(p); }, 1500);
  }, i * 1500));
}

function iniciarProspectiva() {
  document.addEventListener("click", e => {
    const b = e.target.closest?.("button, .nodo");
    if (!b) return;
    const d = b.dataset, p = b.closest("section")?.id, v = V[p];
    if (d.ficha) return verFicha(d.ficha);
    if (d.abrir) return verLista(d.abrir, { tema: +d.tema || 0, lugar: d.lugar || "" });
    if (d.lomas) { _lomas = d.lomas; return pintarNovedades(); }
    if (d.resaltar) { _tema = _tema === +d.resaltar ? 0 : +d.resaltar; return moverTemas(); }
    if (!v || !C) return;
    _pase++;
    if (d.lista) { V[p] = estadoNuevo(d.lista); armar(p); return listar(p); }
    if (d.cod) {
      v.cod = d.cod;
      $(p).querySelectorAll(".fila, .tesela").forEach(x => x.setAttribute("aria-current", x === b));
      listar(p, true);
      if (deslizable()) {  // en el celular la ficha queda debajo: se baja hasta ella
        const m = document.querySelector("main"), y = e => e.getBoundingClientRect().top;
        m.scrollBy({ top: y($(p).querySelector(".detalle")) - y(m) - 8, behavior: "smooth" });
      }
      return;
    }
    if (d.tema !== undefined) { v.tema = v.tema === +d.tema ? 0 : +d.tema; v.desde = 0; return listar(p); }
    if (d.mega) { v.cod = v.mega = d.mega; v.tema = 0; return listar(p); }
    if (d.lugar) { v.lugar = v.lugar === d.lugar ? "" : d.lugar; v.desde = 0; v.cod = ""; $(p).querySelector("[data-filtro=lugar]").value = v.lugar; return listar(p); }
    if (d.fig) { const caja = $(p).querySelector(".detalle"); caja._fig += +d.fig; return pintarFigura(caja); }
    if (d.ampliar !== undefined) return ampliarFigura($(p).querySelector(".detalle"));
    if (d.obj) { v.obj = v.obj === +d.obj ? 0 : +d.obj; return listar(p); }
    if (d.clase) { v.clase = v.clase === d.clase ? "" : d.clase; return listar(p); }
    if (d.anio) { v.anio = v.anio === d.anio ? "" : d.anio; v.desde = 0; return listar(p); }
    if (d.vista) { v.vista = d.vista; v.buscarPagina = true; return listar(p); }
    if (d.paso) { v.desde += d.paso * v.porPagina; return listar(p); }
    if (d.cambio !== undefined) return verCambio(p);
    if (d.otra) { const l = filtradas(v), i = l.findIndex(f => f.cod === v.cod) + +d.otra; if (l[i]) { v.cod = l[i].cod; v.buscarPagina = true; listar(p); } return; }
    if (d.completo !== undefined) return abrirVentana(C.indice.get(v.cod).tit, `<div class="lectura-larga">${$(p).querySelector(".texto").innerHTML}</div>`, "media");
    if (d.copiar !== undefined) navigator.clipboard?.writeText(location.href).then(() => { b.textContent = "Enlace copiado"; setTimeout(() => { b.textContent = "Copiar enlace"; }, 1800); }, () => {});
  });
  document.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.matches?.(".nodo")) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent("click", { bubbles: true })); } });
  const filtrar = e => {
    const c = e.target.dataset?.filtro, p = e.target.closest?.("section")?.id, v = V[p];
    if (!c || !v || !C) return;
    _pase++;
    v[c] = c === "archivo" ? e.target.checked : c === "ed" ? +e.target.value : e.target.value;
    if (c === "ed") v.cod = C.listas[v.lista].find(f => f.ed === v.ed && claveTitulo(f.tit) === claveTitulo(C.indice.get(v.cod)?.tit || ""))?.cod || "";
    v.desde = 0; listar(p);
  };
  document.addEventListener("input", e => { if (e.target.type === "search") filtrar(e); });
  document.addEventListener("change", e => { if (e.target.type !== "search") filtrar(e); });
  document.addEventListener("pointermove", e => {  // el nombre de cada punto, al pasar sobre él
    const n = e.target.closest?.(".nodo"), f = n && C?.indice.get(n.dataset.cod);
    if (f) globo.ver(e, f.prob ? `Probabilidad ${nf(f.prob, 1)}, impacto ${nf(f.imp, 1)}` : `${CLASES_EVENTO[f.clase][0]}, ${C.periodos.get(f.per)}`, f.tit);
    else if (iniciarProspectiva.encima) globo.ocultar();
    const serie = !f && C && e.target.closest?.(".mini"), antes = iniciarProspectiva.serie;
    if (antes && antes !== serie) soltarSerie(antes);
    if (serie) leerSerie(e, serie);
    iniciarProspectiva.serie = serie; iniciarProspectiva.encima = !!f || !!serie;
  });
  document.addEventListener("error", e => {  // una imagen del Observatorio que el navegador no pudo traer
    const i = e.target;
    if (i.tagName !== "IMG") return;
    if (i.closest(".miniatura")) i.remove();
    else if (i.closest(".lienzo-figura")) i.replaceWith(Object.assign(document.createElement("p"), { className: "sub", textContent: "Tu navegador no pudo traer esta imagen. Se ve en la página del Observatorio." }));
  }, true);
  // búsqueda en todo el Observatorio
  const campo = $("pan-buscar"), caja = $("pan-resultados");
  campo.oninput = async () => {
    const q = sinTildes(campo.value).split(/\s+/).filter(Boolean);
    if (q.join("").length < 3) { caja.hidden = true; return; }
    await cargarCatalogo();
    const l = Object.keys(C.listas).filter(k => k in SECCION).flatMap(vigentes).filter(f => q.every(x => f.busca.includes(x)))
      .sort((a, b) => q.every(x => sinTildes(b.tit).includes(x)) - q.every(x => sinTildes(a.tit).includes(x)) || (b.fecha || "").localeCompare(a.fecha || ""));
    caja.innerHTML = l.slice(0, 9).map(f => `<li><button type="button" data-ficha="${esc(f.cod)}">${esc(f.tit)}<small>${esc(SECCION[listaDe(f)].uno)}${f.dep ? `, ${esc(nombreDep(f.dep))}` : ""}</small></button></li>`).join("")
      + `<li class="vacio sub">${l.length > 9 ? `Hay ${nf(l.length)} resultados. Agrega otra palabra para acotar.` : l.length ? "" : "Sin resultados."}</li>`;
    caja.hidden = false;
  };
  campo.form.onsubmit = e => { e.preventDefault(); caja.querySelector("button")?.click(); };
  document.addEventListener("click", e => { if (!campo.form.contains(e.target) || e.target.closest("[data-ficha]")) caja.hidden = true; });
}
