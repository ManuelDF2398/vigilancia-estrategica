/* Vigilancia Estratégica – CEPLAN. Lee datos/datos.json (lo genera recolectar.py) y consulta en directo
   las capas de mapa de SENAMHI y NASA, y la lluvia reciente del lugar elegido. */
"use strict";

const $ = id => document.getElementById(id);
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"];
const LIMA = "America/Lima";
const fechaHora = iso => new Date(iso).toLocaleString("es-PE",
  { timeZone: LIMA, day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const fechaDia = iso => new Date(iso).toLocaleDateString("es-PE", { timeZone: LIMA, day: "2-digit", month: "short" });
const hora = iso => new Date(iso).toLocaleTimeString("es-PE", { timeZone: LIMA, hour: "2-digit", minute: "2-digit" });
const dia = f => `${+f.slice(8, 10)} ${MESES[f.slice(5, 7) - 1]}`;  // para fechas sin hora: "2026-12-29"
const enlaceSeguro = u => /^https?:\/\//.test(u || "") ? esc(u) : "#";
const sinTildes = s => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
const pedir = async (url, op) => {
  const r = await fetch(url, op);
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r.json();
};

let D = null, mapa = null;

/* ------------------------------------------------------------ niveles oficiales */
const FORMAS = {
  rojo: '<path d="M8 1 15 14H1z" fill="var(--rojo-n)"/><path d="M8 6v4M8 11.6v.6" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>',
  naranja: '<path d="M8 .8 15.2 8 8 15.2.8 8z" fill="var(--naranja-n)"/><path d="M8 4.8v4M8 10.6v.6" stroke="#191919" stroke-width="1.6" stroke-linecap="round"/>',
  amarillo: '<rect x="1.5" y="1.5" width="13" height="13" rx="3" fill="var(--amarillo-n)" stroke="#191919" stroke-width=".8"/><path d="M8 4.5v4M8 10.8v.6" stroke="#191919" stroke-width="1.6" stroke-linecap="round"/>',
  verde: '<circle cx="8" cy="8" r="7" fill="var(--verde-n)"/><path d="m5 8.2 2.1 2.1L11 6.2" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
  ninguno: '<circle cx="8" cy="8" r="7" fill="var(--tinta)"/><path d="M8 7.4v4M8 4.6v.6" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/>'
};
const COLOR = { 2: "amarillo", 3: "naranja", 4: "rojo" };
const icono = n => `<svg viewBox="0 0 16 16" aria-hidden="true">${FORMAS[n] || FORMAS.ninguno}</svg>`;
const etiqueta = (nivel, texto) => `<span class="nivel">${icono(nivel)}${esc(texto)}</span>`;
const ficha = (n, titulo) => `<span class="nv n${n || 0}" title="${esc(titulo)}">${n || "–"}</span>`;

/* ------------------------------------------------------------ resumen */
function pintarResumen() {
  const con = c => D.senales.filter(s => s.nivel === c).length;
  const cuenta = ["rojo", "naranja", "amarillo"].filter(con).map((c, i) => `${con(c)} en ${i ? "" : "nivel "}${c}`);
  $("resumen-lectura").innerHTML = `Señales que vigilar hoy, ${dia(D.generado)}: ` + (cuenta.length
    ? `<b>${new Intl.ListFormat("es").format(cuenta)}</b>, según la entidad que las publica.` : "ninguna en nivel de alerta.");
  $("lista-senales").innerHTML = D.senales.map(s => `<article class="tarjeta senal">
      <div class="cab">${etiqueta(s.nivel, s.estado)}
        <button class="enlace" type="button" data-ir="${esc(s.ir)}" aria-label="Ver más: ${esc(s.titulo)}">Ver más</button></div>
      <div class="dato-senal"><div class="cifra">${esc(s.cifra)}</div><h3>${esc(s.titulo)}</h3></div>
      <p>${esc(s.detalle)} <a href="${enlaceSeguro(s.url)}" target="_blank" rel="noopener">${esc(s.fuente)}</a>${VINCULOS[s.ir] ? ` <button class="enlace oe" type="button" data-pedn="${esc(s.ir)}" title="PEDN al 2050: ${esc(PEDN.oe[VINCULOS[s.ir][0][0]][0])}">OE ${VINCULOS[s.ir][0][0]}</button>` : ""}</p>
    </article>`).join("");
  if (D.bloques.nino) grafico($("r-nino"), serieNino("nino12"));
  if (D.bloques.inei) grafico($("r-inflacion"), serieSimple(D.bloques.inei.inflacion));
  $("r-noticias").innerHTML = D.noticias.filter(n => n.url.includes("www.gob.pe")).slice(0, 8).map(n =>
    `<li><a href="${enlaceSeguro(n.url)}" target="_blank" rel="noopener">${esc(n.titulo)}</a><span class="sub">${esc(n.fuente)}, ${fechaHora(n.fecha)}</span></li>`).join("");
  soloCompletos($("r-noticias"));
}

const deslizable = () => getComputedStyle(document.querySelector("main")).overflowY === "auto";

/* Oculta los elementos de una lista que no caben completos. Devuelve cuántos ocultó. */
function soloCompletos(caja) {
  const fondo = caja.getBoundingClientRect().bottom;
  if (!caja.clientHeight) return 0;
  for (const li of caja.children) li.style.visibility = "";
  if (deslizable()) return 0;
  const sobran = [...caja.children].filter(li => li.getBoundingClientRect().bottom > fondo + 1);
  for (const li of sobran) li.style.visibility = "hidden";
  return sobran.length;
}

/* ------------------------------------------------------------ avisos */
const periodo = (a, b) => a.slice(0, 7) === b.slice(0, 7) ? `del ${+a.slice(8)} al ${dia(b)}` : `del ${dia(a)} al ${dia(b)}`;

function pintarAvisos() {
  const a = D.bloques.avisos, z = D.bloques.zonas, r = D.bloques.rios;
  // si SENAMHI no confirmó el dato a tiempo, se dice; no se deja lo anterior como si siguiera vigente
  const falta = k => `SENAMHI no entrega este dato por ahora. Último: ${esc(D.estado[k]?.dato || "ninguno")}.`;
  if (!a) { $("avisos-lectura").textContent = ""; $("avisos-lista").innerHTML = `<li class="sub">${falta("avisos")}</li>`; }
  if (!z) { $("avisos-dep-nota").textContent = falta("zonas"); $("avisos-dep").innerHTML = ""; }
  if (!r) $("avisos-rios").innerHTML = `<li class="sub">${falta("rios")}</li>`;
  if (a) {
    const anios = Object.keys(a.anios), este = anios[anios.length - 1], previo = anios[anios.length - 2];
    const total = x => Object.values(a.anios[x]).reduce((s, v) => s + v, 0);
    $("avisos-lectura").innerHTML = `En ${este === D.generado.slice(0, 4) ? "lo que va de " : ""}${este}, SENAMHI emitió <b>${nf(total(este))} ${total(este) === 1 ? "aviso meteorológico" : "avisos meteorológicos"}</b>, ${nf(a.anios[este].rojo || 0)} de nivel rojo.
      En todo ${previo} fueron ${nf(total(previo))}, con ${nf(a.anios[previo].rojo || 0)} rojos. <button class="enlace" type="button" id="btn-anios">Ver por año</button>`;
    $("btn-anios").onclick = () => abrirVentana("Avisos meteorológicos de SENAMHI por año", `<table>
      <tr><th>Año</th><th class="num">Amarillo</th><th class="num">Naranja</th><th class="num">Rojo</th><th class="num">Total</th></tr>
      ${[...anios].reverse().map(x => `<tr><td>${esc(x)}</td>${["amarillo", "naranja", "rojo"].map(n => `<td class="num">${nf(a.anios[x][n] || 0)}</td>`).join("")}<td class="num"><b>${nf(total(x))}</b></td></tr>`).join("")}</table>`);
    $("avisos-lista").innerHTML = a.lista.map(x => `<li class="aviso-item">${etiqueta(x.nivel, x.nivel[0].toUpperCase() + x.nivel.slice(1))}
      <div><a href="${enlaceSeguro(x.url)}" target="_blank" rel="noopener">${esc(x.titulo)}</a>
      <span class="sub">Aviso ${x.numero}. ${x.estado === "vigente" ? "Vigente" : "Rige"} ${periodo(x.inicio, x.fin)}</span></div></li>`).join("")
      || '<li class="sub">SENAMHI no tiene avisos meteorológicos en curso.</li>';
  }
  if (z) {
    /* Nivel más alto de un departamento y cuántos de sus distritos lo tienen. */
    const maximo = (niveles, i) => {
      const l = Object.entries(niveles).filter(([u]) => +u.slice(0, 2) === i + 1).map(([, n]) => n), nivel = Math.max(0, ...l);
      return { nivel, cuenta: l.filter(n => n === nivel).length };
    };
    const deps = DEPARTAMENTOS.map((dep, i) => ({ dep, ll: maximo(z.lluvia, i), q: maximo(z.quebradas, i) }))
      .sort((x, y) => y.ll.nivel - x.ll.nivel || y.q.nivel - x.q.nivel || y.ll.cuenta - x.ll.cuenta || x.dep.localeCompare(y.dep));
    const celda = (que, { nivel, cuenta }) => `<td>${ficha(nivel, nivel ? `${que}: nivel ${nivel} en ${cuenta} ${cuenta === 1 ? "distrito" : "distritos"}` : `${que}: sin aviso`)}</td>`;
    $("avisos-dep-nota").innerHTML = `${aFuente("SENAMHI", D.estado.zonas.url)}, ${dia(z.fecha)}. Nivel más alto: ${[2, 3, 4].map(n => `${ficha(n, "")} ${COLOR[n]}`).join(" ")}`;
    const medio = Math.ceil(deps.length / 2);
    $("avisos-dep").innerHTML = [deps.slice(0, medio), deps.slice(medio)].map(l => `<table><tr><th>Departamento</th><th>Lluvia</th><th title="Activación de quebradas (huaicos)">Quebrada</th></tr>
      ${l.map(x => `<tr data-dep="${esc(x.dep)}"><td><button class="enlace" type="button">${esc(x.dep)}</button></td>
        ${celda("Lluvia", x.ll)}${celda("Quebradas", x.q)}</tr>`).join("")}</table>`).join("");
    $("avisos-dep").onclick = e => { const f = e.target.closest("tr[data-dep]"); if (f) fichaDepartamento(f.dataset.dep); };
  }
  if (r) {
    $("avisos-rios").innerHTML = r.map(x => `<li class="aviso-item rio">${etiqueta(x.nivel, x.nivel[0].toUpperCase() + x.nivel.slice(1))}
      <div><button class="enlace" type="button" data-i="${esc(x.estacion)}">${x.rio ? "Río " + esc(x.rio) : esc(x.estacion)}</button>
      <span class="sub">${esc(x.estacion)}, ${esc(x.dep)}. ${fechaHora(x.fecha)}</span></div></li>`).join("")
      || '<li class="sub">SENAMHI no tiene ríos en aviso.</li>';
    $("avisos-rios").onclick = e => {
      const x = r.find(y => y.estacion === e.target.dataset?.i);
      if (!x) return;
      abrirPestana("mapa"); $("chk-rios").checked = true; capas.rios.addTo(mapa);
      mapa.setView([x.lat, x.lon], 9);
      L.popup().setLatLng([x.lat, x.lon]).setContent(globoRio(x)).openOn(mapa);
    };
  }
  ajustarAvisos();
}

/* Si la lista no cabe entera, aparece el botón que la abre completa. */
function ajustarAvisos() {
  document.querySelectorAll("[data-completa]").forEach(b => {
    const lista = $(b.dataset.completa);
    b.hidden = !soloCompletos(lista);
    b.textContent = `Ver los ${lista.children.length}`;
    b.onclick = () => {
      abrirVentana(b.previousElementSibling.textContent, `<ul>${lista.innerHTML.replaceAll("visibility: hidden;", "")}</ul>`);
      $("ventana-cuerpo").onclick = e => { if (e.target.dataset.i) { $("ventana").close(); [...lista.querySelectorAll("[data-i]")].find(x => x.dataset.i === e.target.dataset.i)?.click(); } };
    };
  });
}

async function fichaDepartamento(dep) {
  const z = D.bloques.zonas, suyos = (await cargarDistritos()).filter(d => d.dep === dep);
  const porNivel = niveles => [4, 3, 2].map(n => [n, suyos.filter(d => niveles[d.ubigeo] === n).map(d => d.nombre).sort((a, b) => a.localeCompare(b))])
    .filter(([, l]) => l.length).map(([n, l]) => `<p>${ficha(n, "")} <b>Nivel ${n}, ${COLOR[n]} (${l.length} de ${suyos.length}).</b> ${esc(l.join(", "))}.</p>`)
    .join("") || "<p>Ningún distrito en aviso.</p>";
  abrirVentana(dep, `<h4>Distritos con aviso de lluvias, próximas 24 horas</h4>${porNivel(z.lluvia)}
    <h4>Distritos con posible activación de quebradas</h4>${porNivel(z.quebradas)}
    <p class="sub">SENAMHI, ${dia(z.fecha)}. Cada distrito aparece una vez, con su nivel más alto.</p>`);
}

/* ------------------------------------------------------------ mapa */
const WMS = "https://idesep.senamhi.gob.pe/geoserver/";
const GIBS = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/";
const LEY = "https://gibs.earthdata.nasa.gov/legends/";
const ayer = () => new Date(Date.now() - 30 * 3600e3).toISOString().slice(0, 10);
const CAPAS = {
  lluvia24: { g: "SENAMHI, avisos", n: "Lluvias, próximas 24 horas", propia: true, diaria: true, ws: "g_prono_pp_24h", l: "view_aviso24h", t: "Nivel de peligro por lluvia para las próximas 24 horas. SENAMHI." },
  quebradas: { g: "SENAMHI, avisos", n: "Activación de quebradas", diaria: true, ws: "g_acti_quebrada", l: "view_av_activ_qdra", t: "Zonas con posible huaico en las próximas 24 horas." },
  inundacion: { g: "SENAMHI, avisos", n: "Aviso de inundación", diaria: true, ws: "dhi-seh-sonics", l: "SONICS", t: "Subcuencas con aviso de inundación (SONICS)." },
  fwi: { g: "SENAMHI, avisos", n: "Peligro meteorológico de incendios", diaria: true, ws: "g_09_03", l: "09_03_999_03_001_513_0000_00_00", t: "Índice meteorológico de incendios (FWI)." },
  tx30: { g: "SENAMHI, escenarios climáticos", n: "Temperatura máxima al 2030", ws: "g_06_03", l: "06_03_003_03_001_513_0000_00_00", t: "Cambio de la temperatura máxima anual proyectado a 2030." },
  tx50: { g: "SENAMHI, escenarios climáticos", n: "Temperatura máxima al 2050", ws: "g_06_06", l: "06_06_003_03_001_513_0000_00_00", t: "Cambio de la temperatura máxima anual proyectado a 2050 (2036-2065)." },
  pp30: { g: "SENAMHI, escenarios climáticos", n: "Precipitación al 2030", ws: "g_06_03", l: "06_03_001_03_001_513_0000_00_00", t: "Cambio porcentual de la precipitación proyectado a 2030." },
  pp50: { g: "SENAMHI, escenarios climáticos", n: "Precipitación al 2050", ws: "g_06_06", l: "06_06_001_03_001_513_0000_00_00", t: "Cambio porcentual de la precipitación anual proyectado a 2050 (2036-2065)." },
  imerg: { g: "NASA, satélite", n: "Lluvia vista por satélite", gibs: "IMERG_Precipitation_Rate_30min/default/default/GoogleMapsCompatible_Level6", ext: "png", z: 6, ley: "GPM_Precipitation_Rate_H.png", t: "Intensidad de lluvia estimada por satélite (IMERG)." },
  sst: { g: "NASA, satélite", n: "Anomalía de temperatura del mar", gibs: "GHRSST_L4_MUR_Sea_Surface_Temperature_Anomalies/default/default/GoogleMapsCompatible_Level7", ext: "png", z: 7, ley: "GHRSST_Sea_Surface_Temperature_Anomalies_H.png", t: "Diferencia de la temperatura del mar respecto de lo normal. Clave para seguir El Niño." },
  foto: { g: "NASA, satélite", n: "Imagen satelital de ayer", gibs: () => `VIIRS_NOAA20_CorrectedReflectance_TrueColor/default/${ayer()}/GoogleMapsCompatible_Level9`, ext: "jpeg", z: 9, op: 1, t: "Imagen en color real del satélite NOAA-20." }
};

/* Una capa diaria de SENAMHI solo se ofrece si es de hoy o de ayer; la fecha la anota el recolector. */
const fechaCapa = k => D.bloques.zonas?.capas?.[k];
const vencida = k => !!CAPAS[k]?.diaria && !(fechaCapa(k) >= new Date(Date.now() - 29 * 3600e3).toISOString().slice(0, 10));

/* Mapa de SENAMHI. Se ve al instante la vista nacional que guardó el recolector y, al acercar, se pide el detalle:
   una sola imagen por vista, porque muchos mosaicos a la vez saturan a su servidor, e insistiendo hasta seis veces,
   porque a veces no acepta la primera conexión y sí la siguiente. */
const RECUADRO = [[-18.6, -81.7], [.2, -68.4]];  // el mismo de recolectar.py
const ACERCADO = 7.25;  // desde aquí la vista nacional se vería borrosa
const CapaImagen = L.Layer.extend({
  initialize(url, op) { this._url = url; L.setOptions(this, op); },
  onAdd(m) {
    if (this.options.guardada) {
      this._base = L.imageOverlay(this.options.guardada, RECUADRO, { pane: "raster", opacity: this.options.opacity });
      this._base.on("load", () => this.fire("tileload"));
      this._base.on("error", () => { this._base?.remove(); this._base = null; if (this._map) this._pedir(); });
      this._base.addTo(m);
    }
    m.on("moveend resize", this._programar, this); this._pedir();
  },
  onRemove(m) { m.off("moveend resize", this._programar, this); clearTimeout(this._t); this._nueva?.remove(); this._nueva = null; this._img?.remove(); this._base?.remove(); this._base = null; },
  _programar() { clearTimeout(this._t); this._t = setTimeout(() => this._pedir(), 300); },
  _pedir(intento = 1) {
    const m = this._map, b = m.getBounds(), t = m.getSize();
    if (!t.x || !t.y) return;
    if (this._base && m.getZoom() <= ACERCADO) {
      clearTimeout(this._t); this._nueva?.remove(); this._img?.remove(); this._nueva = this._img = null;
      this._base.setOpacity(this.options.opacity);
      return;
    }
    const a = L.CRS.EPSG3857.project(b.getSouthWest()), c = L.CRS.EPSG3857.project(b.getNorthEast());
    clearTimeout(this._t); this._nueva?.remove();
    const img = this._nueva = L.imageOverlay(`${this._url}&bbox=${[a.x, a.y, c.x, c.y].map(Math.round)}&width=${t.x}&height=${t.y}&intento=${intento}`,
      b, { pane: "raster", opacity: this.options.opacity });
    const otra = () => {
      if (intento < 6) return this._pedir(intento + 1);
      img.remove(); this._nueva = null; this.fire("tileerror");
    };
    this._t = setTimeout(otra, 3000 + 2000 * intento);
    img.on("load", () => {
      if (this._nueva !== img) return;
      clearTimeout(this._t); this._img?.remove(); this._img = img; this._nueva = null; this._base?.setOpacity(0); this.fire("tileload");
    });
    img.on("error", () => { if (this._nueva === img) { clearTimeout(this._t); this._t = setTimeout(otra, 1500); } });
    img.addTo(m);
  }
});

const TONO = { rojo: "#d7191c", naranja: "#f5861f", amarillo: "#ffd400", verde: "#1a9641" };
const semaforoIGP = m => m >= 6 ? "rojo" : m >= 4.5 ? "amarillo" : "verde";  // colores que usa el IGP
const gota = c => `<svg viewBox="0 0 16 20" width="16" height="20" aria-hidden="true"><path d="M8 1.2C11 6 14 9 14 13a6 6 0 0 1-12 0C2 9 5 6 8 1.2z" fill="${c}" stroke="#191919" stroke-width="1.4"/></svg>`;
const MARCAS = {
  sismos: ['<i class="punto sismo"></i>', "Sismos", true],
  rios: [gota("#fff"), "Ríos en aviso", true],
  focos: ['<i class="punto foco"></i>', "Focos de calor", true],
  aeropuertos: ['<i class="grados">°C</i>', "Aeropuertos", false]
};
const capas = {};
let capaRaster = null, marcador = null, contorno = null, globoAbierto = null;

const globoRio = x => `<b>${x.rio ? "Río " + esc(x.rio) : esc(x.estacion)}: nivel ${esc(x.nivel)}</b><br>Estación ${esc(x.estacion)}, ${esc(x.lugar)}<br>${esc(x.peligro)}<br>${fechaHora(x.fecha)}, SENAMHI`;

function iniciarMapa() {
  mapa = L.map("lienzo", { minZoom: 4, maxZoom: 13, zoomSnap: .25 }).fitBounds([[-18.4, -81.4], [0.1, -68.6]]);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    { attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>', maxZoom: 13 }).addTo(mapa);
  mapa.createPane("raster").style.zIndex = 300;
  mapa.on("click", e => elegirLugar(e.latlng.lat, e.latlng.lng));
  mapa.on("popupopen", e => { globoAbierto = e.popup; }).on("popupclose", () => { globoAbierto = null; });
  $("marcas").innerHTML = Object.entries(MARCAS).map(([k, [dibujo, n, si]]) =>
    `<label><input type="checkbox" id="chk-${k}" ${si ? "checked" : ""}>${dibujo}${n}</label>`).join("");
  for (const [k, [, , si]] of Object.entries(MARCAS)) {
    capas[k] = L.layerGroup();
    if (si) capas[k].addTo(mapa);
    $("chk-" + k).onchange = e => e.target.checked ? capas[k].addTo(mapa) : capas[k].remove();
  }
  listarCapas("lluvia24");
  $("sel-capa").onchange = ponerCapa;
  $("sel-periodo").onchange = pintarMarcas;
  ponerCapa(); pintarMarcas();
}

let _opciones = "";
function listarCapas(elegida) {
  const grupos = {};
  for (const [k, c] of Object.entries(CAPAS)) {
    const no = vencida(k), f = fechaCapa(k);
    (grupos[c.g] ??= []).push(`<option value="${k}"${no ? " disabled" : ""}>${c.n}${no ? f ? `: sin renovar desde el ${dia(f)}` : ": no disponible" : ""}</option>`);
  }
  const opciones = '<option value="">Ninguna</option>' +
    Object.entries(grupos).map(([g, o]) => `<optgroup label="${g}">${o.join("")}</optgroup>`).join("");
  if (opciones !== _opciones) $("sel-capa").innerHTML = _opciones = opciones;
  $("sel-capa").value = !elegida || !vencida(elegida) ? elegida : vencida("lluvia24") ? "" : "lluvia24";
}

/* De qué depende lo que se ve en la capa elegida. Las de la NASA no avisan cuándo cambian: se piden de nuevo cada media hora. */
let _capa = "";
const huellaCapa = () => {
  const k = $("sel-capa").value;
  return JSON.stringify([k, fechaCapa(k), D.mapas?.[k], k === "lluvia24" && D.bloques.zonas?.mapa, !!CAPAS[k]?.gibs && Math.floor(Date.now() / 18e5)]);
};

function ponerCapa() {
  capaRaster?.remove();
  capaRaster = null;
  _capa = huellaCapa();
  const k = $("sel-capa").value, c = CAPAS[k], z = D.bloques.zonas;
  $("capa-leyenda").innerHTML = "";
  $("capa-nota").textContent = c ? c.t : "";
  if (!c) return;
  if (c.propia && z) {
    capaRaster = L.layerGroup(z.mapa.filter(([n]) => n > 1).map(([n, formas]) => L.polygon(formas,
      { pane: "raster", interactive: false, color: TONO[COLOR[n]], weight: 1, fillOpacity: .5 }))).addTo(mapa);
    $("capa-nota").textContent = `${c.t} ${dia(z.fecha)}.`;
    $("capa-leyenda").innerHTML = `<div class="niveles">${[2, 3, 4].map(n => `<span>${ficha(n, "")} ${COLOR[n]}</span>`).join("")}</div>`;
    return;
  }
  let leyenda = null;
  const version = D.mapas?.[k], guardada = version && `datos/capas/${k}.png?${version}`;
  if (c.gibs) {
    const ruta = typeof c.gibs === "function" ? c.gibs() : c.gibs;
    capaRaster = L.tileLayer(`${GIBS}${ruta}/{z}/{y}/{x}.${c.ext}`,
      { pane: "raster", opacity: c.op || .7, maxNativeZoom: c.z, maxZoom: 13, attribution: "NASA EOSDIS GIBS" });
    if (c.ley) leyenda = LEY + c.ley;
  } else {
    capaRaster = new CapaImagen(`${WMS}${c.ws}/wms?service=WMS&version=1.1.1&request=GetMap&styles=&srs=EPSG:3857&format=image/png&transparent=true&layers=${encodeURIComponent(c.l)}`,
      { opacity: .65, attribution: "SENAMHI (IDESEP)", guardada });
    leyenda = guardada ? `datos/capas/${k}_leyenda.png?${version}` : `${WMS}${c.ws}/wms?service=WMS&version=1.1.1&request=GetLegendGraphic&format=image/png&layer=${encodeURIComponent(c.l)}`;
  }
  const esta = capaRaster, quien = c.gibs ? "NASA" : "SENAMHI";
  let bien = 0, cuando = c.diaria ? `${dia(fechaCapa(k))}.` : c.gibs && !c.ley ? `${dia(ayer())}.` : "", problema = "";
  const anotar = texto => {
    problema = texto;
    if (esta === capaRaster) $("capa-nota").textContent = [c.t, cuando, problema].filter(Boolean).join(" ");
  };
  anotar("");
  const espera = setTimeout(() => { if (!bien) anotar(`El servidor de ${quien} está tardando; se sigue intentando.`); }, 9000);
  esta.on("tileload", () => { if (!bien++ || problema) anotar(""); });
  esta.on("tileerror", () => {
    if (guardada && bien) anotar("SENAMHI no entrega más detalle en este momento.");
    else if (!bien || !c.gibs) anotar(`El servidor de ${quien} no responde en este momento; prueba más tarde u otra capa.`);
  });
  esta.on("remove", () => clearTimeout(espera));
  esta.addTo(mapa);
  if (c.gibs && c.ley) fetch(`${GIBS}${c.gibs}/0/0/0.${c.ext}`).then(r => {  // la NASA dice de cuándo es la imagen
    const f = r.headers.get("layer-time-actual");
    if (f) { cuando = f.endsWith("T00:00:00Z") ? `${dia(f.slice(0, 10))}.` : fechaHora(f); anotar(problema); }
  }).catch(() => { /* sin la fecha, queda la descripción */ });
  const ponerLeyenda = () => {
    const img = new Image();
    img.alt = "Leyenda: " + c.n;
    img.onload = () => { if (esta === capaRaster) $("capa-leyenda").replaceChildren(img); };
    img.src = leyenda;
  };
  if (leyenda) c.gibs ? ponerLeyenda() : esta.once("tileload", ponerLeyenda);  // una conexión por vez para SENAMHI
}

let magMin = 0;

function iniciarMagnitud() {
  const selectores = document.querySelectorAll(".sel-mag");
  selectores.forEach(s => {
    s.innerHTML = '<option value="0">Todas</option><option value="4.5">4.5</option><option value="6">6.0</option>';
    s.onchange = () => {
      magMin = +s.value;
      selectores.forEach(o => { o.value = s.value; });
      pintarMarcas(); pintarTablaSismos();
    };
  });
}

const globoSismo = s => `<b>Magnitud ${nf(s.mag, 1)}</b><br>${esc(s.ref)}<br>${fechaHora(s.fecha)}, a ${esc(s.prof)} km de profundidad${s.intensidad ? `<br>Intensidad ${esc(s.intensidad)}` : ""}<br>IGP`;

function pintarMarcas() {
  if (!mapa) return;
  Object.values(capas).forEach(c => c.clearLayers());
  const poner = (capa, x, html, tam, texto) => L.marker([x.lat, x.lon],
    { icon: L.divIcon({ className: "", html, iconSize: tam }) }).bindPopup(texto).addTo(capas[capa]);
  const corte = Date.now() - $("sel-periodo").value * 864e5;
  (D.bloques.sismos || []).filter(s => new Date(s.fecha) >= corte && s.mag >= magMin).sort((a, b) => b.mag - a.mag)
    .forEach(s => L.circleMarker([s.lat, s.lon], { radius: Math.max(4, (s.mag - 2) * 3.2), color: "#191919", weight: 1.3,
      fillColor: TONO[semaforoIGP(s.mag)], fillOpacity: .85, bubblingMouseEvents: false }).bindPopup(globoSismo(s)).addTo(capas.sismos));
  (D.bloques.incendios || []).forEach(f => poner("focos", f, '<div class="foco-ico"></div>', [11, 11],
    `<b>Foco de calor</b><br>${esc(f.lugar)}<br>${fechaHora(f.fecha)}, ${nf(f.potencia, 1)} MW<br>NASA FIRMS. No siempre es un incendio.`));
  (D.bloques.rios || []).forEach(x => poner("rios", x, gota(TONO[x.nivel] || "#fff"), [16, 20], globoRio(x)));
  (D.bloques.aeropuertos || []).forEach(x => poner("aeropuertos", x, `<span class="grados">${nf(x.temp)}°</span>`, [30, 18], globoAeropuerto(x)));
}

/* Con datos nuevos se redibujan las marcas, pero el globo que se está leyendo sigue abierto. */
function renovarMarcas() {
  const g = globoAbierto;
  pintarMarcas();
  if (g && !globoAbierto) L.popup({ autoPan: false }).setLatLng(g.getLatLng()).setContent(g.getContent()).openOn(mapa);
}

const globoAeropuerto = x => `<b>Aeropuerto de ${esc(x.nombre)}: ${nf(x.temp)} °C</b><br>${x.tiempo ? esc(x.tiempo[0].toUpperCase() + x.tiempo.slice(1)) + "<br>" : ""}${[x.humedad == null ? "" : `Humedad ${nf(x.humedad)} %`, x.viento == null ? "" : `Viento ${nf(x.viento)} km/h`].filter(Boolean).join(". ")}<br>Reporte de las ${hora(x.hora)}, a ${nf(x.altitud)} m s. n. m.`;

/* ------------------------------------------------------------ territorio */
const DEPARTAMENTOS = ["Amazonas", "Áncash", "Apurímac", "Arequipa", "Ayacucho", "Cajamarca", "Callao", "Cusco", "Huancavelica",
  "Huánuco", "Ica", "Junín", "La Libertad", "Lambayeque", "Lima", "Loreto", "Madre de Dios", "Moquegua", "Pasco", "Piura", "Puno",
  "San Martín", "Tacna", "Tumbes", "Ucayali"];  // en el orden del ubigeo

let _distritos = null;
const cargarDistritos = () => _distritos ??= pedir("datos/distritos.json").then(j => j.distritos.map(([ubigeo, nombre, provincia, lon, lat, crudos]) => {
  const caja = [Infinity, Infinity, -Infinity, -Infinity];
  const anillos = crudos.map(c => {
    const a = [];
    for (let i = 0, x = 0, y = 0; i < c.length; i += 2) {
      x += c[i]; y += c[i + 1];
      const la = y / j.escala, lo = x / j.escala;
      a.push([la, lo]);
      caja[0] = Math.min(caja[0], la); caja[1] = Math.min(caja[1], lo); caja[2] = Math.max(caja[2], la); caja[3] = Math.max(caja[3], lo);
    }
    return a;
  });
  return { ubigeo, nombre, provincia, dep: j.departamentos[ubigeo.slice(0, 2)], lat, lon, caja, anillos };
})).catch(e => { _distritos = null; throw e; });

/* Regla par-impar sobre todos los anillos, así los huecos salen solos. Puntos como [lat, lon]. */
const dentro = (lat, lon, anillos) => {
  let si = false;
  for (const a of anillos) for (let i = 0, j = a.length - 1; i < a.length; j = i++)
    if ((a[i][0] > lat) !== (a[j][0] > lat) && lon < (a[j][1] - a[i][1]) * (lat - a[i][0]) / (a[j][0] - a[i][0]) + a[i][1]) si = !si;
  return si;
};
const distritoDe = (lat, lon, ds) => {
  // los bordes están simplificados: si el punto cae en una rendija, se prueba a unos 400 m
  for (const [p, q] of [[0, 0], [.004, 0], [-.004, 0], [0, .004], [0, -.004]]) {
    const d = ds.find(x => lat + p >= x.caja[0] && lon + q >= x.caja[1] && lat + p <= x.caja[2] && lon + q <= x.caja[3] && dentro(lat + p, lon + q, x.anillos));
    if (d) return d;
  }
};
const km = (a, b, c, d) => {
  const r = Math.PI / 180, p = (c - a) * r, q = (d - b) * r;
  return 12742 * Math.asin(Math.sqrt(Math.sin(p / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(q / 2) ** 2));
};

/* ------------------------------------------------------------ mi zona */
let turno = 0, lugar = null;

/* Lluvia diaria de los últimos 30 días y lo normal para esas fechas. Se pide una vez por lugar y día. */
const _lluvia = {};
function lluviaReciente(lat, lon) {
  const atras = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10).replaceAll("-", "");
  const clave = [lat, lon, atras(0)].join();
  const punto = `parameters=PRECTOTCORR&community=AG&longitude=${lon}&latitude=${lat}&format=JSON`;
  return _lluvia[clave] ??= Promise.all([
    pedir(`https://power.larc.nasa.gov/api/temporal/daily/point?${punto}&start=${atras(45)}&end=${atras(0)}`),
    pedir(`https://power.larc.nasa.gov/api/temporal/climatology/point?${punto}`)
  ]).then(([diario, normal]) => {
    const clim = normal.properties.parameter.PRECTOTCORR;
    const cla = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
    const dias = Object.entries(diario.properties.parameter.PRECTOTCORR).filter(([, v]) => v >= 0).slice(-30);
    if (dias.length < 20) throw new Error("pocos datos");
    return { dias, normal: dias.reduce((s, [f]) => s + clim[cla[f.slice(4, 6) - 1]], 0) };
  }).catch(e => { delete _lluvia[clave]; throw e; });
}

function panelInicial() {
  $("panel-lugar").innerHTML = `<h3>Elige tu zona</h3>
    <p>Usa tu ubicación, busca tu distrito o haz clic en el mapa. Verás los avisos oficiales que te alcanzan, el clima en el aeropuerto más cercano, la lluvia de los últimos 30 días y los sismos alrededor.</p>
    <p class="sub">Solo se envían a la NASA las coordenadas redondeadas a 1 km, para consultar la lluvia. El lugar queda guardado únicamente en este navegador.</p>`;
}

async function elegirLugar(lat, lon, acercar) {
  lat = +(+lat).toFixed(2); lon = +(+lon).toFixed(2); lugar = [lat, lon];
  const mio = ++turno, ds = await cargarDistritos().catch(() => []);
  if (mio !== turno) return;
  const d = distritoDe(lat, lon, ds), z = D.bloques.zonas;
  marcador?.remove(); contorno?.remove();
  if (d) contorno = L.polygon(d.anillos, { color: "#e30613", weight: 2.5, fill: false, interactive: false }).addTo(mapa);
  marcador = L.circleMarker([lat, lon], { radius: 9, color: "#e30613", weight: 4, fillColor: "#fff", fillOpacity: 1, bubblingMouseEvents: false })
    .bindTooltip(esc(d ? d.nombre : "Punto elegido"), { direction: "top", offset: [0, -8] }).addTo(mapa);
  if (acercar) mapa.fitBounds(d ? contorno.getBounds().pad(1.2) : [[lat - .5, lon - .5], [lat + .5, lon + .5]], { maxZoom: 11 });
  try { localStorage.setItem("lugar", JSON.stringify({ lat, lon })); } catch { /* sin almacenamiento */ }

  const cerca = lista => (lista || []).map(s => ({ ...s, d: km(lat, lon, s.lat, s.lon) })).sort((a, b) => a.d - b.d);
  const sis = cerca(D.bloques.sismos).filter(s => s.d <= 200);
  const sis30 = sis.filter(s => new Date(s.fecha) >= Date.now() - 30 * 864e5);
  const mayor = sis.reduce((a, b) => !a || b.mag > a.mag ? b : a, null);
  const focos = cerca(D.bloques.incendios).filter(f => f.d <= 100);
  const rio = cerca(D.bloques.rios).filter(r => r.d <= 100)[0], aero = cerca(D.bloques.aeropuertos)[0];
  const deZona = (titulo, n) => fila(n, titulo, n ? `nivel ${n}, ${COLOR[n]}` : "sin aviso");
  const fila = (n, titulo, texto) => `<li>${ficha(n, "")}<span><b>${titulo}</b> ${texto}</span></li>`;
  const cuantos = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

  $("panel-lugar").innerHTML = `
    <div class="zona-titulo"><h3>${esc(d ? d.nombre : "Fuera del Perú")}</h3><p class="sub">${d ? esc(d.provincia) + ", " + esc(d.dep) : `${nf(lat, 2)}, ${nf(lon, 2)}`}</p></div>
    ${d ? `<div><h3>Avisos para el distrito</h3><ul class="avisos-zona">
      ${z ? deZona("Lluvias, 24 horas:", z.lluvia[d.ubigeo] || 0) + deZona("Activación de quebradas:", z.quebradas[d.ubigeo] || 0)
        : "<li>SENAMHI todavía no entrega los avisos de hoy.</li>"}
      ${rio ? fila({ amarillo: 2, naranja: 3, rojo: 4 }[rio.nivel], "Río en aviso más cercano:", `${esc(rio.rio || rio.estacion)}, ${esc(rio.nivel)}, a ${nf(rio.d)} km`)
        : D.bloques.rios ? fila(0, "Ríos a menos de 100 km:", "sin aviso") : ""}</ul></div>` : ""}
    ${aero ? `<div><h3>Clima en el aeropuerto de ${esc(aero.nombre)}</h3>
      <div class="lugar-datos">${[[aero.temp, "°C"], [aero.humedad, "% humedad"], [aero.viento, "km/h viento"]].filter(([v]) => v != null)
        .map(([v, u]) => `<div class="valor">${nf(v)} <small>${u}</small></div>`).join("")}</div>
      <p class="sub">${aero.tiempo ? esc(aero.tiempo[0].toUpperCase() + aero.tiempo.slice(1)) + ". " : ""}Reporte de las ${hora(aero.hora)}, a ${nf(aero.d)} km de aquí y a ${nf(aero.altitud)} m de altitud.</p></div>` : ""}
    <figure id="p-lluvia"><p class="sub">Consultando la lluvia reciente…</p></figure>
    <div><h3>Sismos y focos de calor</h3><ul class="puntos-lista">
      <li>${cuantos(sis30.length, "sismo", "sismos")} en 30 días a menos de 200 km</li>
      ${mayor ? `<li>El mayor en 12 meses: M ${nf(mayor.mag, 1)}, el ${fechaDia(mayor.fecha)}, a ${nf(mayor.d)} km</li>` : ""}
      <li>${cuantos(focos.length, "foco", "focos")} de calor en 24 horas a menos de 100 km</li></ul></div>`;

  lluviaReciente(lat, lon).then(({ dias, normal }) => {
    if (mio !== turno) return;
    grafico($("p-lluvia"), { tipo: "columnas", titulo: "Lluvia de los últimos 30 días", dec: 1, unidad: "mm",
      cifra: `${nf(dias.reduce((s, [, v]) => s + v, 0))} mm`,
      sub: `Lo normal es ${nf(normal)} mm. ${aFuente("NASA POWER", "https://power.larc.nasa.gov/")}, al ${+dias.at(-1)[0].slice(6)} ${MESES[dias.at(-1)[0].slice(4, 6) - 1]}.`,
      puntos: dias.map(([f, v]) => [`${+f.slice(6)} ${MESES[f.slice(4, 6) - 1]}`, v]) });
  }).catch(() => { if (mio === turno) $("p-lluvia").innerHTML = '<p class="sub">NASA POWER no devolvió la lluvia reciente de este lugar.</p>'; });
}

function iniciarUbicador() {
  const boton = $("btn-ubicacion"), lista = $("resultados-lugar");
  const avisoLugar = t => { lista.innerHTML = `<li class="vacio">${esc(t)}</li>`; lista.hidden = false; };
  boton.onclick = () => {
    abrirPestana("mapa"); lista.hidden = true;
    if (!navigator.geolocation) return avisoLugar("Este navegador no permite ubicarte. Busca tu distrito o haz clic en el mapa.");
    boton.disabled = true; boton.textContent = "Ubicando…";
    const fin = () => { boton.disabled = false; boton.textContent = "Usar mi ubicación"; };
    // el servicio de ubicación de Windows arranca con el primer pedido y puede fallar: se reintenta una vez
    const ubicar = otra => navigator.geolocation.getCurrentPosition(
      p => { fin(); elegirLugar(p.coords.latitude, p.coords.longitude, true); },
      e => {
        if (e.code !== 1 && otra) return setTimeout(ubicar, 1500, false);
        fin(); avisoLugar(e.code === 1
          ? "No diste permiso para ubicarte. Actívalo en el ícono junto a la dirección web, busca tu distrito o haz clic en el mapa."
          : "No se pudo obtener tu ubicación. Vuelve a intentarlo, busca tu distrito o haz clic en el mapa.");
      }, { timeout: 20000, maximumAge: 300000 });
    ubicar(true);
  };
  const buscar = async () => {
    const q = sinTildes($("buscar-lugar").value).replace(/,/g, " ").replace(/\s+/g, " ");
    if (q.length < 2) { lista.hidden = true; return; }
    let ds;
    try { ds = await cargarDistritos(); } catch { return avisoLugar("No se pudo leer la lista de distritos. Haz clic en el mapa."); }
    const puntaje = d => {
      const n = sinTildes(d.nombre), p = sinTildes(d.provincia), r = sinTildes(d.dep);
      return n === q ? (p === q ? 0 : 1) : n.startsWith(q) ? 2 : p.startsWith(q) ? 3 : n.includes(q) ? 4
        : q.split(" ").every(t => `${n} ${p} ${r}`.includes(t)) ? 5 : 9;
    };
    const l = ds.map(d => [puntaje(d), d]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0] || a[1].nombre.localeCompare(b[1].nombre)).slice(0, 8);
    if (!l.length) return avisoLugar(`Ningún distrito o provincia coincide con «${$("buscar-lugar").value.trim()}».`);
    lista.innerHTML = l.map(([, d]) => `<li><button type="button" data-u="${d.ubigeo}">${esc(d.nombre)}, ${esc(d.provincia)}, ${esc(d.dep)}</button></li>`).join("");
    lista.hidden = false;
  };
  $("buscar-lugar").oninput = buscar;
  $("form-buscar").onsubmit = async e => { e.preventDefault(); await buscar(); lista.querySelector("button")?.click(); };
  lista.onclick = async e => {
    const d = (await cargarDistritos()).find(x => x.ubigeo === e.target.dataset?.u);
    if (d) { lista.hidden = true; elegirLugar(d.lat, d.lon, true); }
  };
  document.addEventListener("click", e => { if (!e.target.closest("#form-buscar, #btn-ubicacion")) lista.hidden = true; });
  document.addEventListener("keydown", e => { if (e.key === "Escape") lista.hidden = true; });
}

/* ------------------------------------------------------------ series */
const porciento = u => u.startsWith("%") ? " %" : "";
const aFuente = (nombre, url) => `<a href="${enlaceSeguro(url)}" target="_blank" rel="noopener">${esc(nombre)}</a>`;

function serieNino(cual) {
  const l = D.bloques.nino.semanal, u = l[l.length - 1];
  return { tipo: "linea", cero: true, dec: 1, unidad: "°C", cifra: `${nf(u[cual], 1)} °C`,
    titulo: cual === "nino12" ? "Mar frente a la costa norte (Niño 1+2)" : "Pacífico central (Niño 3.4)",
    sub: `Diferencia con lo normal, semana del ${dia(u.fecha)}. ${aFuente("NOAA", D.estado.nino.url)}.`,
    puntos: l.map(x => [`${dia(x.fecha)} ${x.fecha.slice(0, 4)}`, x[cual]]) };
}

const serieSimple = (s, extra) => {
  const [cuando, valor] = s.puntos[s.puntos.length - 1];
  return { tipo: "linea", titulo: s.nombre, ref: s.ref, unidad: s.unidad, dec: s.dec, puntos: s.puntos,
    cifra: nf(valor, s.dec) + porciento(s.unidad), sub: `${esc(s.unidad)}, ${esc(cuando)}. ${aFuente(s.fuente, s.url)}.`, ...extra };
};

function rejilla(id, series) {
  $(id).replaceChildren(...series.map(() => Object.assign(document.createElement("figure"), { className: "tarjeta" })));
  series.forEach((s, i) => grafico($(id).children[i], s));
}

/* ------------------------------------------------------------ el niño */
function pintarNino() {
  const n = D.bloques.nino, e = D.bloques.enfen, t = D.bloques.trimestre;
  const o = n && n.oni[n.oni.length - 1];
  $("nino-lectura").innerHTML = [
    e && `<b>${esc(e.sistema)}</b>, según el <a href="${enlaceSeguro(e.url)}" target="_blank" rel="noopener">comunicado ENFEN ${esc(e.numero)}</a> del ${dia(e.fecha)}. El Índice Costero El Niño (ICEN) de ${esc(e.mes)} marca <b>${nf(e.valor, 2)} °C, categoría ${esc(e.categoria)}</b>${e.maximo ? `, el valor más alto desde ${e.desde}` : ""}.`,
    n?.alerta && `La NOAA informa: <a href="${enlaceSeguro(n.url)}" target="_blank" rel="noopener">${esc(n.alerta)}</a>.`
  ].filter(Boolean).join(" ");
  if (n) {
    grafico($("g-nino12"), serieNino("nino12"));
    grafico($("g-nino34"), serieNino("nino34"));
    grafico($("g-oni"), { tipo: "linea", titulo: "Índice oceánico (ONI)", cero: true, dec: 2, unidad: "°C", cifra: `${nf(o.valor, 2)} °C`,
      sub: `Promedio de tres meses, ${esc(o.trimestre)} ${o.anio}. ${aFuente("NOAA", D.estado.nino.url)}.`, ref: { valor: .5, nombre: "El Niño desde 0.5" },
      puntos: n.oni.map(x => [`${x.trimestre} ${x.anio}`, x.valor]) });
  }
  if (e) grafico($("g-icen"), { tipo: "linea", titulo: "Índice Costero El Niño (ICEN)", cero: true, dec: 2, unidad: "°C", cifra: `${nf(e.valor, 2)} °C`,
    sub: `Mensual, ${esc(e.icen[e.icen.length - 1][0])}. ${aFuente("IGP", "http://met.igp.gob.pe/datos/ICEN.txt")}.`, ref: { valor: e.extraordinaria, nombre: `Extraordinaria: más de ${nf(e.extraordinaria, 1)}` }, puntos: e.icen });
  if (t) $("trimestre").innerHTML = `<div><h3>Lluvias previstas, ${esc(t.trimestre)}</h3><p class="sub">Probabilidad por sector, en %. ${aFuente("SENAMHI", D.estado.trimestre.url)}, ${dia(t.emision)}.</p></div>
    <div class="puntos"><span><i class="tramo bajo"></i>Bajo lo normal</span><span><i class="tramo medio"></i>Normal</span><span><i class="tramo alto"></i>Sobre lo normal</span></div>
    <ul class="crece sectores">${t.sectores.map(s => `<li><span>${esc(s.sector)}</span>
      <span class="apilada" role="img" aria-label="Bajo lo normal ${s.inferior} %, normal ${s.normal} %, sobre lo normal ${s.superior} %">
      ${[["bajo", s.inferior], ["medio", s.normal], ["alto", s.superior]].map(([c, v]) => v ? `<i class="tramo ${c}" style="flex:${v}" title="${v} %">${v >= 15 ? v : ""}</i>` : "").join("")}</span></li>`).join("")}</ul>`;
}

/* ------------------------------------------------------------ sismos y volcanes */
const caben = (el, alto, minimo) => el.clientHeight > alto * 3 ? Math.floor(el.clientHeight / alto) : minimo;

function pintarTablaSismos() {
  const caja = $("t-sismos");
  const l = (D.bloques.sismos || []).filter(s => s.mag >= magMin).slice(0, caben(caja, 34, 12) - 1);
  caja.innerHTML = `<table><tr><th>Fecha</th><th>Magnitud</th><th class="num">Prof.</th><th>Lugar</th></tr>${l.map((s, i) =>
    `<tr><td>${fechaHora(s.fecha)}</td><td><span class="mag"><i class="${semaforoIGP(s.mag)}"></i><b>${nf(s.mag, 1)}</b></span></td><td class="num">${esc(s.prof)} km</td>
     <td><button class="enlace" type="button" data-i="${i}" title="${esc(s.ref)}">${esc(s.ref)}</button></td></tr>`).join("")}</table>`;
  caja.onclick = e => {
    const s = l[e.target.dataset?.i];
    if (!s) return;
    abrirPestana("mapa");
    mapa.setView([s.lat, s.lon], 8);
    L.popup().setLatLng([s.lat, s.lon]).setContent(globoSismo(s)).openOn(mapa);
  };
}

function pintarSismos() {
  const cuenta = {}, hoy = new Date();
  for (let i = 11; i >= 0; i--) {
    const d = new Date(hoy.getFullYear(), hoy.getMonth() - i, 1);
    cuenta[`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`] = 0;
  }
  (D.bloques.sismos || []).forEach(s => { const k = s.fecha.slice(0, 7); if (k in cuenta) cuenta[k]++; });
  grafico($("g-sismos"), { tipo: "columnas", titulo: "Sismos reportados por mes", dec: 0, unidad: "sismos",
    sub: `${aFuente("IGP", D.estado.sismos.url)}. El mes en curso está incompleto.`,
    puntos: Object.entries(cuenta).map(([k, v]) => [`${MESES[k.slice(5) - 1]} ${k.slice(2, 4)}`, v]) });
  pintarTablaSismos();
  const v = D.bloques.volcan, t = D.bloques.tsunami, CAT = { InformationBulletin: "informativo, sin alerta", Information: "informativo, sin alerta", Warning: "alerta", Advisory: "aviso", Watch: "vigilancia", Threat: "amenaza" };
  $("otros-peligros").innerHTML = [
    v && `${etiqueta(v.color, `Volcán ${v.volcan}: alerta ${v.color}`)} <a href="${enlaceSeguro(v.url)}" target="_blank" rel="noopener">Boletín ${esc(v.boletin)} del IGP</a>, ${fechaDia(v.fecha)}`,
    t && `${etiqueta(null, "Tsunamis")} El último boletín del Pacífico es <a href="${enlaceSeguro(t.url)}" target="_blank" rel="noopener">${esc(CAT[t.categoria] || t.categoria)}</a>, ${fechaDia(t.fecha)}`
  ].filter(Boolean).map(x => `<span>${x}</span>`).join("");
}

/* ------------------------------------------------------------ economía y sociedad */
let eco = "coyuntura";

function pintarEconomia() {
  const { bis, inei, fmi, dolar, economia } = D.bloques;
  if (eco === "coyuntura") {
    const l = [];
    if (bis) l.push(serieSimple(bis.cambio, dolar && { titulo: "Dólar, venta", cifra: `S/ ${nf(dolar.venta, 3)}`,
      sub: `${aFuente("SUNAT", D.estado.dolar.url)}, ${dia(dolar.fecha)}. Gráfico: ${aFuente("BIS", bis.cambio.url)}, al ${esc(bis.cambio.puntos[bis.cambio.puntos.length - 1][0])}.` }));
    if (inei) l.push(serieSimple(inei.inflacion), serieSimple(inei.pbi, { tipo: "columnas" }));
    if (bis) l.push(serieSimple(bis.tasa));
    if (fmi) {
      const p = fmi.proyeccion, actual = p.puntos.find(x => x[0] === p.desde);
      l.push(serieSimple(fmi.cobre, { cifra: `US$ ${nf(fmi.cobre.puntos[fmi.cobre.puntos.length - 1][1])}` }),
        serieSimple(p, { desde: p.desde, cero: true, cifra: `${nf(actual[1], 1)} %`, sub: `% anual, proyección para ${esc(p.desde)}. Los años punteados son proyectados. ${aFuente("FMI", p.url)}.` }));
    }
    rejilla("g-economia", l);
    $("economia-nota").textContent = "Señales económicas de corto plazo. Cada serie se renueva sola cuando la entidad publica un dato nuevo.";
  } else {
    rejilla("g-economia", Object.values(economia || {}).map(s => serieSimple(s)));
    $("economia-nota").textContent = "Tendencias económicas de largo plazo. Datos anuales del Banco Mundial, desde el año 2000.";
  }
  document.querySelectorAll("[data-eco]").forEach(x => x.setAttribute("aria-pressed", x.dataset.eco === eco));
}

const pintarSociedad = () => rejilla("g-sociedad", Object.values(D.bloques.social || {}).map(s => serieSimple(s)));

/* ------------------------------------------------------------ noticias */
let tema = "Todos", desde = 0, porPagina = 12;

function iniciarNoticias() {
  const filtrar = () => { desde = 0; pintarNoticias(); };
  $("sel-fuente").onchange = $("txt-noticia").oninput = filtrar;
  $("chips").onclick = e => { if (e.target.dataset.t) { tema = e.target.dataset.t; filtrar(); pintarPedn(); } };
  $("pag-antes").onclick = () => { desde = Math.max(0, desde - porPagina); pintarNoticias(); };
  $("pag-despues").onclick = () => { desde += porPagina; pintarNoticias(); };
}

function pintarNoticias() {
  const orden = ["Riesgos y clima", "Salud", "Ambiente y agro", "Economía", "Estado y planeamiento", "Internacional"];
  const temas = ["Todos", ...orden.filter(t => D.noticias.some(n => n.tema === t))];
  $("chips").innerHTML = temas.map(t => `<button type="button" data-t="${esc(t)}" aria-pressed="${t === tema}">${esc(t)}</button>`).join("");
  const fu = $("sel-fuente").value;
  $("sel-fuente").innerHTML = '<option value="">Todas las fuentes</option>' + [...new Set(D.noticias.map(n => n.fuente))].sort()
    .map(f => `<option ${f === fu ? "selected" : ""}>${esc(f)}</option>`).join("");
  const q = sinTildes($("txt-noticia").value);
  const l = D.noticias.filter(n => (tema === "Todos" || n.tema === tema) && (!fu || n.fuente === fu) && (!q || sinTildes(n.titulo).includes(q)));
  porPagina = caben($("lista-noticias"), 42, 12);
  if (desde >= l.length) desde = 0;
  const hasta = Math.min(l.length, desde + porPagina);
  $("lista-noticias").innerHTML = l.slice(desde, hasta).map(n => `<li><span>${fechaHora(n.fecha)}</span><span>${esc(n.fuente)}</span>
    <a href="${enlaceSeguro(n.url)}" target="_blank" rel="noopener" title="${esc(n.titulo)}">${esc(n.titulo)}</a></li>`).join("")
    || '<li class="vacio">Ningún titular coincide con el filtro.</li>';
  $("cuenta-noticias").textContent = l.length ? `${desde + 1} a ${hasta} de ${l.length}` : "0 titulares";
  $("pag-antes").disabled = desde === 0;
  $("pag-despues").disabled = hasta >= l.length;
}

/* ------------------------------------------------------------ PEDN al 2050 (textos y vínculos en pedn.js) */
const vinculosDe = id => (id === "noticias" ? VINCULOS.noticias[tema] : VINCULOS[id]) || [];
const codigoON = n => `<i class="cod">ON ${n}</i>`;

/* Franja bajo las pestañas: a qué objetivos responde la que está abierta. */
function pintarPedn() {
  const id = PESTANAS.find(p => !$(p).hidden), l = vinculosDe(id), nacionales = [...new Set(l.map(([o]) => o[0]))].sort();
  if (!id) return;
  const contar = (objetivos, uno, varios) => Object.keys(PEDN.on).map(n => [n, objetivos.filter(o => o === n).length]).filter(([, c]) => c)
    .map(([n, c]) => `<span title="${esc(PEDN.on[n][0])}">${codigoON(n)}<span class="nom">${esc(PEDN.on[n][0])}: </span>${c} ${c === 1 ? uno : varios}</span>`).join("");
  const texto = l.length ? nacionales.map(n => `<span>${codigoON(n)}<span class="nom">${esc(PEDN.on[n][0])}</span></span>` +
      l.filter(([o]) => o[0] === n && PEDN.oe[o]).map(([o]) => `<span title="${esc(PEDN.oe[o][0])}"><b>OE ${o}</b><span class="nom"> ${esc(PEDN.oe[o][0])}</span></span>`).join("")).join("")
    : id === "resumen" ? contar(D.senales.map(s => VINCULOS[s.ir]?.[0][0][0]), "señal", "señales")
    : id === "noticias" && tema === "Todos" ? contar(D.noticias.map(n => VINCULOS.noticias[n.tema]?.[0][0][0]), "titular", "titulares")
    : id === "noticias" ? "<span>Contexto internacional, sin un objetivo asignado</span>"
    : "<span>Estas fuentes alimentan los cuatro objetivos nacionales</span>";
  const f = $("pedn");
  f.className = "pedn";
  f.innerHTML = `<strong>PEDN al 2050</strong>${texto}
    <button class="enlace" type="button" data-pedn="${l.length ? id : ""}">${l.length ? "Ver el vínculo" : "Ver la matriz"}</button>`;
  for (const c of ["sin-on", "solo-codigos"]) if (f.scrollWidth > f.clientWidth) f.classList.add(c);  // si no entra, se acortan los nombres
}

/* Ventana con el texto oficial de los objetivos de una pestaña; sin pestaña, la matriz completa. */
function fichaPedn(id) {
  const l = vinculosDe(id);
  if (!l.length) return matrizPedn();
  const detalle = ([o, aporta, mide]) => `<div class="objetivo">${PEDN.oe[o] ? `<h4>OE ${o}. ${esc(PEDN.oe[o][0])}</h4><p>${esc(PEDN.oe[o][1])}</p>` : "<h4>Indicador del objetivo nacional</h4>"}
    <dl><dt>La pestaña aporta</dt><dd>${esc(aporta)}</dd>${mide ? `<dt>El plan mide</dt><dd>${esc(mide)}</dd>` : ""}</dl></div>`;
  abrirVentana(`${$("tab-" + id).textContent}${id === "noticias" ? `, ${tema.toLowerCase()}` : ""} y el PEDN al 2050`,
    [...new Set(l.map(([o]) => o[0]))].map(n => `<h4>${codigoON(n)}${esc(PEDN.on[n][0])}</h4><p>${esc(PEDN.on[n][1])} ${aFuente("Portal del PEDN", PEDN.on[n][2])}</p>
      ${l.filter(([o]) => o[0] === n).map(detalle).join("")}`).join("") +
    (NOTAS_PEDN[id] ? `<p>${esc(NOTAS_PEDN[id])}</p>` : "") + piePedn('<button class="enlace" type="button" data-pedn="">Ver la matriz completa</button>'), "media");
}

const piePedn = extra => `<p class="sub pie-pedn">Los objetivos son texto oficial del ${aFuente("D. S. N.° 103-2023-PCM", PEDN.norma)}; la relación con cada pestaña la propone este tablero.
  ${aFuente("Metas y avance en Perú 2050 en Cifras", PEDN.cifras)} ${extra}</p>`;

function matrizPedn() {
  const filas = Object.entries(VINCULOS).flatMap(([id, v]) => (Array.isArray(v) ? [["", v]] : Object.entries(v))
    .flatMap(([t, l]) => l.map(([o, aporta, mide]) => ({ id, t, o, aporta, mide }))));
  abrirVentana("Matriz de vínculo con el PEDN al 2050", `<table class="matriz">
    <tr><th>Objetivo específico</th><th>Pestaña</th><th>Qué aporta</th><th>Qué mide el plan</th></tr>
    ${Object.entries(PEDN.on).map(([n, [nombre]]) => `<tr class="grupo"><td colspan="4">${codigoON(n)}${esc(nombre)}</td></tr>` +
      filas.filter(f => f.o[0] === n).sort((a, b) => a.o.localeCompare(b.o)).map(f => `<tr><td>${PEDN.oe[f.o] ? `<b>OE ${f.o}</b> ${esc(PEDN.oe[f.o][0])}` : "Indicador del objetivo nacional"}</td>
        <td><button class="enlace" type="button" data-ir="${f.id}" data-tema="${esc(f.t)}">${esc($("tab-" + f.id).textContent)}${f.t ? `, ${esc(f.t.toLowerCase())}` : ""}</button></td>
        <td>${esc(f.aporta)}</td><td>${esc(f.mide || "–")}</td></tr>`).join("")).join("")}</table>${piePedn("")}`, "ancha");
}

/* ------------------------------------------------------------ pestañas */
const PESTANAS = ["resumen", "avisos", "mapa", "nino", "sismos", "economia", "sociedad", "noticias", "fuentes"];

/* Lo que depende del espacio disponible se recalcula al abrir la pestaña o cambiar el tamaño. */
const AL_VER = {
  resumen: () => soloCompletos($("r-noticias")), avisos: ajustarAvisos, sismos: pintarTablaSismos, noticias: pintarNoticias,
  mapa() {
    if (mapa) return mapa.invalidateSize();
    iniciarMapa();
    try { const g = JSON.parse(localStorage.getItem("lugar")); if (g) elegirLugar(g.lat, g.lon); } catch { /* sin lugar guardado */ }
  }
};

function abrirPestana(id) {
  if (!PESTANAS.includes(id)) id = "resumen";
  for (const p of PESTANAS) {
    const activa = p === id, tab = $("tab-" + p);
    $(p).hidden = !activa;
    tab.setAttribute("aria-selected", activa);
    tab.tabIndex = activa ? 0 : -1;
    if (activa) tab.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  globo.ocultar();
  history.replaceState(null, "", "#" + id);
  pintarPedn();
  AL_VER[id]?.();
}

function iniciarPestanas() {
  const barra = document.querySelector(".pestanas");
  barra.onclick = e => { if (e.target.getAttribute("role") === "tab") abrirPestana(e.target.id.slice(4)); };
  barra.onkeydown = e => {
    const paso = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!paso) return;
    const i = PESTANAS.indexOf(document.activeElement.id.slice(4));
    const sig = PESTANAS[(i + paso + PESTANAS.length) % PESTANAS.length];
    abrirPestana(sig); $("tab-" + sig).focus();
  };
  document.addEventListener("click", e => {
    const b = e.target.closest?.("[data-ir], [data-eco], [data-pedn]");
    if (b?.dataset.ir) { $("ventana").close(); if (b.dataset.tema) { tema = b.dataset.tema; desde = 0; } abrirPestana(b.dataset.ir); }
    if (b?.dataset.eco) { eco = b.dataset.eco; pintarEconomia(); }
    if (b?.dataset.pedn !== undefined) fichaPedn(b.dataset.pedn);
  });
  $("ventana-cerrar").onclick = () => $("ventana").close();
  $("ventana").onclick = e => { if (e.target === $("ventana")) $("ventana").close(); };
  $("btn-criterios").onclick = () => abrirVentana("Criterio oficial de cada nivel",
    D.senales.map(s => `<h4>${esc(s.titulo)}</h4><p>${esc(s.criterio)} <a href="${enlaceSeguro(s.url)}" target="_blank" rel="noopener">${esc(s.fuente)}</a></p>`).join(""));
  let t;
  addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => { pintarPedn(); AL_VER[PESTANAS.find(p => !$(p).hidden)]?.(); }, 200); });
  addEventListener("hashchange", () => abrirPestana(location.hash.slice(1)));
}

