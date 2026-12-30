/* Bloque Vigilancia: gráficos que responden al cursor y al toque. Los títulos dicen lo que muestran los datos y se escriben
   solos con cada actualización. Los colores rojo, naranja, amarillo y verde son siempre niveles oficiales de cada entidad. */
"use strict";

/* ------------------------------------------------------------ piezas comunes */
const NIVELES = ["rojo", "naranja", "amarillo"];
const plural = (n, uno, varios) => `${nf(n)} ${n === 1 ? uno : varios}`;
const contar = l => l.reduce((c, x) => { c[x] = (c[x] || 0) + 1; return c; }, {});
const codDep = dep => String(DEPARTAMENTOS.indexOf(dep) + 1).padStart(2, "0");
const marcar = (sel, clave, valor) => document.querySelectorAll(sel).forEach(b => b.setAttribute("aria-pressed", b.dataset[clave] === valor));

/* Dibuja ahora y cada vez que cambia el espacio disponible. */
function enTamano(caja, dibujar) {
  let previo = "";
  const intento = () => {
    const W = Math.floor(caja.clientWidth), H = Math.floor(caja.clientHeight);
    if (W < 60 || H < 40 || previo === W + "x" + H) return;
    previo = W + "x" + H; dibujar(W, H);
  };
  caja._obs?.disconnect(); caja._obs = new ResizeObserver(intento); caja._obs.observe(caja);
  intento();
}

function chispa(v, color = "var(--tinta)") {
  const min = Math.min(...v), max = Math.max(...v), y = x => 28 - (x - min) / (max - min || 1) * 26;
  return `<span class="chispa" style="--c:${color}" aria-hidden="true"><svg viewBox="0 0 100 30" preserveAspectRatio="none"><path d="M${v.map((x, i) =>
    `${(i * 100 / (v.length - 1)).toFixed(1)} ${y(x).toFixed(1)}`).join("L")}"/></svg><i style="top:${(y(v.at(-1)) / .3).toFixed(1)}%"></i></span>`;
}
const tiraNiveles = c => `<span class="tira-niveles">${NIVELES.filter(n => c[n]).map(n => `<i class="${n}" style="flex:${c[n]}" title="${c[n]} de nivel ${n}">${c[n]}</i>`).join("")}</span>`;

/* Varias líneas sobre el mismo eje. op: etiquetas (una por posición), series [{nombre, valores, color, ancho, raya, rotulo:
   "fin" o "pico"}], franjas [{de, a, nombre, fondo}], titulos (para el globo), dec, unidad, cero, aria. */
function lineas(caja, op) {
  enTamano(caja, (W, H) => {
    const n = op.etiquetas.length, vals = op.series.flatMap(s => s.valores).filter(v => v != null);
    const { marcas, dec } = escala(Math.min(...vals, ...(op.cero ? [0] : [])), Math.max(...vals, ...(op.cero ? [0] : [])), H < 210 ? 3 : 5);
    const y0 = marcas[0], y1 = marcas.at(-1), alFin = op.series.filter(s => s.rotulo === "fin");
    const m = { i: 10 + Math.max(...marcas.map(v => nf(v, dec).length)) * 6.6, a: 15, b: 24,
      d: alFin.length ? Math.min(W * .34, 16 + Math.max(...alFin.map(s => s.nombre.length)) * 6.6) : op.franjas ? 88 : 14 };
    const ancho = W - m.i - m.d, x = i => m.i + (n > 1 ? i * ancho / (n - 1) : 0), y = v => m.a + (y1 - v) / (y1 - y0) * (H - m.a - m.b);
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(op.aria)}">`;
    for (const f of op.franjas || []) {
      const a = Math.min(y1, f.a), b = Math.max(y0, f.de);
      if (a > b) s += `<rect x="${m.i}" y="${y(a)}" width="${ancho}" height="${y(b) - y(a)}" fill="${f.fondo}"/>${y(b) - y(a) > 11 ? `<text x="${W - m.d + 7}" y="${(y(a) + y(b)) / 2 + 4}">${esc(f.nombre)}</text>` : ""}`;
    }
    for (const v of marcas) s += `<line x1="${m.i}" x2="${W - m.d}" y1="${y(v)}" y2="${y(v)}" stroke="var(${v === 0 ? "--eje" : "--malla"})"/><text x="${m.i - 6}" y="${y(v) + 4}" text-anchor="end">${nf(v, dec)}</text>`;
    const cada = Math.ceil(n / Math.max(2, Math.floor(ancho / (Math.max(...op.etiquetas.map(e => String(e).length)) * 6.4 + 14))));
    for (let i = op.desdeInicio ? 0 : (n - 1) % cada; i < n; i += cada) s += `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${esc(op.etiquetas[i])}</text>`;
    op.series.forEach((l, k) => {
      const pts = l.valores.map((v, i) => v == null ? null : [x(i), y(v)]).filter(Boolean), u = pts.at(-1);
      s += `<g class="serie" data-k="${k}"><path d="M${pts.map(p => p.map(q => q.toFixed(1)).join(" ")).join("L")}" stroke="${l.color}" stroke-width="${l.ancho || 2}" ${l.raya ? 'stroke-dasharray="6 4"' : ""}/>
        ${l.rotulo === "fin" || l.ancho > 2 ? `<circle cx="${u[0]}" cy="${u[1]}" r="${l.ancho > 2 ? 5 : 3.5}" fill="${l.color}"/>` : ""}</g>`;
    });
    // nombres junto a cada línea, corridos lo necesario para que no se tapen
    const fines = alFin.map(l => { const i = l.valores.findLastIndex(v => v != null); return { l, x: x(i) + 9, y: y(l.valores[i]) + 4 }; }).sort((a, b) => a.y - b.y);
    fines.forEach((f, i) => { if (i) f.y = Math.max(f.y, fines[i - 1].y + 14); });
    const sobra = fines.length ? fines.at(-1).y - (H - m.b + 4) : 0;
    if (sobra > 0) for (let i = fines.length - 1, tope = H - m.b + 4; i >= 0; i--, tope -= 14) fines[i].y = Math.min(fines[i].y, tope);
    for (const f of fines) s += `<text class="nombre-serie" data-k="${op.series.indexOf(f.l)}" x="${W - m.d + 9}" y="${f.y}" ${f.l.ancho > 2 ? 'font-weight="700"' : ""}>${esc(f.l.nombre)}</text>`;
    const puestos = [];
    for (const l of op.series.filter(q => q.rotulo === "pico")) {
      const v = Math.max(...l.valores.filter(q => q != null)), i = l.valores.indexOf(v), texto = `${l.nombre}: ${nf(v, 1)}`, w = texto.length * 6.3;
      const sitios = [[0, -9], [0, 17], [w / 2 + 8, 4], [-w / 2 - 8, 4], [w / 2 + 8, -14], [-w / 2 - 8, -14], [w / 2 + 8, 20]].map(([dx, dy]) => [Math.max(m.i + w / 2, Math.min(W - m.d - w / 2, x(i) + dx)), y(v) + dy]);
      const libre = ([a, b]) => b > 10 && !puestos.some(([c, d, e]) => Math.abs(a - c) < (w + e) / 2 + 6 && Math.abs(b - d) < 14);
      const [px, py] = sitios.find(libre) || sitios[0];
      puestos.push([px, py, w]);
      s += `<text class="nombre-serie borde-texto" data-k="${op.series.indexOf(l)}" x="${px}" y="${py}" text-anchor="middle" ${l.ancho > 2 ? 'font-weight="700"' : ""}>${esc(texto)}</text>`;
    }
    s += `<line class="guia" y1="${m.a}" y2="${H - m.b}" stroke="var(--eje)" visibility="hidden"/>${op.series.map(l => `<circle class="marca" r="4.5" fill="${l.color}" stroke="var(--sup)" stroke-width="2" visibility="hidden"/>`).join("")}
      <rect x="${m.i}" y="0" width="${ancho}" height="${H}" fill="transparent"/></svg>`;
    caja.innerHTML = s;
    const svg = caja.firstElementChild, guia = svg.querySelector(".guia"), puntos = [...svg.querySelectorAll(".marca")];
    svg.onpointermove = svg.onpointerdown = e => {
      const i = Math.max(0, Math.min(n - 1, Math.round((e.clientX - svg.getBoundingClientRect().left - m.i) / ancho * (n - 1))));
      guia.setAttribute("x1", x(i)); guia.setAttribute("x2", x(i)); guia.setAttribute("visibility", "visible");
      op.series.forEach((l, k) => {
        const v = l.valores[i];
        puntos[k].setAttribute("visibility", v == null ? "hidden" : "visible");
        if (v != null) { puntos[k].setAttribute("cx", x(i)); puntos[k].setAttribute("cy", y(v)); }
      });
      const l = op.series.map(q => [q, q.valores[i]]).filter(([, v]) => v != null).sort((a, b) => b[1] - a[1]);
      globo.poner(e, `${esc(op.titulos?.[i] ?? op.etiquetas[i])}${l.map(([q, v]) => `<span class="dato-globo"><i style="background:${q.color}"></i>${esc(q.nombre)}<b>${nf(v, op.dec)}${esc(op.unidad || "")}</b></span>`).join("") || "<br>Sin dato"}`);
    };
    svg.onpointerleave = () => { guia.setAttribute("visibility", "hidden"); puntos.forEach(p => p.setAttribute("visibility", "hidden")); globo.ocultar(); };
    resaltarSerie(caja, caja._fija);
  });
}
/* Deja una serie en primer plano y atenúa las demás. */
function resaltarSerie(caja, k) {
  caja.querySelectorAll("[data-k]").forEach(g => g.classList.toggle("apagada", k != null && +g.dataset.k !== k));
}

