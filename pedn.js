/* Vínculo de cada pestaña con el Plan Estratégico de Desarrollo Nacional (PEDN) al 2050.
   Los objetivos están copiados del anexo del D. S. N.° 103-2023-PCM. Las temáticas y los nombres de los indicadores son los de
   «Perú 2050 en Cifras», de CEPLAN, al 29/12/2026. Las metas no se copian porque CEPLAN las modifica por resolución: se enlazan.
   La relación entre pestaña y objetivo la propone este tablero. Para cambiarla basta con editar VINCULOS. */
"use strict";

const PEDN = {
  norma: "https://busquedas.elperuano.pe/dispositivo/NL/2215042-3",
  cifras: "https://indpedn2050.ceplan.gob.pe/",
  on: {  // nombre corto, enunciado, página en el portal del PEDN
    1: ["Desarrollo de las personas",
      "Alcanzar el pleno desarrollo de las capacidades de las personas, sin dejar a nadie atrás.",
      "https://peru2050.ceplan.gob.pe/on-1-desarrollo-de-las-personas/"],
    2: ["Territorio sostenible",
      "Gestionar el territorio de manera sostenible a fin de prevenir y reducir los riesgos y amenazas que afectan a las personas y sus medios de vida, con el uso intensivo del conocimiento y las comunicaciones, reconociendo la diversidad geográfica y cultural, en un contexto de cambio climático.",
      "https://peru2050.ceplan.gob.pe/on-2-territorio-sostenible/"],
    3: ["Competitividad e innovación",
      "Elevar los niveles de competitividad y productividad con empleo decente y en base al aprovechamiento sostenible de los recursos, el capital humano, el uso intensivo de la ciencia y tecnología, y la transformación digital del país.",
      "https://peru2050.ceplan.gob.pe/on-3-competitividad-e-innovacion/"],
    4: ["Democracia y paz",
      "Garantizar una sociedad justa, democrática, pacífica y un Estado efectivo al servicio de las personas, en base al diálogo, la concertación nacional y el fortalecimiento de las instituciones.",
      "https://peru2050.ceplan.gob.pe/on-4-democracia-y-paz/"]
  },
  oe: {  // temática, enunciado
    "1.2": ["Salud",
      "Reducir los niveles de mortalidad y morbilidad garantizando el acceso universal a la salud de la población, con énfasis en los grupos más vulnerables y que las personas adopten hábitos y estilos de vida saludables, impulsando la salud digital."],
    "2.2": ["Gestión del Riesgo de Desastres",
      "Reducir la vulnerabilidad ante el riesgo de desastres, con énfasis en poblaciones vulnerables, en base a la comprensión del riesgo, la mejora del uso y ocupación del territorio y la atención y recuperación ante emergencias y desastres, en beneficio de la población y sus medios de vida."],
    "2.4": ["Diversidad biológica",
      "Asegurar la sostenibilidad de los servicios ecosistémicos, mediante la gestión integrada de los recursos naturales y de los ecosistemas."],
    "2.5": ["Recursos hídricos",
      "Garantizar la disponibilidad, calidad y sostenibilidad de los recursos hídricos en el país, mediante una gestión sostenible y eficiente, en un contexto de estrés hídrico."],
    "2.6": ["Calidad ambiental",
      "Asegurar elevados niveles de calidad ambiental en el país, mediante una gestión adecuada de residuos sólidos, suelo, aire y aguas residuales, así como un estricto control y gobernanza ambiental."],
    "2.7": ["Cambio climático",
      "Aumentar la resiliencia y adaptación de la población y sus medios de vida ante el cambio climático con énfasis en el tránsito hacia una economía baja en carbono y el monitoreo inteligente de fenómenos geológicos, hidroclimáticos y glaciológicos y la planificación."],
    "3.1": ["Fundamentos macroeconómicos",
      "Mantener la estabilidad macroeconómica del país como resultado de una política fiscal prudente y una política monetaria autónoma y predecible."],
    "3.3": ["Sectores productivos",
      "Elevar los niveles de competitividad y productividad de los sectores económicos, en base a la diversificación productiva, generación de valor agregado y la innovación tecnológica dentro de todos los sectores productivos, en el marco de una economía verde y baja en carbono y con el aprovechamiento de las tecnologías emergentes."],
    "3.6": ["Infraestructura nacional",
      "Elevar la conectividad del país en todos los ámbitos económicos y sociales, a través de una infraestructura moderna, sostenible, resiliente y de calidad, con énfasis en el uso y aprovechamiento de las tecnologías digitales en todas las personas, así como la conectividad de las zonas rurales y de frontera."],
    "4.5": ["Efectividad de la Gestión Pública",
      "Garantizar intervenciones públicas de calidad que respondan de manera oportuna a las necesidades y expectativas de las personas, tomando en cuenta la heterogeneidad territorial, social, económica, cultural e intergeneracional del país, con énfasis en el fortalecimiento de la cultura de integridad y de lucha contra la corrupción, y la transformación digital."]
  }
};