/* ------------------------------------------------------------ estado y arranque */
const LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);
const haceCuanto = iso => {
  const min = Math.round((Date.now() - new Date(iso)) / 60000);
  return min < 1 ? "hace menos de un minuto" : min < 60 ? `hace ${min} min` : min < 2880 ? `hace ${Math.round(min / 60)} h` : `hace ${Math.round(min / 1440)} días`;
};

let _fuentes = "";
function pintarEstado() {
  const l = Object.values(D.estado), fallos = l.filter(e => !e.ok).length;
  // en esta computadora se consulta cada 2 minutos; publicado en otro lugar, según su reloj
  $("actualizado").classList.toggle("viejo", Date.now() - new Date(D.generado) > (LOCAL ? 15 : 60) * 60000);
  const directo = [_sismos && edad(_sismos.hora) < 3 && "sismos", _directo && edad(_directo.hora) < 5 && "avisos"].filter(Boolean).join(" y ");
  $("actualizado").textContent = (directo ? `${directo[0].toUpperCase()}${directo.slice(1)} en directo. ` : "")
    + `${directo ? "Lo demás," : "Actualizado"} ${haceCuanto(D.generado)}`.replaceAll(" ", "\u00a0") + (fallos ? `. ${fallos} ${fallos === 1 ? "fuente" : "fuentes"} sin responder` : "");
  const fuentes = l.map(e => `<div class="tarjeta"><a href="${enlaceSeguro(e.url)}" target="_blank" rel="noopener">${esc(e.nombre)}</a>
      <span class="sub">Dato: ${esc(e.dato || "sin datos")}</span>
      <span class="nivel" title="${esc(e.ok ? "" : e.error)}">${icono(e.ok ? "verde" : null)}${e.ok ? `Respondió ${haceCuanto(e.actualizado)}`
        : `No respondió${e.actualizado ? `; la última vez, ${haceCuanto(e.actualizado)}` : ""}`}</span></div>`).join("");
  if (fuentes !== _fuentes) $("t-fuentes").innerHTML = _fuentes = fuentes;
}