/* ------------------------------------------------------------ ir al mapa */
function verEnMapa(punto, zoom, texto, casilla) {
  $("ventana").close(); abrirPestana("mapa");
  if (casilla && !$("chk-" + casilla).checked) { $("chk-" + casilla).checked = true; capas[casilla].addTo(mapa); }
  mapa.setView([punto.lat, punto.lon], zoom);
  L.popup().setLatLng([punto.lat, punto.lon]).setContent(texto).openOn(mapa);
}
const verSismo = s => verEnMapa(s, 8, globoSismo(s), "sismos");
const verRio = r => verEnMapa(r, 9, globoRio(r), "rios");

/* ------------------------------------------------------------ resumen */
const POR = { lluvia: "lluvias", quebradas: "huaicos" };
let capaPeru = "";
const recientes = horas => (D.bloques.sismos || []).filter(s => edad(s.fecha) <= horas * 60);

/* Un gráfico mínimo para cada señal, con los mismos datos de su pestaña. */
function minisenal(s) {
  const b = D.bloques, t = s.titulo;
  if (s.ir === "nino" && b.enfen) return chispa(b.enfen.icen.slice(-36).map(p => p[1]));
  if (/^Avisos? /.test(t) && b.avisos) return tiraNiveles(contar(b.avisos.lista.filter(a => a.estado === "vigente").map(a => a.nivel)));
  if (/huaico/.test(t) && b.zonas) return tiraNiveles(contar(Object.values(b.zonas.quebradas).map(n => COLOR[n])));
  if (/^Estaci/.test(t) && b.rios) return tiraNiveles(contar(b.rios.map(r => r.nivel)));
  if (/^Mayor sismo/.test(t)) {
    const l = recientes(720);
    return `<span class="chispa puntos-sismo" aria-hidden="true">${l.map(x => `<i class="${semaforoIGP(x.mag)}" style="left:${(100 - edad(x.fecha) / 432).toFixed(1)}%;top:${(100 - (x.mag - 3) * 22).toFixed(0)}%"></i>`).join("")}</span>`;
  }
  if (/^Volcán/.test(t)) return `<span class="focos-volcan">${["verde", "amarillo", "naranja", "rojo"].map(c => `<i class="${c}${c === s.nivel ? " activo" : ""}"></i>`).join("")}</span>`;
  if (/^Inflación/.test(t) && b.inei) return chispa(b.inei.inflacion.puntos.map(p => p[1]));
  if (/^Dólar/.test(t) && b.bis) return chispa(b.bis.cambio.puntos.map(p => p[1]));
  return "";
}

function pintarResumen() {
  const con = c => D.senales.filter(s => s.nivel === c).length;
  const cuenta = NIVELES.filter(con).map((c, i) => `${con(c)} en ${i ? "" : "nivel "}${c}`);
  $("resumen-lectura").innerHTML = `Señales que vigilar hoy, ${dia(D.generado)}: ` + (cuenta.length
    ? `<b>${new Intl.ListFormat("es").format(cuenta)}</b>, según la entidad que las publica.` : "ninguna en nivel de alerta.");
  $("lista-senales").innerHTML = D.senales.map(s => `<article class="tarjeta senal ${s.nivel ? "de-" + s.nivel : ""}">
      <div class="cab">${etiqueta(s.nivel, s.estado)}${VINCULOS[s.ir] ? `<button class="enlace oe" type="button" data-pedn="${esc(s.ir)}" title="PEDN al 2050: ${esc(PEDN.oe[VINCULOS[s.ir][0][0]][0])}">OE ${VINCULOS[s.ir][0][0]}</button>` : ""}</div>
      <div class="dato-senal"><div class="cifra">${esc(s.cifra)}</div>${minisenal(s)}</div>
      <h3><button class="tapa" type="button" data-ir="${esc(s.ir)}">${esc(s.titulo)}</button></h3>
      <p title="${esc(s.detalle)}">${esc(s.detalle)} <a href="${enlaceSeguro(s.url)}" target="_blank" rel="noopener">${esc(s.fuente)}</a></p>
    </article>`).join("");
  if (D.bloques.nino) grafico($("r-nino"), serieNino("nino12"));
  $("r-noticias").innerHTML = D.noticias.filter(n => n.url.includes("www.gob.pe")).slice(0, 8).map(n =>
    `<li><a href="${enlaceSeguro(n.url)}" target="_blank" rel="noopener">${esc(n.titulo)}</a><span class="sub">${esc(n.fuente)}, ${fechaHora(n.fecha)}</span></li>`).join("");
  soloCompletos($("r-noticias"));
  pintarPeru();
}

const gotita = c => `<path d="M0-8C2.4-4.2 4.8-1.8 4.8 1.4a4.8 4.8 0 0 1-9.6 0C-4.8-1.8-2.4-4.2 0-8z" fill="${c}" stroke="#191919" stroke-width="1.1"/>`;

