/* Gráficos propios: línea y columnas en SVG, con globo al pasar el cursor y tabla de datos, y mapa del Perú en lienzo. */
"use strict";

const esc = s => String(s ?? "").replace(/[&<>"']/g,
  c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nf = (v, d = 0) => Number(v).toLocaleString("es-PE",
  { minimumFractionDigits: d, maximumFractionDigits: d });

const globo = {
  ver(e, titulo, valor) { this.poner(e, `<b>${esc(valor)}</b>${esc(titulo)}`); },
  poner(e, html) {
    const g = document.getElementById("globo");
    g.innerHTML = html;
    g.hidden = false;
    const r = g.getBoundingClientRect();
    g.style.left = Math.max(6, Math.min(innerWidth - r.width - 6, e.clientX - r.width / 2)) + "px";
    g.style.top = (e.clientY - r.height - 14 < 6 ? e.clientY + 18 : e.clientY - r.height - 14) + "px";
  },
  ocultar() { document.getElementById("globo").hidden = true; }
};

function abrirVentana(titulo, cuerpo, tamano = "") {
  document.getElementById("ventana-titulo").textContent = titulo;
  document.getElementById("ventana-cuerpo").innerHTML = cuerpo;
  document.getElementById("ventana-cuerpo").onclick = null;
  const v = document.getElementById("ventana");
  v.className = tamano;
  if (!v.open) v.showModal();
}

function escala(min, max, pasos = 4) {
  if (min === max) { min -= 1; max += 1; }
  const bruto = (max - min) / pasos, pot = 10 ** Math.floor(Math.log10(bruto));
  const paso = [1, 2, 2.5, 5, 10].map(m => m * pot).find(p => p >= bruto);
  const marcas = [];
  for (let v = Math.floor(min / paso) * paso; v < max + paso * 0.999; v += paso) marcas.push(+v.toFixed(6));
  return { marcas, dec: paso >= 1 && Number.isInteger(paso) ? 0 : paso * 10 % 1 ? 2 : 1 };
}

/* Título, cifra y fuente de un gráfico, con el botón que abre su tabla de datos. */
function encabezar(caja, op, tabla) {
  caja.innerHTML = `
    <div class="cab"><div><h3>${esc(op.titulo)}</h3><p class="sub">${op.sub || ""} <button type="button" class="enlace">Ver datos</button></p></div>
    ${op.cifra ? `<div class="ultimo">${esc(op.cifra)}</div>` : ""}</div>
    <div class="grafico"></div>`;
  caja.querySelector(".enlace").onclick = () => abrirVentana(op.titulo, tabla());
}

/* op: tipo "linea"|"columnas", titulo, sub, puntos [[etiqueta, valor]], unidad, dec,
       ref {valor, nombre}, banda [desde, hasta] (franja de fondo), cero (fuerza el eje a incluir el cero), color, cifra (texto grande arriba a la derecha),
       desde (etiqueta del periodo en que empieza la proyección, que se dibuja punteada) */
function grafico(caja, op) {
  const u = op.unidad ? " " + op.unidad : "";
  const fin = op.puntos[op.puntos.length - 1];
  encabezar(caja, op, () => `<table>
      <tr><th>Periodo</th><th class="num">${esc(op.unidad || "Valor")}</th></tr>
      ${op.ref ? `<tr><td>${esc(op.ref.nombre)}</td><td class="num">${nf(op.ref.valor, op.dec)}</td></tr>` : ""}
      ${[...op.puntos].reverse().map(p => `<tr><td>${esc(p[0])}</td><td class="num">${nf(p[1], op.dec)}</td></tr>`).join("")}
    </table>`);
  const lienzo = caja.querySelector(".grafico");
  let previo = "";

  const dibujar = () => {
    const W = Math.floor(lienzo.clientWidth), H = Math.floor(lienzo.clientHeight);
    if (W < 80 || H < 50 || previo === W + "x" + H) return;
    previo = W + "x" + H;
    const vals = op.puntos.map(p => p[1]).concat(op.ref ? [op.ref.valor] : []);
    const barras = op.tipo === "columnas";
    const conCero = barras || op.cero;
    const { marcas, dec } = escala(conCero ? Math.min(0, ...vals) : Math.min(...vals),
                                   conCero ? Math.max(0, ...vals) : Math.max(...vals), H < 170 ? 2 : 4);
    const m = { i: 8 + Math.max(...marcas.map(v => nf(v, dec).length)) * 6.5, d: 12, a: 16, b: 22 };
    const y0 = marcas[0], y1 = marcas[marcas.length - 1];
    const y = v => m.a + (y1 - v) / (y1 - y0) * (H - m.a - m.b);
    const n = op.puntos.length, util = W - m.i - m.d, banda = util / n;
    const x = i => barras ? m.i + banda * (i + .5) : m.i + (n > 1 ? i * util / (n - 1) : util / 2);
    const color = op.color || "var(--rojo)";
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(op.titulo)}. Último dato: ${esc(fin[0])}, ${nf(fin[1], op.dec)}${esc(u)}">`;
    if (op.banda) s += `<rect x="${m.i}" y="${y(Math.min(y1, op.banda[1]))}" width="${util}" height="${y(Math.max(y0, op.banda[0])) - y(Math.min(y1, op.banda[1]))}" fill="rgb(26 150 65 / .13)"/>`;
    for (const v of marcas) {
      s += `<line x1="${m.i}" x2="${W - m.d}" y1="${y(v)}" y2="${y(v)}" stroke="var(${v === 0 && conCero ? "--eje" : "--malla"})"/>
            <text x="${m.i - 6}" y="${y(v) + 4}" text-anchor="end">${nf(v, dec)}</text>`;
    }
    const largo = Math.max(...op.puntos.map(p => String(p[0]).length)) * 6.2 * (barras ? 1 : 1.5) + 12;
    const cada = Math.ceil(n / Math.max(2, Math.floor(util / largo)));
    for (let i = n - 1; i >= 0; i -= cada) {
      const px = x(i), ancla = !barras && i === n - 1 ? "end" : px < m.i + 24 ? "start" : "middle";
      s += `<text x="${px}" y="${H - 5}" text-anchor="${ancla}">${esc(op.puntos[i][0])}</text>`;
    }
    if (barras) {
      const a = Math.max(1, Math.min(24, banda - 2));
      op.puntos.forEach((p, i) => {
        const sup = Math.min(y(p[1]), y(0)), alto = Math.abs(y(p[1]) - y(0));
        const r = Math.min(4, a / 2, alto), xi = x(i) - a / 2;
        if (alto > 0) s += p[1] >= 0
          ? `<path fill="${color}" d="M${xi} ${sup + alto}V${sup + r}q0 ${-r} ${r} ${-r}h${a - 2 * r}q${r} 0 ${r} ${r}V${sup + alto}z"/>`
          : `<path fill="${color}" d="M${xi} ${sup}v${alto - r}q0 ${r} ${r} ${r}h${a - 2 * r}q${r} 0 ${r} ${-r}V${sup}z"/>`;
      });
    }
    if (op.ref) {
      s += `<line x1="${m.i}" x2="${W - m.d}" y1="${y(op.ref.valor)}" y2="${y(op.ref.valor)}" stroke="var(--tinta2)" stroke-width="1.5" stroke-dasharray="6 4"/>
`;
    }
    if (!barras) {
      const piso = y(Math.max(y0, Math.min(y1, 0)));
      const camino = op.puntos.map((p, i) => `${x(i).toFixed(1)} ${y(p[1]).toFixed(1)}`).join("L");
      if (y0 <= 0) s += `<path fill="${color}" fill-opacity=".09" d="M${x(0)} ${piso}L${camino}L${x(n - 1)} ${piso}z"/>`;
      const corte = op.desde ? Math.max(1, op.puntos.findIndex(p => p[0] === op.desde)) : n;
      const trazo = (a, b, raya) => `<path fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" ${raya}
        d="M${op.puntos.slice(a, b).map((p, i) => `${x(a + i).toFixed(1)} ${y(p[1]).toFixed(1)}`).join("L")}"/>`;
      const punto = op.desde ? corte : n - 1;
      s += trazo(0, corte, "") + (op.desde ? trazo(corte - 1, n, 'stroke-dasharray="1 6"') : "") +
        `<circle cx="${x(punto)}" cy="${y(op.puntos[punto][1])}" r="4.5" fill="${color}" stroke="var(--sup)" stroke-width="2"/>`;
    }
    if (op.ref) {  // el nombre va donde los datos queden más lejos de la línea de referencia
      const w = op.ref.nombre.length * 5.6, ry = y(op.ref.valor);
      const holgura = ([px, dy]) => Math.min(H, ...op.puntos.map((p, i) => x(i) > px - 8 && x(i) < px + w + 8
        ? Math.abs((barras && y(p[1]) < ry ? ry : y(p[1])) - (ry + dy - 3)) : H));
      const sitios = [];
      for (let px = m.i + 4; px + w <= W - m.d; px += 12) sitios.push([px, -5], [px, 14]);
      const [px, dy] = sitios.filter(([, d]) => ry + d < H - m.b).reduce((a, b) => holgura(b) > holgura(a) + 2 ? b : a, [m.i + 4, -5]);
      s += `<text x="${px}" y="${ry + dy}" stroke="var(--sup)" stroke-width="3" paint-order="stroke">${esc(op.ref.nombre)}</text>`;
    }
    s += `<line class="guia" y1="${m.a}" y2="${H - m.b}" stroke="var(--eje)" visibility="hidden"/>
          <circle class="marca" r="4.5" fill="${color}" stroke="var(--sup)" stroke-width="2" visibility="hidden"/>
          <rect x="${m.i}" y="0" width="${util}" height="${H}" fill="transparent"/></svg>`;
    lienzo.innerHTML = s;
    const svg = lienzo.firstElementChild, guia = svg.querySelector(".guia"), marca = svg.querySelector(".marca");
    svg.onpointermove = svg.onpointerdown = e => {
      const px = e.clientX - svg.getBoundingClientRect().left - m.i;
      const i = Math.max(0, Math.min(n - 1, barras ? Math.floor(px / banda) : Math.round(px / util * (n - 1))));
      guia.setAttribute("x1", x(i)); guia.setAttribute("x2", x(i));
      if (!barras) {
        marca.setAttribute("cx", x(i)); marca.setAttribute("cy", y(op.puntos[i][1]));
        guia.setAttribute("visibility", "visible"); marca.setAttribute("visibility", "visible");
      }
      globo.ver(e, op.puntos[i][0], nf(op.puntos[i][1], op.dec) + u);
    };
    svg.onpointerleave = () => {
      guia.setAttribute("visibility", "hidden"); marca.setAttribute("visibility", "hidden"); globo.ocultar();
    };
  };
  dibujar();
  caja._obs?.disconnect();
  caja._obs = new ResizeObserver(dibujar);
  caja._obs.observe(lienzo);
}

/* Mapa del Perú con los distritos de datos/distritos.json. op: color(distrito, clave) → relleno; clave(distrito) → grupo al
   que pertenece (si falta, su departamento); elegida; globo(clave, distrito) → [detalle, título]; alElegir(clave, distrito);
   marcas(x, y) → SVG que va encima, con las funciones que pasan de longitud y latitud a la pantalla; alMarcar(marca);
   zona: código de un departamento, para mostrar solo ese. */
const _limites = new Map();
const trazo = d => {
  if (!d.trazo) {
    d.trazo = new Path2D();
    for (const a of d.anillos) { a.forEach(([la, lo], i) => i ? d.trazo.lineTo(lo, la) : d.trazo.moveTo(lo, la)); d.trazo.closePath(); }
  }
  return d.trazo;
};

async function mapaPeru(caja, op) {
  const turno = caja._turno = {}, todos = await cargarDistritos().catch(() => null), ds = op.zona ? todos?.filter(d => d.ubigeo.startsWith(op.zona)) : todos;
  const W = caja.clientWidth, H = caja.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
  if (!ds || caja._turno !== turno || W < 60 || H < 60) return;
  const clave = op.clave || (d => d.ubigeo.slice(0, 2));
  const [sur, oeste, norte, este] = op.zona ? ds.reduce((c, { caja: a }) => [Math.min(c[0], a[0]), Math.min(c[1], a[1]), Math.max(c[2], a[2]), Math.max(c[3], a[3])], [90, 180, -90, -180]) : [-18.425, -81.4, .075, -68.6];
  const lo = (oeste + este) / 2, la = (sur + norte) / 2;
  const achata = .987, k = .98 * Math.min(W / ((este - oeste) * achata), H / (norte - sur));  // píxeles por grado
  const x = lon => W / 2 + (lon - lo) * k * achata, y = lat => H / 2 - (lat - la) * k;
  const lienzo = () => {
    const c = Object.assign(document.createElement("canvas"), { width: W * dpr, height: H * dpr, className: "peru" }), g = c.getContext("2d");
    g.setTransform(k * achata * dpr, 0, 0, -k * dpr, x(0) * dpr, y(0) * dpr);
    g.lineJoin = "round";
    return [c, g];
  };
  const grupos = new Map();
  for (const d of ds) { const c = clave(d); if (!grupos.has(c)) grupos.set(c, []); grupos.get(c).push(d); }
  const contorno = (grupo, color, ancho) => {  // solo el borde exterior: se dibuja grueso y se borra lo de adentro
    const [c, g] = lienzo(), l = grupos.get(grupo) || [];
    g.strokeStyle = color; g.lineWidth = 2 * ancho / k;
    for (const d of l) g.stroke(trazo(d));
    g.globalCompositeOperation = "destination-out"; g.lineWidth = .8 / k;
    for (const d of l) { g.fill(trazo(d), "evenodd"); g.stroke(trazo(d)); }
    return c;
  };
  const encimar = (destino, c) => { destino.save(); destino.setTransform(1, 0, 0, 1, 0, 0); destino.drawImage(c, 0, 0); destino.restore(); };
  const [base, g] = lienzo(), medida = [W, H, dpr, grupos.size, op.zona].join();
  g.lineWidth = .8 / k;
  for (const d of ds) { g.fillStyle = g.strokeStyle = op.color(d, clave(d)); g.fill(trazo(d), "evenodd"); g.stroke(trazo(d)); }
  if (!_limites.has(medida)) {
    const [c, l] = lienzo();
    for (const grupo of grupos.keys()) encimar(l, contorno(grupo, "#fff", .6));
    if (_limites.size > 8) _limites.clear();
    _limites.set(medida, c);
  }
  encimar(g, _limites.get(medida));
  const [resalte, r] = lienzo();
  let sobre = null;
  const resaltar = () => {
    r.save(); r.setTransform(1, 0, 0, 1, 0, 0); r.clearRect(0, 0, W * dpr, H * dpr); r.restore();
    for (const grupo of new Set([op.elegida, sobre])) if (grupo) encimar(r, contorno(grupo, "#191919", grupo === op.elegida ? 2 : 1.4));
  };
  resaltar();
  caja.replaceChildren(base, resalte);
  if (op.marcas) caja.insertAdjacentHTML("beforeend", `<svg viewBox="0 0 ${W} ${H}" class="peru">${op.marcas(x, y)}</svg>`);
  const cual = e => {
    const c = caja.getBoundingClientRect();
    return distritoDe((H / 2 - (e.clientY - c.top)) / k + la, (e.clientX - c.left - W / 2) / (k * achata) + lo, ds);
  };
  caja.onpointermove = e => {
    const marca = e.target.closest("[data-titulo]"), d = marca ? null : cual(e), grupo = d ? clave(d) : null;
    if (grupo !== sobre) { sobre = grupo; resaltar(); }
    caja.style.cursor = marca || d && op.alElegir ? "pointer" : "";
    if (marca) globo.ver(e, marca.dataset.detalle, marca.dataset.titulo);
    else if (d) globo.ver(e, ...op.globo(grupo, d));
    else globo.ocultar();
  };
  caja.onpointerleave = () => { sobre = null; resaltar(); globo.ocultar(); };
  caja.onclick = e => {
    const marca = e.target.closest("[data-titulo]"), d = !marca && cual(e);
    if (marca) op.alMarcar?.(marca); else if (d) op.alElegir?.(clave(d), d);
  };
}