/* Qué datos usa cada parte de la página. Cuando llegan nuevos solo se redibuja lo que cambió, para no interrumpir la lectura. */
const PARTES = [
  [pintarResumen, d => [d.senales, d.bloques.nino, d.bloques.inei, d.noticias]],
  [pintarAvisos, d => [d.bloques.avisos, d.bloques.zonas, d.bloques.rios]],
  [renovarMarcas, d => [d.bloques.sismos, d.bloques.incendios, d.bloques.rios, d.bloques.aeropuertos]],
  [() => lugar && elegirLugar(...lugar), d => [d.bloques.zonas, d.bloques.rios, d.bloques.sismos, d.bloques.incendios, d.bloques.aeropuertos]],
  [pintarNino, d => [d.bloques.nino, d.bloques.enfen, d.bloques.trimestre]],
  [pintarSismos, d => [d.bloques.sismos, d.bloques.volcan, d.bloques.tsunami]],
  [pintarEconomia, d => [d.bloques.bis, d.bloques.inei, d.bloques.fmi, d.bloques.dolar, d.bloques.economia]],
  [pintarSociedad, d => d.bloques.social],
  [pintarNoticias, d => d.noticias],
  [pintarPedn, d => [d.senales, d.noticias]]
];

function pintar(antes) {
  const huella = (usa, d) => JSON.stringify([d.generado.slice(0, 10), usa(d)]);  // al cambiar el día se redibuja todo
  for (const [dibujar, usa] of PARTES) if (!antes || huella(usa, antes) !== huella(usa, D)) dibujar();
}