/* Mapa de distritos por nivel oficial, con los sismos de 72 horas, los ríos en aviso y el volcán en alerta. */
function pintarPeru() {
  const z = D.bloques.zonas, caja = $("r-peru");
  if (!z) { $("r-mapa-titulo").textContent = "SENAMHI todavía no entrega los avisos de hoy"; caja.replaceChildren(); return; }
  const peor = k => Math.max(0, ...Object.values(z[k])), cuantos = (k, n) => Object.values(z[k]).filter(x => x === n).length;
  capaPeru ||= peor("lluvia") >= peor("quebradas") ? "lluvia" : "quebradas";
  marcar("[data-peru]", "peru", capaPeru);
  const niveles = z[capaPeru], n = peor(capaPeru), sis = recientes(72), rios = D.bloques.rios || [], v = D.bloques.volcan;
  $("r-mapa-titulo").textContent = n > 1 ? `${plural(cuantos(capaPeru, n), "distrito", "distritos")} en nivel ${COLOR[n]} por ${POR[capaPeru]}` : `Ningún distrito en aviso por ${POR[capaPeru]}`;
  $("r-mapa-nota").innerHTML = `${aFuente("SENAMHI", D.estado.zonas.url)}, ${dia(z.fecha)}. Toca un departamento para ver sus distritos.`;
  enTamano(caja, () => mapaPeru(caja, {
    color: d => TONO[COLOR[niveles[d.ubigeo]]] || "#e4e6e8",
    globo: (_, d) => [`${d.dep}. ${niveles[d.ubigeo] > 1 ? `Nivel ${niveles[d.ubigeo]}, ${COLOR[niveles[d.ubigeo]]}` : "Sin aviso"} por ${POR[capaPeru]}`, d.nombre],
    alElegir: (_, d) => fichaDepartamento(d.dep),
    marcas: (x, y) => rios.map((r, i) => `<g data-rio="${i}" data-titulo="${esc(r.rio ? "Río " + r.rio : r.estacion)}" data-detalle="Nivel ${esc(r.nivel)}. Estación ${esc(r.estacion)}, ${esc(r.dep)}" transform="translate(${x(r.lon)} ${y(r.lat)})">${gotita(TONO[r.nivel])}</g>`).join("")
      + (v?.lat ? `<g data-ir="sismos" data-titulo="Volcán ${esc(v.volcan)}" data-detalle="Alerta ${esc(v.color)} del IGP" transform="translate(${x(v.lon)} ${y(v.lat)})"><path d="M0-8 8 6H-8z" fill="${TONO[v.color]}" stroke="#191919" stroke-width="1.3"/></g>` : "")
      + sis.map((s, i) => `<circle data-sis="${i}" data-titulo="Magnitud ${nf(s.mag, 1)}" data-detalle="${esc(s.ref)}. ${fechaHora(s.fecha)}" cx="${x(s.lon)}" cy="${y(s.lat)}" r="${Math.max(4, (s.mag - 2) * 2.7)}" fill="${TONO[semaforoIGP(s.mag)]}" stroke="#191919" stroke-width="1.3"/>`).join(""),
    alMarcar: m => m.dataset.sis ? verSismo(sis[m.dataset.sis]) : m.dataset.rio ? verRio(rios[m.dataset.rio]) : abrirPestana("sismos")
  }));
}

/* ------------------------------------------------------------ avisos */
let nivelAnios = "", capaDep = "";

function pintarAvisos() {
  const a = D.bloques.avisos, z = D.bloques.zonas, r = D.bloques.rios;
  // si SENAMHI no confirmó el dato a tiempo, se dice; no se deja lo anterior como si siguiera vigente
  const falta = k => `SENAMHI no entrega este dato por ahora. Último: ${esc(D.estado[k]?.dato || "ninguno")}.`;
  if (a) { lineaAvisos(a.lista); aniosAvisos(a.anios); }
  else { $("av-titulo").textContent = "Avisos meteorológicos"; $("avisos-lista").innerHTML = `<li class="sub">${falta("avisos")}</li>`; $("avisos-anios").innerHTML = ""; }
  if (z) barrasDep(z); else { $("dep-titulo").textContent = "Lluvias y huaicos"; $("avisos-dep").innerHTML = `<p class="sub">${falta("zonas")}</p>`; }
  $("avisos-rios").innerHTML = !r ? `<li class="sub">${falta("rios")}</li>` : r.map((x, i) => `<li><button type="button" class="fila-rio" data-i="${i}" title="Nivel ${esc(x.nivel)}. Estación ${esc(x.estacion)}, ${esc(x.lugar)}, ${fechaHora(x.fecha)}. ${esc(x.peligro)}">${icono(x.nivel)}<b>${x.rio ? esc(x.rio) : esc(x.estacion)}</b><small>${esc(x.dep)}</small></button></li>`).join("")
    || '<li class="sub">SENAMHI no tiene ríos en aviso.</li>';
  const rojos = r?.filter(x => x.nivel === "rojo").length;
  $("rio-titulo").textContent = !r?.length ? "Ríos sin aviso" : rojos ? `${plural(r.length, "estación", "estaciones")} de río en aviso, ${rojos} en rojo` : `${plural(r.length, "estación", "estaciones")} de río en aviso`;
  $("avisos-rios").onclick = e => { const b = e.target.closest("[data-i]"); if (b) verRio(r[b.dataset.i]); };
  ajustarAvisos();
}

/* Si una lista no cabe entera, aparece el botón que la abre completa. */
function ajustarAvisos() {
  document.querySelectorAll("[data-completa]").forEach(b => {
    const lista = $(b.dataset.completa);
    b.hidden = !soloCompletos(lista);
    b.textContent = `Ver los ${lista.children.length}`;
    b.onclick = () => {
      const copia = lista.cloneNode(true);
      copia.id = ""; copia.className = lista.className.replace("crece", "") + (lista.id === "avisos-rios" ? " rios" : "");
      for (const li of copia.children) li.style.visibility = "";
      abrirVentana(b.previousElementSibling.textContent, "", lista.id === "avisos-lista" ? "ancha" : "media");
      $("ventana-cuerpo").replaceChildren(...lista.id === "avisos-lista" ? [$("avisos-dias").cloneNode(true)] : [], copia);
      $("ventana-cuerpo").onclick = e => { const i = e.target.closest("[data-i]")?.dataset.i; if (i) verRio(D.bloques.rios[i]); };
    };
  });
}

