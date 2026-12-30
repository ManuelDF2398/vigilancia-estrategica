/* Gráficos de Prospectiva que responden al clic: temáticas del panorama, relaciones de las megatendencias, barras por sector
   y por megatendencia, mosaico con la serie de cada tendencia y figuras oficiales de cada ficha. Todo sale del Observatorio
   Nacional de Prospectiva: aquí solo se dibuja. Usa el catálogo (C) y las funciones de prospectiva.js. */
"use strict";

/* Nivel de relación entre una megatendencia y una tendencia global, como en el mapa de interrelación del Observatorio. */
const RELACION = { 4: ["fuerte", AZULES[4], 4.5], 3: ["moderada", AZULES[2], 2.6], 2: ["baja", AZULES[1], 1.3] };
const porCodigo = l => [...l].sort((a, b) => a.cod.localeCompare(b.cod, "es", { numeric: true }));
const nombreCorto = f => f.corto || f.tit;
const relacionadas = mega => [...(C.rel.get(mega) || [])].map(([cod, n]) => [C.indice.get(cod), n])
  .sort((a, b) => b[1] - a[1] || a[0].temas[0] - b[0].temas[0] || nombreCorto(a[0]).localeCompare(nombreCorto(b[0])));
const numero = v => { const a = Math.abs(v); return Number(v).toLocaleString("es-PE", { maximumFractionDigits: a >= 1000 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : 3 }); };
const anioDe = t => +(String(t).match(/\d{4}/)?.[0] || 0);
const tintaSobre = hex => {  // texto negro o blanco, el que se lea mejor sobre ese color
  const [r, g, b] = [1, 3, 5].map(i => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
  return .2126 * r + .7152 * g + .0722 * b > .2 ? "#191919" : "#fff";
};

/* ------------------------------------------------------------ panorama: de qué temática trata cada tipo de contenido */
const FILAS_TEMA = ["f11", "f5", "f6", "f4", "f22", "f23", "eventos", "publicaciones"];  // las demás se ordenan por lugar o sector
let _tema = 0;

function pintarTemas() {
  const temas = [...C.temas], total = k => nf(vigentes(k).length);
  const filas = FILAS_TEMA.map(k => [k, temas.map(([id, t]) => [id, t, vigentes(k).filter(f => f.temas.includes(id)).length]).filter(([, , n]) => n)]);
  $("pan-temas").innerHTML = `<div><h3 id="pan-titulo"></h3>
      <p class="sub">Toca una temática para resaltarla, o una barra para abrir su lista.</p></div>
    <div class="temas" role="group" aria-label="Temática">${temas.map(([id, t]) => `<button type="button" data-resaltar="${id}">${punto(t.color)}${esc(t.nombre)} <small>${nf(filas.reduce((s, [, l]) => s + (l.find(x => x[0] === id)?.[2] || 0), 0))}</small></button>`).join("")}</div>
    <div class="franjas">${filas.map(([k, l]) => `<div class="renglon"><button type="button" class="enlace" data-abrir="${k}">${esc(enLista(k))}</button>
      <div class="franja">${l.map(([id, t, n]) => `<button type="button" data-abrir="${k}" data-tema="${id}" data-n="${n}" style="--c:${t.color};color:${tintaSobre(t.color)}" aria-label="${esc(enLista(k))}, temática ${esc(t.nombre)}: ${n}">${n}</button>`).join("")}</div><b>${total(k)}</b></div>`).join("")}</div>
    <p class="sub">Aparte, el Observatorio ordena <button type="button" class="enlace" data-abrir="f12">${total("f12")} tendencias territoriales</button> por departamento y <button type="button" class="enlace" data-abrir="f13">${total("f13")} sectoriales</button> por sector.</p>`;
  moverTemas();
}

/* La temática resaltada pasa al inicio de cada barra, para comparar cuánto pesa en cada tipo de contenido. */
function moverTemas() {
  const caja = $("pan-temas"), suma = id => +caja.querySelector(`[data-resaltar="${id}"] small`).textContent.replace(/\D/g, "");
  caja.querySelectorAll(".franja").forEach(t => {
    const l = [...t.children], total = l.reduce((s, b) => s + +b.dataset.n, 0);
    let x = 0;
    for (const b of [...l].sort((p, q) => (+q.dataset.tema === _tema) - (+p.dataset.tema === _tema))) {
      const w = b.dataset.n / total * 100;
      b.style.left = x + "%"; b.style.width = w + "%"; x += w;
      b.classList.toggle("angosta", w / 100 * t.clientWidth < 9 + 8 * b.dataset.n.length);
      b.classList.toggle("apagada", !!_tema && +b.dataset.tema !== _tema);
    }
  });
  caja.querySelectorAll("[data-resaltar]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.resaltar === _tema));
  const primera = [...C.temas].filter(([, t]) => t.nombre !== "General").reduce((a, b) => suma(b[0]) > suma(a[0]) ? b : a);
  $("pan-titulo").textContent = _tema ? `Temática ${C.temas.get(_tema).nombre.toLowerCase()}: ${nf(suma(_tema))} fichas y publicaciones`
    : `La temática ${primera[1].nombre.toLowerCase()} es la que más contenido reúne: ${nf(suma(primera[0]))} fichas y publicaciones`;
}

/* ------------------------------------------------------------ megatendencias: con qué tendencias globales se relaciona cada una */
function mapaMegas(vista, v, l) {
  const elegida = C.indice.get(v.cod), ver = new Set(l.map(f => f.cod));
  if (!vista.querySelector(".tira-megas")) vista.innerHTML = `<svg class="hilos" aria-hidden="true"></svg>
    <div class="tira-megas" role="group" aria-label="Megatendencias">${porCodigo(C.listas.f7).map(f => `<button type="button" data-mega="${esc(f.cod)}">
      <span class="miniatura">${f.img ? `<img src="${esc(f.foto || imagen(f.img))}" alt="">` : ""}<small></small></span><span>${esc(nombreCorto(f))}</span></button>`).join("")}</div>
    <div class="ramas"></div>`;
  const ramas = vista.querySelector(".ramas"), nueva = ramas.dataset.de !== v.mega;
  if (nueva) {
    ramas.dataset.de = v.mega;
    const todas = relacionadas(v.mega);
    ramas.innerHTML = Object.keys(RELACION).reverse().map(n => [n, todas.filter(r => r[1] === +n)]).filter(([, r]) => r.length).map(([n, r]) =>
      `<h4>Relación ${RELACION[n][0]} <small>${r.length}</small></h4>` + r.map(([f]) => `<button type="button" data-cod="${esc(f.cod)}" data-nivel="${n}" title="${esc(f.tit)}">${punto(color(f))}<span>${esc(nombreCorto(f))}</span></button>`).join("")).join("");
  }
  vista.querySelectorAll("[data-mega]").forEach(b => b.setAttribute("aria-pressed", b.dataset.mega === v.mega));
  ramas.querySelectorAll("button").forEach(b => { b.setAttribute("aria-current", b.dataset.cod === v.cod); b.classList.toggle("apagado", !ver.has(b.dataset.cod)); });
  const suya = elegida?.lista === "f11" ? elegida.cod : "";
  tenderHilos(vista, v.mega, suya, nueva);
  ramas.onpointerover = e => { const b = e.target.closest("button"); if (b) tenderHilos(vista, v.mega, b.dataset.cod); };
  ramas.onpointerleave = () => tenderHilos(vista, v.mega, suya);
}

/* Un hilo une la megatendencia con cada tendencia: más grueso, más fuerte la relación. Al señalar una tendencia se ven las
   demás megatendencias con las que también se relaciona. */
function tenderHilos(vista, mega, cod, nuevos) {
  const o = vista.getBoundingClientRect(), svg = vista.querySelector(".hilos"), filas = [...vista.querySelectorAll(".ramas button")];
  const sitio = e => { const r = e.getBoundingClientRect(); return { i: r.left - o.left, d: r.right - o.left, y: (r.top + r.bottom) / 2 - o.top }; };
  const curva = (a, b, y0) => { const m = (b.i - a.d) * .55; return `M${a.d} ${y0}C${a.d + m} ${y0} ${b.i - m} ${b.y} ${b.i} ${b.y}`; };
  const megas = [...vista.querySelectorAll("[data-mega]")];
  for (const b of megas) {
    const n = cod ? C.nivel(b.dataset.mega, cod) : 0;
    b.classList.toggle("apagado", !!cod && !n);
    const s = b.querySelector("small");
    s.textContent = n ? RELACION[n][0] : ""; s.style.background = n ? RELACION[n][1] : ""; s.style.color = n ? tintaSobre(RELACION[n][1]) : "";
  }
  if (deslizable()) { svg.innerHTML = ""; return; }
  const origen = sitio(megas.find(b => b.dataset.mega === mega)), hilo = (d, n, f, clase) => `<path d="${d}" pathLength="1" class="${clase}" style="--c:${color(f)};stroke-width:${RELACION[n][2]}"/>`;
  svg.setAttribute("viewBox", `0 0 ${o.width} ${o.height}`);
  svg.classList.toggle("nuevos", !!nuevos);
  svg.innerHTML = filas.map((b, i) => hilo(curva(origen, sitio(b), origen.y + (i / Math.max(1, filas.length - 1) - .5) * 24), b.dataset.nivel, C.indice.get(b.dataset.cod),
    cod && b.dataset.cod !== cod || b.classList.contains("apagado") ? "apagado" : "")).join("")
    + (cod ? megas.filter(b => b.dataset.mega !== mega && C.nivel(b.dataset.mega, cod)).map(b => hilo(curva(sitio(b), sitio(filas.find(x => x.dataset.cod === cod)), sitio(b).y), C.nivel(b.dataset.mega, cod), C.indice.get(cod), "")).join("") : "");
}

/* ------------------------------------------------------------ barras que filtran: sectores, o megatendencias en las globales */
function barras(vista, v) {
  const sectorial = v.lista === "f13", pasa = f => cumple(f, v);
  const partes = sectorial ? [["Propias del sector", AZULES[4]], ["Nacionales vinculadas", AZULES[1]]] : [4, 3, 2].map(n => [`Relación ${RELACION[n][0]}`, RELACION[n][1]]);
  const filas = sectorial ? [...C.sectores].map(([id, nombre]) => {
    const l = [...(C.delSector.get(String(id)) || [])].map(c => C.indice.get(c)).filter(Boolean), n = [l.filter(f => f.lista === "f13"), l.filter(f => f.lista === "f5")];
    return { id: String(id), nombre, todas: l.length, n: n.map(x => x.filter(pasa).length) };
  }) : porCodigo(C.listas.f7).map(f => {
    const l = relacionadas(f.cod);
    return { id: f.cod, nombre: nombreCorto(f), todas: l.length, n: [4, 3, 2].map(n => l.filter(r => r[1] === n && pasa(r[0])).length) };
  });
  const tope = Math.max(...filas.map(f => f.todas), 1);
  vista.innerHTML = `<p class="sub">${sectorial ? "Tendencias de cada sector" : "Tendencias que se relacionan con cada megatendencia"}. Toca una barra para verlas.</p>
    <div class="puntos">${partes.map(([n, c]) => `<span>${punto(c)} ${n}</span>`).join("")}</div>
    <div class="barras">${filas.sort((a, b) => b.todas - a.todas || a.nombre.localeCompare(b.nombre)).map(f => {
      const suma = f.n.reduce((a, b) => a + b, 0), detalle = f.n.map((n, i) => `${n} ${partes[i][0].toLowerCase()}`).join(", ");
      return `<button type="button" data-lugar="${esc(f.id)}" aria-pressed="${f.id === v.lugar}" title="${esc(f.nombre)}: ${detalle}"><span>${esc(f.nombre)}</span>
        <i>${f.n.map((n, i) => n ? `<b style="width:${n / tope * 100}%;background:${partes[i][1]}"></b>` : "").join("")}</i><em>${suma}</em></button>`;
    }).join("")}</div>`;
}

/* ------------------------------------------------------------ mosaico: la serie principal de cada tendencia */
function medidaMosaico(caja) {
  if (deslizable()) return [2, 6];
  const [ancho, alto] = innerWidth > 1500 && innerHeight > 850 ? [196, 124] : [150, 93];
  return [Math.max(1, Math.floor((caja.clientWidth + 8) / (ancho + 8))), Math.max(1, Math.floor((caja.clientHeight + 8) / (alto + 8)))];
}

const enSerie = (s, i) => `${numero(s.puntos[i][1])}${s.unidad ? " " + s.unidad : ""}`;

function minigrafico(s) {
  const p = s.puntos, x0 = anioDe(p[0][0]), largo = anioDe(p.at(-1)[0]) - x0 || 1, v = p.map(q => q[1]), a = Math.min(...v), alto = Math.max(...v) - a || 1;
  s.x = p.map(q => (anioDe(q[0]) - x0) / largo * 100);
  s.y = v.map(q => 94 - (q - a) / alto * 88);
  const camino = (desde, hasta) => "M" + p.slice(desde, hasta).map((_, i) => `${s.x[desde + i].toFixed(1)} ${s.y[desde + i].toFixed(1)}`).join("L");
  const futuro = p.findIndex(q => anioDe(q[0]) > +D.generado.slice(0, 4)), corte = futuro < 1 ? p.length : futuro;  // lo que falta por ocurrir va punteado
  return `<span class="mini"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${camino(0, corte)}"/>${futuro > 0 ? `<path d="${camino(futuro - 1)}" class="futuro"/>` : ""}</svg><i style="left:${s.x.at(-1)}%;top:${s.y.at(-1)}%"></i></span>`;
}

function tesela(f, v) {
  const s = f.serie, nacional = v.lista === "f13" && f.lista === "f5";
  return `<li><button type="button" class="tesela${nacional ? " nacional" : ""}" data-cod="${esc(f.cod)}" aria-current="${f.cod === v.cod}" ${s ? "" : `title="${esc(f.tit)}"`}>
    <span class="nombre">${punto(color(f))}<span>${esc(nombreCorto(f))}</span></span>
    ${s ? `<small>${esc(s.nombre) || "&nbsp;"}</small>${minigrafico(s)}<span class="extremos"><span>${esc(s.puntos[0][0])} <b>${enSerie(s, 0)}</b></span><span><b>${enSerie(s, s.puntos.length - 1)}</b> ${esc(s.puntos.at(-1)[0])}</span></span>`
      : `<small>${esc(f.tit)}</small>`}</button></li>`;
}

/* Al pasar sobre una serie se lee el dato de cada año. */
function leerSerie(e, caja) {
  const s = C.indice.get(caja.closest("[data-cod]").dataset.cod).serie, r = caja.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 100;
  const i = s.x.reduce((m, q, j) => Math.abs(q - x) < Math.abs(s.x[m] - x) ? j : m, 0), marca = caja.querySelector("i");
  marca.style.left = s.x[i] + "%"; marca.style.top = s.y[i] + "%";
  globo.ver(e, `${s.nombre ? s.nombre + ". " : ""}${s.titulo}`, `${s.puntos[i][0]}: ${enSerie(s, i)}`);
}
function soltarSerie(caja) {
  const s = C.indice.get(caja.closest("[data-cod]")?.dataset.cod)?.serie, marca = caja.querySelector("i");
  if (s && marca) { marca.style.left = s.x.at(-1) + "%"; marca.style.top = s.y.at(-1) + "%"; }
}

/* ------------------------------------------------------------ figuras oficiales de cada ficha */
const plano = t => new DOMParser().parseFromString(String(t || ""), "text/html").body.textContent.replace(/\s+/g, " ").trim();
const _figuras = new Map();

/* Gráficos que el Observatorio publica en la ficha: los interactivos de Datawrapper, que se pueden mostrar aquí, y las
   imágenes. Los de su propio servidor de gráficos solo se abren en su página: se cuenta cuántos son. */
async function figurasDe(f) {
  if (!/^f\d+$/.test(f.lista)) return { l: [], fuera: 0 };
  const suyos = (await copia("graficos", f.lista))[f.cod];
  if (suyos) return { l: (suyos[0] || []).map(([numero, titulo, nota, marco, img]) => ({ numero, titulo, nota, marco, img })), fuera: suyos[1] || 0 };
  if (!_figuras.has(f.cod)) _figuras.set(f.cod, (async () => {
    const id = f.id || (await textoDirecto(f)).id;
    const { data } = await pedir(`${OBS}/api/v1/obs/gr/getgr4t3/${id}`, { signal: AbortSignal.timeout?.(12000) });
    const tabla = g => /^tabla/i.test(g.numeration || "");  // primero los gráficos y después las tablas
    const todas = data.filter(g => g.status).sort((a, b) => tabla(a) - tabla(b) || (a.order || 0) - (b.order || 0)).map(g => ({
      numero: (g.numeration || "").trim(), titulo: plano(g.title), nota: plano(g.note).replace(/\s*\[\d*\]/g, ""),
      marco: (g.externalframe || "").match(/https:\/\/datawrapper\.dwcdn\.net\/\w+\/\d+\//)?.[0],
      img: /\.(png|jpe?g|svg|jfif|webp)$/i.test(g.urldata || "") && g.urldata }));
    return { l: todas.filter(g => g.marco || g.img), fuera: todas.filter(g => !g.marco && !g.img && g.titulo).length };
  })());
  try { return await _figuras.get(f.cod); } catch { _figuras.delete(f.cod); return { l: [], fuera: 0 }; }
}

const lienzoFigura = g => g.marco ? `<iframe src="${g.marco}?plain=1&fitchart=1" title="${esc(g.titulo)}" sandbox="allow-scripts allow-same-origin allow-popups" loading="lazy"></iframe>`
  : `<img src="${esc(imagen(g.img))}" alt="${esc(g.titulo)}">`;

function pintarFigura(caja) {
  const { _figs: l, _fig: i } = caja, g = l[i], sitio = caja.querySelector(".figura");
  sitio.innerHTML = `<div class="cab"><figcaption title="${esc(g.titulo)}">${g.numero ? `<b>${esc(g.numero)}</b> ` : ""}${esc(g.titulo)}</figcaption>
      <div class="pasos">${l.length > 1 ? `<button type="button" data-fig="-1" aria-label="Gráfico anterior" ${i ? "" : "disabled"}>‹</button><span>${i + 1} de ${l.length}</span><button type="button" data-fig="1" aria-label="Gráfico siguiente" ${i < l.length - 1 ? "" : "disabled"}>›</button>` : ""}<button type="button" class="ampliar" data-ampliar>Ampliar</button></div></div>
    <div class="lienzo-figura">${lienzoFigura(g)}</div>${g.nota ? `<p class="sub" title="${esc(g.nota)}">${esc(g.nota)}</p>` : ""}`;
}

/* Cuántos gráficos de la ficha solo se ven en el Observatorio. */
function contarFuera(caja, n, quedan) {
  caja._fuera = n;
  if (n) caja.querySelector("[data-observatorio]").textContent = `Ver ${n} ${n > 1 ? "gráficos" : "gráfico"}${quedan ? " más" : ""} en el Observatorio`;
}

/* La imagen no llegó: se pasa al gráfico que sigue, y ese queda para verlo en el Observatorio. */
function quitarFigura(caja) {
  caja._figs.splice(caja._fig, 1);
  contarFuera(caja, caja._fuera + 1, caja._figs.length);
  if (caja._figs.length) { caja._fig = Math.min(caja._fig, caja._figs.length - 1); return pintarFigura(caja); }
  caja.classList.remove("con-figura"); caja.querySelector(".figura").remove(); ajustarTexto(caja);
}

function ampliarFigura(caja) {
  const g = caja._figs[caja._fig];
  abrirVentana(`${g.numero} ${g.titulo}`.trim(), `<div class="lienzo-figura">${lienzoFigura(g)}</div>${g.nota ? `<p class="sub">${esc(g.nota)}</p>` : ""}`, "figura-grande");
}