const leerDatos = () => pedir("datos/datos.json", { cache: "no-cache" });  // si no cambió, el servidor no lo vuelve a enviar

/* Publicada en internet, la página recibe datos nuevos cada pocos minutos. Lo más urgente no espera: el navegador se lo
   pide directamente a la entidad. Son los sismos, cada minuto, y los avisos meteorológicos, cada dos (SENAMHI, además, no
   responde a los servidores de GitHub). Se arman igual que en recolectar.py: sismos_igp, avisos_senamhi y calcular_senales. */
const SERVICIO_SISMOS = "https://ide.igp.gob.pe/arcgis/rest/services/monitoreocensis/SismosReportados/MapServer/0/query";
const SERVICIO_AVISOS = "https://servicios.senamhi.gob.pe/api/risks/weather-warnings";
const SITIO_AVISOS = "https://observatorio.senamhi.gob.pe/avisos/avisos-meteorologicos";
const edad = iso => (Date.now() - new Date(iso)) / 60000;  // en minutos
const pedirDirecto = url => pedir(url, { signal: AbortSignal.timeout?.(20000) });
let _directo = null, _sismos = null;
const _turnos = {};

async function siToca(clave, minutos, consultar) {  // si falla, se reintenta al minuto y queda lo publicado
  if (Date.now() < (_turnos[clave] || 0)) return;
  _turnos[clave] = Date.now() + minutos * 60000 - 5000;
  try { await consultar(); } catch { _turnos[clave] = Date.now() + 55000; }
}