/* Cada aviso como una barra entre su inicio y su fin, con el día de hoy marcado. */
function lineaAvisos(l) {
  const hoy = new Date().toLocaleDateString("en-CA", { timeZone: LIMA }), ms = f => Date.parse(f + "T12:00:00Z");
  const vigentes = l.filter(x => x.inicio <= hoy).length, porVenir = l.length - vigentes, rojos = l.filter(x => x.nivel === "rojo").length;
  $("av-titulo").textContent = !l.length ? "SENAMHI no tiene avisos meteorológicos en curso" : [vigentes && plural(vigentes, "aviso vigente", "avisos vigentes"),
    porVenir && (vigentes ? `${porVenir} por empezar` : plural(porVenir, "aviso por empezar", "avisos por empezar"))].filter(Boolean).join(" y ") + (rojos ? `; ${rojos} de nivel rojo` : "");
  if (!l.length) { $("avisos-dias").innerHTML = $("avisos-lista").innerHTML = ""; return; }
  const ini = l.reduce((m, x) => x.inicio < m ? x.inicio : m, hoy), fin = l.reduce((m, x) => x.fin > m ? x.fin : m, hoy);
  const pos = f => Math.round((ms(f) - ms(ini)) / 864e5), dias = pos(fin) + 1, pct = v => (v * 100 / dias).toFixed(3) + "%";
  $("avisos-lista").style.setProperty("--dia", pct(1)); $("avisos-lista").style.setProperty("--hoy", pct(pos(hoy)));
  $("avisos-dias").innerHTML = Array.from({ length: dias }, (_, i) => {
    const f = new Date(ms(ini) + i * 864e5).toISOString().slice(0, 10);
    return `<span class="${f === hoy ? "hoy" : ""}">${f === hoy ? "Hoy" : dia(f).replace(" ", "<i> ") + "</i>"}</span>`;
  }).join("");
  $("avisos-lista").innerHTML = l.map(x => `<li><a href="${enlaceSeguro(x.url)}" target="_blank" rel="noopener" title="${esc(x.titulo)}. Aviso ${x.numero}, ${periodo(x.inicio, x.fin)}">
      <span class="nom">${icono(x.nivel)}<span>${esc(x.titulo)}</span></span>
      <span class="plazo"><i class="${x.nivel}${x.inicio > hoy ? " futuro" : ""}" style="left:${pct(pos(x.inicio))};width:${pct(pos(x.fin) - pos(x.inicio) + 1)}"><span>${periodo(x.inicio, x.fin)}</span></i></span></a></li>`).join("");
}

/* Avisos por año y nivel. Al tocar un nivel, las columnas muestran solo ese. */
function aniosAvisos(anios) {
  const l = Object.keys(anios), este = l.at(-1), antes = l.slice(0, -1).map(x => anios[x].rojo || 0), rojos = anios[este].rojo || 0;
  $("anios-titulo").textContent = `${plural(rojos, "aviso rojo", "avisos rojos")} en ${este}` + (rojos > antes.reduce((s, v) => s + v, 0) ? `: más que en los ${antes.length} años anteriores juntos`
    : rojos > Math.max(...antes) ? `, el máximo desde ${l[0]}` : "");
  $("avisos-niveles").innerHTML = NIVELES.map(n => `<button type="button" data-nivel="${n}" aria-pressed="${n === nivelAnios}">${icono(n)}${n[0].toUpperCase() + n.slice(1)}</button>`).join("");
  const valor = (x, n) => !nivelAnios || n === nivelAnios ? anios[x][n] || 0 : 0, total = x => NIVELES.reduce((s, n) => s + valor(x, n), 0), tope = Math.max(...l.map(total), 1);
  const caja = $("avisos-anios");
  if (caja.children.length !== l.length) caja.innerHTML = l.map(() => `<div class="anio"><b></b><span class="pila">${NIVELES.map(n => `<i class="${n}"></i>`).join("")}</span><small></small></div>`).join("");
  l.forEach((x, i) => {
    const c = caja.children[i];
    c.dataset.globo = `${x}: ${NIVELES.map(n => `${nf(anios[x][n] || 0)} de nivel ${n}`).join(", ")}`;
    c.querySelector("b").textContent = nf(total(x)); c.querySelector("small").textContent = x;
    c.querySelector(".pila").style.setProperty("--h", total(x) / tope);
    NIVELES.forEach((n, k) => { c.querySelectorAll(".pila i")[k].style.flex = valor(x, n); });
  });
  $("avisos-niveles").onclick = e => { const b = e.target.closest("[data-nivel]"); if (b) { nivelAnios = nivelAnios === b.dataset.nivel ? "" : b.dataset.nivel; aniosAvisos(anios); } };
  caja.onpointermove = e => { const c = e.target.closest(".anio"); if (c) globo.ver(e, c.dataset.globo.split(": ")[1], c.dataset.globo.split(": ")[0]); };
  caja.onpointerleave = () => globo.ocultar();
}

/* Qué parte de los distritos de cada departamento está en aviso, por nivel. */
async function barrasDep(z) {
  capaDep ||= Object.values(z.quebradas).filter(n => n === 4).length > Object.values(z.lluvia).filter(n => n === 4).length ? "quebradas" : "lluvia";
  marcar("[data-capa-dep]", "capaDep", capaDep);
  const ds = await cargarDistritos().catch(() => []), niveles = z[capaDep], deps = {};
  for (const d of ds) { const x = deps[d.dep] ??= { dep: d.dep, total: 0, 2: 0, 3: 0, 4: 0 }; x.total++; if (niveles[d.ubigeo] > 1) x[niveles[d.ubigeo]]++; }
  const l = Object.values(deps).filter(x => x[2] + x[3] + x[4]).sort((a, b) => b[4] - a[4] || b[3] - a[3] || b[2] - a[2]), sin = Object.values(deps).length - l.length;
  const n = [4, 3, 2].find(k => l[0]?.[k]);
  $("dep-titulo").textContent = n ? `${l[0].dep} tiene ${plural(l[0][n], "distrito", "distritos")} en nivel ${COLOR[n]} por ${POR[capaDep]}` : `Ningún distrito en aviso por ${POR[capaDep]}`;
  $("dep-nota").innerHTML = `${aFuente("SENAMHI", D.estado.zonas.url)}, ${dia(z.fecha)}. Parte de los distritos en aviso${sin && n ? `; ${sin === 1 ? "un departamento no tiene" : `${sin} departamentos no tienen`}` : ""}. Toca uno para verlo.`;
  $("avisos-dep").innerHTML = l.map(x => `<button type="button" data-dep="${esc(x.dep)}" title="${esc(x.dep)}: ${[4, 3, 2].filter(k => x[k]).map(k => `${x[k]} en nivel ${COLOR[k]}`).join(", ")}, de ${x.total} distritos"><span>${esc(x.dep)}</span>
    <i>${[4, 3, 2].map(k => x[k] ? `<b class="${COLOR[k]}" style="width:${x[k] / x.total * 100}%"></b>` : "").join("")}</i><em>${x[4] + x[3] + x[2]}</em></button>`).join("");
  $("avisos-dep").onclick = e => { const b = e.target.closest("[data-dep]"); if (b) fichaDepartamento(b.dataset.dep); };
}

/* Tendencias, riesgos y oportunidades de un departamento en el Observatorio, con el botón que abre cada lista. */
function enObservatorio(cod, titulo) {
  const n = D.bloques.observatorio?.departamentos?.[cod];
  return n ? `<h4>${esc(titulo)}</h4><div class="botones">${[["f12", "tendencias"], ["f22", "riesgos"], ["f23", "oportunidades"]].map(([k, t], i) => n[i] ? `<button type="button" data-abrir="${k}" data-lugar="${cod}">${n[i]} ${t}</button>` : "").join("")}</div>` : "";
}