const PERDIDAS = "Porcentaje de pérdidas económicas directas atribuidas a las emergencias y desastres en relación con el producto interno bruto (PIB)";
const VIGILANCIA = "Porcentaje de distritos con vigilancia meteorológica, hidrológica, agrometeorológica y climática de nivel adecuado (AE 2.7.1)";

/* Por pestaña: [objetivo, qué aporta la pestaña, qué mide el plan]. El primero es el principal, y es el que se usa para
   las señales del resumen. "1" o "3" a secas es un indicador del propio objetivo nacional. */
const VINCULOS = {
  avisos: [
    ["2.2", "Qué departamentos y distritos están en peligro por lluvias y quebradas, y qué ríos están en aviso.", PERDIDAS],
    ["2.7", "Los avisos meteorológicos e hidrológicos de SENAMHI.", VIGILANCIA]],
  mapa: [
    ["2.2", "Los peligros de cada distrito: lluvias, quebradas, inundaciones, sismos y focos de calor.",
      "Porcentaje de entidades que han desarrollado informes técnicos y/o estudios orientados a la determinación de las condiciones de riesgo (AE 2.2.1)"],
    ["2.7", "Los escenarios climáticos de SENAMHI al 2030 y al 2050.",
      "Porcentaje de medidas de adaptación al cambio climático en marco de las NDC implementadas en el país"]],
  nino: [
    ["2.7", "La temperatura del mar, los índices de El Niño y el pronóstico trimestral de lluvias.", VIGILANCIA],
    ["2.2", "La alerta de El Niño. El plan toma 2017, un año con El Niño, como punto de partida de las pérdidas por desastres.", PERDIDAS]],
  sismos: [
    ["2.2", "Los sismos, la alerta de los volcanes y los boletines de tsunami.",
      "Porcentaje de viviendas en zonas de muy alta exposición a Sismos y Tsunamis (AE 2.2.2)"],
    ["2.7", "La vigilancia sísmica y volcánica del IGP.",
      "Promedio de índice global de vigilancia de distritos expuestos a sismos y volcanes (AE 2.7.1)"]],
  economia: [
    ["3.1", "La inflación de Lima a 12 meses, que es el mismo indicador del plan, junto con el dólar y la tasa de referencia.",
      "Tasa de variación porcentual del IPC de Lima Metropolitana a 12 meses"],
    ["3.3", "Las exportaciones y el precio del cobre.", "Cociente de exportaciones de bienes entre el PBI (AE 3.3.14)"],
    ["3", "El crecimiento del PBI y su proyección.", "PBI real (a millones de soles del 2007)"]],
  sociedad: [
    ["1", "La pobreza monetaria, que es el mismo indicador del plan.",
      "Incidencia de la pobreza monetaria total (Porcentaje de la población en situación de pobreza monetaria)"],
    ["1.2", "La esperanza de vida. Aquí es la del Banco Mundial y el plan usa la del INEI, por lo que las cifras difieren algo.", "Esperanza de vida al nacer"],
    ["3.6", "Los usuarios de internet. Aquí son los del Banco Mundial y el plan usa los del INEI, por lo que las cifras difieren algo.",
      "Porcentaje de la población de 6 y más años de edad que usa Internet (AE 3.6.1)"]],
  noticias: {
    "Salud": [["1.2", "Titulares de salud, sobre todo de MINSA, OPS y OMS."]],
    "Riesgos y clima": [["2.2", "Titulares sobre emergencias y prevención de desastres, sobre todo de INDECI, IGP y ReliefWeb."],
      ["2.7", "Titulares sobre lluvias y El Niño, sobre todo de SENAMHI."]],
    "Ambiente y agro": [["2.4", "Titulares sobre bosques y biodiversidad, sobre todo de MINAM."], ["2.5", "Titulares sobre el agua, sobre todo de ANA."],
      ["2.6", "Titulares sobre contaminación y residuos, sobre todo de MINAM."], ["3.3", "Titulares sobre agricultura, sobre todo de MIDAGRI."]],
    "Economía": [["3.1", "Titulares sobre presupuesto, deuda y precios, sobre todo de MEF."],
      ["3.3", "Titulares sobre producción, exportaciones e inversión, sobre todo de MEF, MIDAGRI e INEI."]],
    "Estado y planeamiento": [["4.5", "Titulares sobre planeamiento y estadísticas del Estado, sobre todo de CEPLAN e INEI."]]
  }
};

const NOTAS_PEDN = {
  sociedad: "La fecundidad, la población de 65 años a más y la población urbana son contexto: el plan no tiene un indicador para ellas."
};