async function pedirSismos() {
  const desde = new Date(Date.now() - 4 * 864e5).toISOString().slice(0, 10);
  const r = await pedirDirecto(`${SERVICIO_SISMOS}?${new URLSearchParams({ f: "json", where: `fechaevento >= DATE '${desde}'`,
    outFields: "code,fechaevento,lat,lon,magnitud,prof,ref,int_", returnGeometry: "false" })}`);
  _sismos = { hora: new Date().toISOString(), lista: r.features.map(({ attributes: a }) => ({
    codigo: a.code.replace(/\d+$/, n => n.padStart(4, "0")), fecha: new Date(a.fechaevento - 5 * 36e5).toISOString().slice(0, 19) + "-05:00",
    lat: a.lat, lon: a.lon, mag: a.magnitud, prof: a.prof, ref: a.ref || "", intensidad: a.int_ || "" })) };
}

/* Solo agrega los sismos que faltan: en los que ya están vale lo publicado, que recoge las correcciones del IGP. */
function completarSismos(d) {
  const e = d.estado.sismos, l = d.bloques.sismos;
  if (!_sismos || !e || !l) return;
  const nuevos = _sismos.lista.filter(s => !l.some(x => x.codigo === s.codigo));
  if (nuevos.length) d.bloques.sismos = [...nuevos, ...l].sort((a, b) => b.fecha.localeCompare(a.fecha));
  if (!e.ok || new Date(_sismos.hora) > new Date(e.actualizado)) {
    const { fecha } = d.bloques.sismos[0];
    d.estado.sismos = { ...e, ok: true, actualizado: _sismos.hora, dato: `${dia(fecha)} ${fecha.slice(0, 4)}` };
  }
  const recientes = d.bloques.sismos.filter(s => edad(s.fecha) <= 72 * 60);
  if (!nuevos.length || !recientes.length) return;
  const m = recientes.reduce((a, b) => b.mag > a.mag ? b : a), color = semaforoIGP(m.mag);
  const senal = { ir: "sismos", nivel: color, estado: color[0].toUpperCase() + color.slice(1), cifra: `M ${m.mag.toFixed(1)}`,
    titulo: "Mayor sismo en 72 horas", detalle: `${m.ref}. Reportados: ${recientes.length}.`,
    criterio: "Semáforo del IGP: verde por debajo de M 4.5, amarillo hasta M 5.9 y rojo desde M 6.0.", fuente: "IGP",
    url: "https://ultimosismo.igp.gob.pe/ultimo-sismo/sismos-reportados" };
  const i = d.senales.findIndex(s => s.titulo === senal.titulo);
  const puesto = i >= 0 ? i : d.senales.findIndex(s => s.titulo.startsWith("Volcán") || s.ir === "economia");
  d.senales.splice(puesto < 0 ? d.senales.length : puesto, i >= 0 ? 1 : 0, senal);
}