/* Ventana de un departamento: sus distritos por nivel, sus ríos y sismos, y lo que el Observatorio publica sobre él. */
async function fichaDepartamento(dep) {
  const z = D.bloques.zonas, cod = codDep(dep), suyos = (await cargarDistritos()).filter(d => d.dep === dep);
  const sis = (D.bloques.sismos || []).filter(s => depSismo(s) === dep), mayor = sis.reduce((a, b) => !a || b.mag > a.mag ? b : a, null);
  const rios = (D.bloques.rios || []).filter(r => r.dep === dep);
  let capa = z && (Math.max(0, ...suyos.map(d => z.lluvia[d.ubigeo] || 0)) >= Math.max(0, ...suyos.map(d => z.quebradas[d.ubigeo] || 0)) ? "lluvia" : "quebradas");
  abrirVentana(dep, `<div class="ficha-dep"><div class="columna">${z ? `<div class="segmento">${Object.keys(POR).map(k => `<button type="button" data-capa="${k}">${k === "lluvia" ? "Lluvias, 24 horas" : "Quebradas (huaicos)"}</button>`).join("")}</div>` : ""}<div id="mapa-dep" class="mapa-peru"></div></div>
    <div class="columna datos-dep"><div id="niveles-dep"></div>
      ${rios.length ? `<h4>Ríos en aviso</h4><p>${rios.map(r => `${icono(r.nivel).replace("<svg", '<svg class="chico"')} ${esc(r.rio || r.estacion)}, estación ${esc(r.estacion)}`).join("<br>")}</p>` : ""}
      <h4>Sismos en 12 meses</h4><p>${sis.length ? `${plural(sis.length, "reportado", "reportados")} por el IGP. El mayor: M ${nf(mayor.mag, 1)}, el ${dia(mayor.fecha)}, a ${esc(mayor.ref.split(" - ")[0])}.` : "Ninguno reportado por el IGP."}</p>
      ${enObservatorio(cod, "En el Observatorio de CEPLAN")}
      ${z ? `<p class="sub">Niveles de SENAMHI, ${dia(z.fecha)}. Cada distrito aparece con su nivel más alto.</p>` : ""}</div></div>`, "media");
  const pintar = () => {
    if (!z) return;
    const niveles = z[capa];
    marcar("#ventana [data-capa]", "capa", capa);
    $("niveles-dep").innerHTML = [4, 3, 2].map(n => [n, suyos.filter(d => niveles[d.ubigeo] === n).map(d => d.nombre).sort((a, b) => a.localeCompare(b))]).filter(([, l]) => l.length)
      .map(([n, l]) => `<p>${ficha(n, "")} <b>Nivel ${COLOR[n]}: ${l.length} de ${suyos.length} distritos.</b> ${esc(l.join(", "))}.</p>`).join("") || `<p>Ningún distrito en aviso por ${POR[capa]}.</p>`;
    mapaPeru($("mapa-dep"), { zona: cod, clave: d => d.ubigeo, color: d => TONO[COLOR[niveles[d.ubigeo]]] || "#e4e6e8",
      globo: (_, d) => [niveles[d.ubigeo] > 1 ? `Nivel ${niveles[d.ubigeo]}, ${COLOR[niveles[d.ubigeo]]}` : "Sin aviso", d.nombre] });
  };
  $("ventana-cuerpo").onclick = e => { const b = e.target.closest("[data-capa]"); if (b) { capa = b.dataset.capa; pintar(); } };
  pintar();
}

/* ------------------------------------------------------------ el niño */
const TINTAS_NINO = ["#1f5a96", "#0b7a75", "#8a4fbf", "#a0622d", "#6b7280", "#3f7f3f"];
let mar = "nino12";

function pintarNino() {
  const n = D.bloques.nino, e = D.bloques.enfen, t = D.bloques.trimestre;
  $("nino-lectura").innerHTML = [
    e && `<b>${esc(e.sistema)}</b>, según el <a href="${enlaceSeguro(e.url)}" target="_blank" rel="noopener">comunicado ENFEN ${esc(e.numero)}</a> del ${dia(e.fecha)}. Índice Costero El Niño (ICEN) de ${esc(e.mes)}: <b>${nf(e.valor, 2)} °C, categoría ${esc(e.categoria)}</b>.`,
    n?.alerta && `La NOAA informa: <a href="${enlaceSeguro(n.url)}" target="_blank" rel="noopener">${esc(n.alerta)}</a>.`
  ].filter(Boolean).join(" ");
  if (e?.eventos?.length) compararNinos(e);
  pintarMar();
  if (t) $("trimestre").innerHTML = `<div><h3>${titularLluvia(t)}</h3><p class="sub">Pronóstico ${esc(t.trimestre)}, probabilidad en %. ${aFuente("SENAMHI", D.estado.trimestre.url)}, ${dia(t.emision)}.</p></div>
    <div class="puntos"><span><i class="tramo bajo"></i>Bajo lo normal</span><span><i class="tramo medio"></i>Normal</span><span><i class="tramo alto"></i>Sobre lo normal</span></div>
    <ul class="crece sectores">${t.sectores.map(s => `<li><span>${esc(s.sector)}</span>
      <span class="apilada" role="img" aria-label="Bajo lo normal ${s.inferior} %, normal ${s.normal} %, sobre lo normal ${s.superior} %">
      ${[["bajo", s.inferior], ["medio", s.normal], ["alto", s.superior]].map(([c, v]) => v ? `<i class="tramo ${c}" style="flex:${v}" title="${v} %">${v >= 15 ? v : ""}</i>` : "").join("")}</span></li>`).join("")}</ul>`;
}

function titularLluvia(t) {
  const mas = t.sectores.filter(s => s.superior > s.normal && s.superior > s.inferior).length, menos = t.sectores.filter(s => s.inferior > s.normal && s.inferior > s.superior).length;
  return mas >= menos && mas ? `Más lluvia de lo normal en ${mas} de ${t.sectores.length} sectores` : menos ? `Menos lluvia de lo normal en ${menos} de ${t.sectores.length} sectores` : "Lluvias previstas cerca de lo normal";
}

/* El Niño en curso frente a los más intensos desde 1950, contados desde su primer mes en condiciones cálidas. */
function compararNinos(e) {
  const ev = e.eventos, este = ev.find(x => x.en_curso), pico = x => Math.max(...x.valores), largo = Math.max(...ev.map(x => x.valores.length)), [debil, moderada, fuerte, extra] = e.umbrales;
  const rival = ev.filter(x => x !== este).sort((a, b) => pico(b) - pico(a))[0], mes = este && este.valores.length;
  $("ninos-titulo").textContent = !este ? `Sin El Niño costero en curso; el más intenso fue el de ${rival.nombre}` : pico(este) > pico(rival)
    ? `El Niño de ${este.nombre} ya es el más intenso desde ${e.desde}: ${nf(pico(este), 2)} °C` : `El Niño de ${este.nombre} llega a ${nf(pico(este), 2)} °C; el de ${rival.nombre} alcanzó ${nf(pico(rival), 2)} °C`;
  $("ninos-sub").innerHTML = `ICEN por mes desde que empezó cada evento, en °C sobre lo normal${este ? `. El actual va en su mes ${mes}, desde ${esc(este.inicio)}` : ""}. ${aFuente("IGP", "http://met.igp.gob.pe/datos/ICEN.txt")} y categorías del ENFEN.`;
  let i = 0;
  const series = ev.map(x => ({ nombre: x.nombre, valores: Array.from({ length: largo }, (_, k) => x.valores[k] ?? null), rotulo: "pico", ...(x === este ? { color: "#e30613", ancho: 3.5 } : { color: TINTAS_NINO[i++] }) }));
  const caja = $("g-ninos"), chips = $("ninos-chips");
  chips.innerHTML = series.map((s, k) => `<button type="button" data-k="${k}" aria-pressed="${caja._fija === k}"><i style="background:${s.color}"></i>${esc(s.nombre)}${ev[k] === este ? ", en curso" : ""}</button>`).join("");
  lineas(caja, { etiquetas: Array.from({ length: largo }, (_, k) => `${k + 1}`), titulos: Array.from({ length: largo }, (_, k) => `Mes ${k + 1} del evento`), series: [...series], cero: true, dec: 2, unidad: " °C", desdeInicio: true,
    aria: $("ninos-titulo").textContent, franjas: [[-9, debil, "Neutra", "transparent"], [debil, moderada, "Débil", "rgb(227 6 19 / .035)"], [moderada, fuerte, "Moderada", "rgb(227 6 19 / .07)"], [fuerte, extra, "Fuerte", "rgb(227 6 19 / .11)"], [extra, 99, "Extraordinaria", "rgb(227 6 19 / .16)"]]
      .map(([de, a, nombre, fondo]) => ({ de, a, nombre, fondo })) });
  const chip = x => x.target.closest("[data-k]");
  chips.onclick = x => { const b = chip(x); if (!b) return; caja._fija = caja._fija === +b.dataset.k ? null : +b.dataset.k; chips.querySelectorAll("button").forEach(c => c.setAttribute("aria-pressed", +c.dataset.k === caja._fija)); resaltarSerie(caja, caja._fija); };
  chips.onpointerover = x => { const b = chip(x); if (b) resaltarSerie(caja, +b.dataset.k); };
  chips.onpointerleave = () => resaltarSerie(caja, caja._fija);
}

function pintarMar() {
  const n = D.bloques.nino;
  marcar("[data-mar]", "mar", mar);
  if (!n) return;
  const o = n.oni.at(-1);
  grafico($("g-mar"), mar !== "oni" ? { ...serieNino(mar), titulo: mar === "nino12" ? "Mar de la costa norte, por semana" : "Mar del Pacífico central, por semana" } : { tipo: "linea", titulo: "Índice oceánico de la NOAA (ONI)", cero: true, dec: 2, unidad: "°C", cifra: `${nf(o.valor, 2)} °C`,
    sub: `Promedio de tres meses, ${esc(o.trimestre)} ${o.anio}. ${aFuente("NOAA", D.estado.nino.url)}.`, ref: { valor: .5, nombre: "El Niño desde 0.5" }, puntos: n.oni.map(x => [`${x.trimestre} ${x.anio}`, x.valor]) });
}

/* ------------------------------------------------------------ sismos y volcanes */
const S = { dep: "", mes: "" };
const depSismo = s => { const t = sinTildes(s.ref.split(" - ").pop()); return /callao/.test(t) ? "Callao" : DEPARTAMENTOS.find(d => sinTildes(d) === t) || ""; };
const pasa = (s, sinDep, sinMes) => s.mag >= magMin && (sinDep || !S.dep || depSismo(s) === S.dep) && (sinMes || !S.mes || s.fecha.startsWith(S.mes));
const nombreMes = k => `${MESES[k.slice(5, 7) - 1]} ${k.slice(0, 4)}`;

function pintarSismos() {
  const v = D.bloques.volcan, t = D.bloques.tsunami, CAT = { InformationBulletin: "informativo, sin alerta", Information: "informativo, sin alerta", Warning: "alerta", Advisory: "aviso", Watch: "vigilancia", Threat: "amenaza" };
  $("otros-peligros").innerHTML = [
    v && `${etiqueta(v.color, `Volcán ${v.volcan}: alerta ${v.color}`)} <a href="${enlaceSeguro(v.url)}" target="_blank" rel="noopener">Boletín ${esc(v.boletin)} del IGP</a>, ${fechaDia(v.fecha)}`,
    t && `${etiqueta(null, "Tsunamis")} El último boletín del Pacífico es <a href="${enlaceSeguro(t.url)}" target="_blank" rel="noopener">${esc(CAT[t.categoria] || t.categoria)}</a>, ${fechaDia(t.fecha)}`
  ].filter(Boolean).map(x => `<span>${x}</span>`).join("");
  dispersion(); filtrarSismos();
}

/* Cada sismo de los últimos 12 meses: cuándo fue y de qué magnitud. */
function dispersion() {
  const caja = $("g-dispersion"), l = [...(D.bloques.sismos || [])].sort((a, b) => b.mag - a.mag);
  if (!l.length) return;
  caja._l = l;
  enTamano(caja, (W, H) => {
    const fin = Date.now(), ini = fin - 366 * 864e5, bajo = Math.floor(l.at(-1).mag), alto = Math.max(7, Math.ceil(l[0].mag + .3)), m = { i: 26, d: 10, a: 8, b: 22 };
    const x = f => m.i + (new Date(f) - ini) / (fin - ini) * (W - m.i - m.d), y = v => m.a + (alto - v) / (alto - bajo) * (H - m.a - m.b);
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Sismos de los últimos 12 meses por fecha y magnitud">`;
    for (let k = bajo; k <= alto; k++) s += `<line x1="${m.i}" x2="${W - m.d}" y1="${y(k)}" y2="${y(k)}" stroke="var(--malla)"/><text x="${m.i - 6}" y="${y(k) + 4}" text-anchor="end">${k}</text>`;
    const umbrales = [[4.5, "Amarillo desde 4.5"], [6, "Rojo desde 6.0"]];
    s += umbrales.map(([v]) => `<line x1="${m.i}" x2="${W - m.d}" y1="${y(v)}" y2="${y(v)}" stroke="var(--tinta2)" stroke-dasharray="5 4"/>`).join("");
    for (let d = new Date(ini), i = 0; i < 13; i++) { d = new Date(d.getFullYear(), d.getMonth() + 1, 1); const px = x(d); if (px < W - m.d - 14 && (W > 520 || i % 2)) s += `<text x="${px}" y="${H - 6}" text-anchor="middle">${MESES[d.getMonth()]}${d.getMonth() ? "" : ` ${d.getFullYear()}`}</text>`; }
    s += l.map((q, i) => `<circle data-i="${i}" cx="${x(q.fecha).toFixed(1)}" cy="${y(q.mag).toFixed(1)}" r="${(2.2 + Math.max(0, q.mag - 3.5) * 2.1).toFixed(1)}" fill="${TONO[semaforoIGP(q.mag)]}"/>`).join("");
    s += l.filter(q => q.mag >= 6).slice(0, 4).map((q, i) => { const px = x(q.fecha), der = px > W - 150; return `<text class="borde-texto" data-i="${i}" x="${px + (der ? -14 : 14)}" y="${y(q.mag) + 4}" text-anchor="${der ? "end" : "start"}" font-weight="600">M ${nf(q.mag, 1)}, ${dia(q.fecha)}</text>`; }).join("")
      + umbrales.map(([v, c]) => `<text class="borde-texto" x="${m.i + 4}" y="${y(v) - 5}">${c}</text>`).join("");
    caja.innerHTML = s + "</svg>";
    const svg = caja.firstElementChild, circulos = [...svg.querySelectorAll("circle")], sitio = l.map(q => [x(q.fecha), y(q.mag)]);
    const cerca = e => { const r = svg.getBoundingClientRect(), a = e.clientX - r.left, b = e.clientY - r.top; let mejor = 15, cual = -1;
      sitio.forEach(([p, q], i) => { const d = Math.hypot(p - a, q - b) - (l[i].mag > 5 ? 4 : 0); if (d < mejor && pasa(l[i])) { mejor = d; cual = i; } }); return cual; };
    let previo = -1;
    svg.onpointermove = svg.onpointerdown = e => {
      const i = cerca(e);
      if (i !== previo) { circulos[previo]?.classList.remove("sobre"); circulos[i]?.classList.add("sobre"); previo = i; }
      svg.style.cursor = i < 0 ? "" : "pointer";
      if (i < 0) globo.ocultar(); else globo.ver(e, `${l[i].ref}. ${fechaHora(l[i].fecha)}, a ${l[i].prof} km de profundidad`, `Magnitud ${nf(l[i].mag, 1)}`);
    };
    svg.onpointerleave = () => { circulos[previo]?.classList.remove("sobre"); previo = -1; globo.ocultar(); };
    svg.onclick = e => { const i = cerca(e); if (i >= 0) verSismo(l[i]); };
    atenuarSismos();
  });
}
const atenuarSismos = () => $("g-dispersion").querySelectorAll("[data-i]").forEach(c => c.classList.toggle("fuera", !pasa($("g-dispersion")._l[c.dataset.i])));