async function pedirAvisos() {
  const hoy = new Date().toLocaleDateString("en-CA", { timeZone: LIMA });
  const fecha = s => `${s.slice(6, 10)}-${s.slice(3, 5)}-${s.slice(0, 2)}`, peso = { rojo: 0, naranja: 1, amarillo: 2 };
  let actuales = (await pedirDirecto(SERVICIO_AVISOS)).data;
  if (actuales.length < (_directo?.lista.length || 1)) {  // vacía sus tablas unos segundos cuando las renueva
    await new Promise(r => setTimeout(r, 5000));
    actuales = (await pedirDirecto(SERVICIO_AVISOS)).data;
  }
  const lista = actuales.filter(a => ["Vigente", "Emitido"].includes(a.status)).map(a => {
    const t = a.title.trim().toLowerCase();
    return { numero: a.number, titulo: t[0].toUpperCase() + t.slice(1), estado: a.status.toLowerCase(), nivel: COLOR[a.level.code],
      emision: fecha(a.emissionDate), inicio: fecha(a.startDate), fin: fecha(a.endDate), url: `${SITIO_AVISOS}/${a.id}` };
  }).filter(a => a.fin >= hoy)
    .sort((a, b) => peso[a.nivel] - peso[b.nivel] || (a.estado !== "vigente") - (b.estado !== "vigente") || b.numero - a.numero);
  if (lista.some(a => !a.nivel)) throw new Error("nivel desconocido");
  let anios = _directo?.dia === hoy && JSON.stringify(_directo.lista) === JSON.stringify(lista) ? _directo.anios : null;
  if (!anios) {
    const cuentas = await Promise.all(Array.from({ length: hoy.slice(0, 4) - 2020 }, async (_, i) => {
      const anio = 2021 + i, niveles = {}, cuenta = {};
      for (const a of [...(await pedirDirecto(`${SERVICIO_AVISOS}/history?year=${anio}`)).data, ...actuales])
        if (a.year === anio) niveles[a.number] = COLOR[a.level.code];
      for (const n of Object.values(niveles)) cuenta[n] = (cuenta[n] || 0) + 1;
      return [anio, cuenta];
    }));
    if (cuentas.slice(0, -1).some(([, c]) => !Object.keys(c).length)) throw new Error("SENAMHI está renovando sus datos");
    anios = Object.fromEntries(cuentas.filter(([, c]) => Object.keys(c).length));
  }
  _directo = { dia: hoy, hora: new Date().toISOString(), lista, anios };
}