/* Al tocar un mes, un departamento o una magnitud se filtra todo lo demás. */
function filtrarSismos() {
  const l = D.bloques.sismos || [], vistos = l.filter(s => pasa(s)), cual = [S.dep && `en ${S.dep}`, S.mes ? `en ${nombreMes(S.mes)}` : "en 12 meses", magMin && `de magnitud ${nf(magMin, 1)} o más`].filter(Boolean).join(" ");
  const mayor = vistos.reduce((a, b) => !a || b.mag > a.mag ? b : a, null);
  $("sis-titulo").textContent = `${plural(vistos.length, "sismo", "sismos")} ${cual}`;
  $("sis-sub").innerHTML = `${mayor ? `El mayor fue de M ${nf(mayor.mag, 1)}, el ${dia(mayor.fecha)}. ` : ""}${aFuente("IGP", D.estado.sismos.url)}, con los colores de su semáforo. ${S.dep || S.mes ? '<button type="button" class="enlace" id="sis-todos">Quitar el filtro</button>' : "Toca un punto para verlo en el mapa."}`;
  if ($("sis-todos")) $("sis-todos").onclick = () => { S.dep = S.mes = ""; filtrarSismos(); };
  // por mes
  const meses = Array.from({ length: 12 }, (_, i) => { const h = new Date(), d = new Date(h.getFullYear(), h.getMonth() - 11 + i, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; });
  const porMes = meses.map(k => l.filter(s => pasa(s, false, true) && s.fecha.startsWith(k)).length), tope = Math.max(...porMes, 1), caja = $("g-meses");
  if (caja.children.length !== 12) caja.innerHTML = meses.map(() => '<button type="button"><b></b><i></i><span></span></button>').join("");
  meses.forEach((k, i) => { const b = caja.children[i]; b.dataset.mes = k; b.title = `${nombreMes(k)}: ${plural(porMes[i], "sismo", "sismos")}`; b.setAttribute("aria-pressed", S.mes === k); b.children[0].textContent = porMes[i]; b.children[1].style.setProperty("--h", porMes[i] / tope); b.children[2].textContent = MESES[k.slice(5) - 1]; });
  caja.onclick = e => { const b = e.target.closest("button"); if (b) { S.mes = S.mes === b.dataset.mes ? "" : b.dataset.mes; filtrarSismos(); } };
  // por departamento
  const enMapa = l.filter(s => pasa(s, true)), porDep = contar(enMapa.map(depSismo).filter(Boolean)), orden = Object.entries(porDep).sort((a, b) => b[1] - a[1]), max = orden[0]?.[1] || 1, mapita = $("g-sismos-mapa");
  $("sis-mapa-titulo").textContent = orden.length ? `${orden[0][0]} concentra ${nf(orden[0][1] * 100 / enMapa.length)} % de los sismos` : "Sin sismos con este filtro";
  $("sis-rampa").innerHTML = max > 1 ? `<span>1 sismo</span>${AZULES.map(c => `<i style="background:${c}"></i>`).join("")}<span>${max}</span>` : "";
  const fuertes = enMapa.filter(s => s.mag >= 4.5).sort((a, b) => b.mag - a.mag);
  enTamano(mapita, () => mapaPeru(mapita, { elegida: S.dep && codDep(S.dep), color: d => porDep[d.dep] ? AZULES[Math.min(4, Math.ceil(porDep[d.dep] / max * 5) - 1)] : "#eceeef",
    globo: (_, d) => [plural(porDep[d.dep] || 0, "sismo", "sismos"), d.dep], alElegir: (_, d) => { S.dep = S.dep === d.dep ? "" : d.dep; filtrarSismos(); },
    marcas: (x, y) => fuertes.map((s, i) => `<circle data-sis="${i}" data-titulo="Magnitud ${nf(s.mag, 1)}" data-detalle="${esc(s.ref)}. ${fechaDia(s.fecha)}" cx="${x(s.lon)}" cy="${y(s.lat)}" r="${(2 + (s.mag - 4) * 2.4).toFixed(1)}" fill="${TONO[semaforoIGP(s.mag)]}" fill-opacity=".85" stroke="#191919" stroke-width=".8"/>`).join(""),
    alMarcar: m => verSismo(fuertes[m.dataset.sis]) }));
  pintarTablaSismos(); atenuarSismos();
}

function pintarTablaSismos() {
  const caja = $("t-sismos"), todos = (D.bloques.sismos || []).filter(s => pasa(s)), l = todos.slice(0, caben(caja, 45, 10));
  caja.innerHTML = l.map((s, i) => `<li><button type="button" data-i="${i}" title="${esc(s.ref)}"><b class="${semaforoIGP(s.mag)}">${nf(s.mag, 1)}</b><span>${esc(s.ref)}</span><small>${fechaHora(s.fecha)}, a ${esc(s.prof)} km de profundidad</small></button></li>`).join("") || '<li class="sub">Ningún sismo con este filtro.</li>';
  caja.onclick = e => { const b = e.target.closest("[data-i]"); if (b) verSismo(l[b.dataset.i]); };
}

/* ------------------------------------------------------------ economía y sociedad: elegir una serie y verla en grande */
const REGION = "América Latina y el Caribe";
const TINTA_PAIS = { [REGION]: "#5c5c5c", Bolivia: "#a0622d", Brasil: "#0b7a75", Chile: "#1f5a96", Colombia: "#b58900", Ecuador: "#8a4fbf", "México": "#3f7f3f" };
const E = { economia: { k: "", corte: 0, otros: new Set([REGION]) }, sociedad: { k: "", corte: 0, otros: new Set([REGION]) } };

function indicadores(id) {
  const { bis, inei, fmi, dolar, economia, social } = D.bloques, de = (k, s, mas) => ({ k, s, cifra: nf(s.puntos.at(-1)[1], s.dec) + porciento(s.unidad), cuando: s.puntos.at(-1)[0], ...mas });
  const mundial = b => Object.entries(b || {}).map(([k, s]) => de("m-" + k, s));
  if (id === "sociedad") return [["", mundial(social)]];
  const corto = [];
  if (bis) corto.push(de("cambio", { ...bis.cambio, nombre: "Dólar" }, dolar && { cifra: `S/ ${nf(dolar.venta, 3)}`, cuando: dia(dolar.fecha), moneda: "S/ ", sub: `Venta: ${aFuente("SUNAT", D.estado.dolar.url)}, ${dia(dolar.fecha)}. Gráfico: ${aFuente("BIS", bis.cambio.url)}, al ${esc(bis.cambio.puntos.at(-1)[0])}.` }));
  if (inei) corto.push(de("inflacion", inei.inflacion, { meta: [1, 3] }), de("pbi", inei.pbi, { tipo: "columnas" }));
  if (bis) corto.push(de("tasa", bis.tasa));
  if (fmi) {
    const p = fmi.proyeccion, actual = p.puntos.find(x => x[0] === p.desde);
    corto.push(de("cobre", fmi.cobre, { cifra: `US$ ${nf(fmi.cobre.puntos.at(-1)[1])}` }), de("proyeccion", p, { cifra: `${nf(actual[1], 1)} %`, cuando: `${p.desde}, proyección`, hallazgo: `${nf(actual[1], 1)} % en ${p.desde} y ${nf(p.puntos.at(-1)[1], 1)} % hacia ${p.puntos.at(-1)[0]}`, sub: `% anual. Los años punteados son proyección del ${aFuente("FMI", p.url)}.` }));
  }
  return [["Corto plazo", corto], ["Largo plazo", mundial(economia)]].filter(([, l]) => l.length);
}

/* Lo que pasó entre el primer y el último dato que se ven. */
function hallazgo(s, puntos, moneda = "") {
  const [a, va] = puntos[0], dif = puntos.at(-1)[1] - va;
  return Math.abs(dif) < .5 * 10 ** -s.dec ? `igual que en ${a}` : `${dif > 0 ? "sube" : "baja"} ${moneda}${nf(Math.abs(dif), s.dec)} ${moneda ? "" : s.unidad.startsWith("%") ? "puntos " : s.unidad + " "}desde ${a}`;
}
const plazos = s => { const u = s.puntos.at(-1)[0]; return s.desde ? [] : /^\d{4}$/.test(u) ? [["Desde " + s.puntos[0][0], 0], ["Últimos 10 años", 11]] : /trim/.test(u) ? [["4 años", 0], ["2 años", 8]]
  : /^\d+ /.test(u) ? [["1 año", 0], ["3 meses", 62], ["1 mes", 22]] : [["3 años", 0], ["1 año", 13]]; };

function pintarIndicadores(id) {
  const e = E[id], grupos = indicadores(id), todas = grupos.flatMap(([, l]) => l), x = todas.find(t => t.k === e.k) || todas[0];
  if (!x) { $("lista-" + id).innerHTML = '<p class="sub">Las entidades todavía no responden.</p>'; return; }
  e.k = x.k;
  $("lista-" + id).innerHTML = grupos.map(([g, l]) => (g ? `<h4>${g}</h4>` : "") + l.map(t => `<button type="button" data-indicador="${t.k}" aria-pressed="${t === x}"><span>${esc(t.s.nombre)}<small>${esc(t.cuando)}</small></span>${chispa(t.s.puntos.map(p => p[1]))}<b>${esc(t.cifra)}</b></button>`).join("")).join("");
  const s = x.s, cortes = plazos(s), puntos = e.corte ? s.puntos.slice(-e.corte) : s.puntos, otros = Object.keys(s.otros || {}), fig = $("fig-" + id);
  $("mandos-" + id).innerHTML = (cortes.length ? `<div class="segmento">${cortes.map(([n, c]) => `<button type="button" data-corte="${c}" aria-pressed="${c === e.corte}">${esc(n)}</button>`).join("")}</div>` : "")
    + (otros.length ? `<div class="paises"><span class="sub">Comparar con:</span>${otros.map(p => `<button type="button" data-pais="${esc(p)}" aria-pressed="${e.otros.has(p)}"><i style="background:${TINTA_PAIS[p]}"></i>${esc(p)}</button>`).join("")}</div>` : "");
  const op = { titulo: `${s.nombre}: ${x.hallazgo || hallazgo(s, puntos, x.moneda)}`, cifra: x.cifra, unidad: s.unidad, dec: s.dec, puntos, ref: s.ref, banda: x.meta, desde: s.desde, cero: !!s.desde, tipo: x.tipo || "linea",
    sub: x.sub || `${esc(s.unidad[0].toUpperCase() + s.unidad.slice(1))}, ${esc(x.cuando)}. ${aFuente(s.fuente, s.url)}.` };
  const juntos = otros.filter(p => e.otros.has(p));
  if (!juntos.length) return grafico(fig, op);
  const anios = [...new Set([...puntos.map(p => p[0]), ...juntos.flatMap(p => s.otros[p].map(q => q[0]))])].filter(a => a >= puntos[0][0]).sort();
  const series = [["Perú", s.puntos], ...juntos.map(p => [p, s.otros[p]])].map(([nombre, l]) => { const m = new Map(l); return { nombre: nombre === REGION ? "América Latina" : nombre, valores: anios.map(a => m.get(a) ?? null), rotulo: "fin", ...(nombre === "Perú" ? { color: "#e30613", ancho: 3.2 } : { color: TINTA_PAIS[nombre] }) }; });
  encabezar(fig, op, () => `<table><tr><th>Año</th>${series.map(q => `<th class="num">${esc(q.nombre)}</th>`).join("")}</tr>${anios.map((a, i) => `<tr><td>${a}</td>${series.map(q => `<td class="num">${q.valores[i] == null ? "–" : nf(q.valores[i], s.dec)}</td>`).join("")}</tr>`).reverse().join("")}</table>`);
  lineas(fig.querySelector(".grafico"), { etiquetas: anios, series: [...series.slice(1), series[0]], dec: s.dec, unidad: porciento(s.unidad), aria: op.titulo });
}
const pintarEconomia = () => pintarIndicadores("economia"), pintarSociedad = () => pintarIndicadores("sociedad");

/* ------------------------------------------------------------ lo que el Observatorio publica sobre cada tema */
function pintarAfines() {
  const l = D.bloques.observatorio?.afines || {};
  document.querySelectorAll("[data-afines]").forEach(p => {
    p.innerHTML = (l[p.dataset.afines] || []).map(([tipo, cod, titulo]) => `<button type="button" class="enlace" data-ficha="${esc(cod)}" title="${esc(SECCION["f" + tipo]?.uno || "Evento futuro")}">${esc(titulo)}</button>`).join("");
    if (p.innerHTML) p.insertAdjacentHTML("afterbegin", "<b>En el Observatorio de CEPLAN:</b>");
  });
}

function iniciarVigilancia() {
  document.addEventListener("click", e => {
    const d = e.target.closest?.("button")?.dataset, id = e.target.closest?.("section")?.id;
    if (!d) return;
    if (d.peru) { capaPeru = d.peru; pintarPeru(); }
    if (d.capaDep) { capaDep = d.capaDep; barrasDep(D.bloques.zonas); }
    if (d.mar) { mar = d.mar; pintarMar(); }
    if (!E[id]) return;
    if (d.indicador) { E[id].k = d.indicador; E[id].corte = 0; }
    else if (d.corte) E[id].corte = +d.corte;
    else if (d.pais) E[id].otros.has(d.pais) ? E[id].otros.delete(d.pais) : E[id].otros.add(d.pais);
    else return;
    pintarIndicadores(id);
    if (d.indicador && deslizable()) $("fig-" + id).scrollIntoView({ block: "nearest", behavior: "smooth" });
  });
}