function completarAvisos(d) {
  const e = d.estado.avisos;
  if (!e || !_directo || edad(_directo.hora) > 1440 || e.ok && new Date(e.actualizado) > new Date(_directo.hora)) return;
  const { lista, anios, hora } = _directo, vigentes = lista.filter(a => a.estado === "vigente"), peor = vigentes[0];
  const ultima = lista.map(a => a.emision).sort().pop();
  d.bloques.avisos = { lista, anios };
  d.estado.avisos = { ...e, ok: true, actualizado: hora, dato: ultima ? `${dia(ultima)} ${ultima.slice(0, 4)}` : "sin avisos en curso" };
  const senal = { ir: "avisos", nivel: peor ? peor.nivel : null, estado: peor ? `Nivel ${peor.nivel}` : "Sin avisos vigentes",
    cifra: String(vigentes.length), titulo: vigentes.length === 1 ? "Aviso meteorológico vigente" : "Avisos meteorológicos vigentes",
    detalle: peor ? `${vigentes.filter(a => a.nivel === peor.nivel).length} de nivel ${peor.nivel}. ${peor.titulo.split(" (")[0]}: hasta el ${dia(peor.fin)}.`
      : "SENAMHI no tiene avisos en curso.",
    criterio: "Nivel que asigna SENAMHI a cada aviso: amarillo, naranja o rojo.", fuente: "SENAMHI", url: SITIO_AVISOS };
  const i = d.senales.findIndex(s => s.ir === "avisos"), puesto = i < 0 ? d.senales.findLastIndex(s => s.ir === "nino") + 1 : i;
  d.senales.splice(puesto, i >= 0 && d.senales[i].titulo.includes("meteorológico") ? 1 : 0, senal);
}

async function completar(d) {
  if (LOCAL) return d;  // en esta computadora todo se consulta cada 2 minutos
  await Promise.all([siToca("sismos", 1, pedirSismos), siToca("avisos", 2, pedirAvisos)]);
  completarSismos(d); completarAvisos(d);
  d.senales.splice(8);
  return d;
}

async function refrescar() {
  if (document.hidden && !LOCAL) return;  // nadie la está mirando; al volver a la pestaña se renueva enseguida
  try {
    const n = await completar(await leerDatos());
    if (n.generado > D.generado || !LOCAL && n.generado === D.generado) { const antes = D; D = n; pintar(antes); }
  } catch { /* se mantiene lo que hay, y la cabecera dice de cuándo es */ }
  pintarEstado();
  if (mapa) { listarCapas($("sel-capa").value); if (huellaCapa() !== _capa) ponerCapa(); }
}

async function arrancar() {
  $("prueba")?.toggleAttribute("hidden", LOCAL);
  try {
    D = await leerDatos();
  } catch {
    const a = $("aviso-general");
    a.textContent = location.protocol === "file:"
      ? "Entra por http://localhost:8765/. Si abres index.html directamente, el navegador no deja leer los datos."
      : "Todavía no hay datos: se están descargando. La página se abrirá sola en cuanto lleguen.";
    a.hidden = false; $("actualizado").textContent = "Sin datos"; $("actualizado").className = "viejo";
    if (location.protocol !== "file:") setTimeout(() => location.reload(), 10000);
    return;
  }
  iniciarPestanas(); iniciarMagnitud(); iniciarUbicador(); iniciarNoticias(); panelInicial();
  pintarEstado(); pintar();
  abrirPestana(location.hash.slice(1));
  if (!LOCAL) refrescar();  // para lo que se pide directamente a cada entidad
  setInterval(refrescar, LOCAL ? 10000 : 60000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refrescar(); });
}
arrancar();
