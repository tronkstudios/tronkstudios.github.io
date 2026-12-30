"use strict";

/* TronkStudios · js/projects.js
   Tarjetas de proyectos y sus imágenes.
   Se carga como script clásico (ver docs/adr/0002). */

/* =========================================================
   PROYECTOS
   ========================================================= */

/*
 * Datos de los juegos en desarrollo. Para añadir otro juego:
 * copia el bloque de "z-tronks", cambia los datos y pon
 * data-project="su-id" en su tarjeta del index.html.
 *
 * - genre: géneros, separados por « · ».
 * - platforms: lista de plataformas. Vacía ([]) = «Por confirmar».
 * - status: fase del desarrollo. Una de las de PROJECT_STATUSES.
 * - roblox: { placeId: "123456" } para enseñar datos en directo
 *   (jugadores, visitas, favoritos...). El placeId es el número de
 *   la dirección del juego: roblox.com/games/NÚMERO/nombre.
 *   Vacío ("") = todavía no está publicado y no sale nada.
 * - stores: dónde comprarlo o añadirlo a deseados, por ejemplo
 *   [{ label: "Steam", url: "https://store.steampowered.com/app/..." }].
 *   Vacía ([]) = no sale ningún botón.
 * - gallery: capturas o arte conceptual EXTRA (la imagen principal
 *   ya sale la primera). Sube las imágenes a img/juegos/ y añade
 *   { src: "img/juegos/...", caption: "Qué se ve" }.
 */
const PROJECTS = {
  "z-tronks": {
    section: "desarrollo",
    title: "Z Tronks",
    image: "img/juegos/z-tronks.webp",
    category: "Roblox",
    genre: "Acción · Supervivencia · Cooperativo",
    platforms: ["Roblox"],
    // Cuando Z Tronks esté publicado, pon aquí su placeId
    roblox: { placeId: "" },
    status: "development",
    people: 5,
    // ID del vídeo de YouTube del tráiler (lo que va después de youtu.be/).
    // Déjalo vacío ("") si un juego no tiene tráiler.
    trailer: "VrHyQbwUtrY",
    // Año, mes (1-12), día
    release: [2027, 1, 4],
    stores: [],
    gallery: [],
    description: [
      "Z Tronks es un juego de acción y supervivencia ambientado en un mundo devastado por un apocalipsis zombi. Los jugadores deberán explorar una ciudad abandonada, enfrentarse a diferentes tipos de zombis, completar misiones y conseguir experiencia y recursos para mejorar a su personaje.",
      "Cada jugador podrá elegir entre distintas clases, como Gunner, Warrior, Rogue y Medic, cada una con sus propias armas, habilidades y estilos de combate. A medida que avances, podrás desbloquear nuevas habilidades, conseguir mejor equipamiento y enfrentarte a enemigos cada vez más peligrosos.",
      "Forma un equipo con tus amigos, sobrevive al apocalipsis y conviértete en uno de los supervivientes más poderosos de Z Tronks."
    ]
  }
};


/*
 * Juegos que han cambiado de nombre. Conservan su identificador para no perder
 * las listas de deseados, los avisos ni los enlaces ya compartidos.
 * - oldTitle: mientras la base de datos siga con ese nombre, la web enseña la
 *   ficha de este archivo. Al abrir «Juegos» en el panel, la fila se actualiza.
 * - slug: lo que sale en la dirección de la ficha (?proyecto=ferundra).
 */
const RENAMED_PROJECTS = {
  "the-sundered-sky": { oldTitle: "The Sundered Sky", slug: "ferundra" }
};

/* Nuevos juegos de la web hasta que el equipo los registre en el panel. */
const STUDIO_PROJECTS = {
  "the-sundered-sky": {
    section: "desarrollo",
    title: "Ferundra",
    image: "img/juegos/ferundra.webp",
    imageAlt: "Ferundra - RPG de aventuras en un mundo de cubos que nunca se acaba",
    category: "Juego",
    genre: "RPG · Aventura · Fantasía",
    platforms: ["PC"],
    status: "development",
    people: 1,
    // null = todavía no tiene fecha de lanzamiento
    release: null,
    description: [
      "Ferundra es un RPG de fantasía y aventuras en un mundo hecho de cubos que late de verdad. Bajo la tierra hay un corazón, y cada latido es un día: sale el sol, crecen los bosques y despiertan las criaturas. Hasta que Orbael se lo arrancó y se lo metió en el pecho. Ahora solo amanece para quien le obedece.",
      "Tu aldea se negó, y a la mañana siguiente no salió el sol. Recorre, solo o con tus amigos, un mundo continuo y casi infinito que es distinto en cada partida. Piérdete en selvas de árboles gigantes, cruza tierras que no se parecen a nada que conozcas, busca refugio en pueblos y ciudades y baja a mazmorras que guardan algo más que monstruos. Consigue armas y armaduras, fabrica tu equipo, doma criaturas y aprende a pelear, porque aquí gana quien mejor lucha.",
      "Siete colosos guardan las siete venas del corazón. Libéralas en el orden que quieras, devuelve el día a cada región y prepárate para plantarte ante Orbael. Dice que sin él no amanecerá. Demuéstrale que se equivoca."
    ]
  },
  "the-fog": {
    section: "desarrollo",
    title: "THE FOG",
    image: "img/juegos/the-fog.webp?v=2",
    imageAlt: "Portada de THE FOG",
    category: "Juego",
    genre: "Terror psicológico · Primera persona",
    platforms: [],
    status: "development",
    release: null,
    description: [
      "THE FOG es un juego de terror psicológico en primera persona ambientado en Valdara, un pueblo minero de la montaña leonesa, en noviembre de 1987. Eres Daniel, el vigilante de una torre forestal en el monte. Una tarde, una explosión en la mina sacude el valle. Esa misma noche baja la niebla, y ya no se va.",
      "Cada día tendrás que decidir a quién abres la puerta, qué haces con la poca gasolina que queda y qué escribes en el parte cuando nadie contesta por la radio. Baja al pueblo en la vieja furgoneta, habla con los vecinos que siguen allí y vigila el monte desde la cabaña. Mira por la ventana: lo que ves cambia hora a hora, y lo que aparece se queda. Ninguna partida es igual a otra, y todo lo que decides tiene un eco días después.",
      "En Valdara algo se está llevando a la gente hacia la mina. Los infectados no son monstruos: son tus vecinos. Te hablan y se acuerdan de ti, y solo una cojera o una mirada que dura demasiado los delata. Descubre qué pasó en la mina en el 79, qué escondía tu abuelo y quién sigue llamando dos veces a la puerta. Un terror que no se basa en sustos, sino en la niebla, el silencio y lo que casi está bien."
    ]
  },
  "tronk-rumble": {
    section: "desarrollo",
    title: "Tronk Rumble",
    image: "img/juegos/tronk-rumble.webp?v=2",
    imageAlt: "Portada de Tronk Rumble",
    category: "Juego",
    genre: "Lucha · Acción en arena",
    platforms: ["Navegador"],
    status: "development",
    release: null,
    description: [
      "Reúne a tus amigos y salta a la arena. Hasta ocho jugadores se enfrentan a la vez en un juego de lucha en 3D con estética de dibujos animados, golpes exagerados y peleas que pueden dar la vuelta en un instante.",
      "La acción pasa de plataformas industriales rodeadas de metal a muelles nocturnos iluminados por faroles. Cuando la arena se llena, el caos se contagia de un extremo al otro y hasta la partida más tranquila puede acabar en una revancha.",
      "Prueba distintos modos de juego, enfréntate a la IA o monta una sala privada para descubrir quién manda entre tus amigos."
    ]
  }
};

Object.assign(PROJECTS, STUDIO_PROJECTS);

/* Fases del desarrollo y su texto. */
const PROJECT_STATUSES = {
  concept: { label: "Idea" },
  development: { label: "En desarrollo" },
  alpha: { label: "Alfa" },
  beta: { label: "Beta" },
  released: { label: "Disponible" }
};

function hasOldTitle(id, title) {
  const renamed = RENAMED_PROJECTS[id];
  return Boolean(renamed) && title.trim().toLowerCase() === renamed.oldTitle.toLowerCase();
}

// El nombre de ahora, aunque la base de datos conserve el anterior
function currentTitle(id, title) {
  return hasOldTitle(id, title) ? STUDIO_PROJECTS[id].title : title;
}

function projectStatus(project) {
  return PROJECT_STATUSES[project.status] || PROJECT_STATUSES.development;
}

function projectPlatforms(project) {
  return project.platforms && project.platforms.length
    ? project.platforms.join(", ")
    : "Por confirmar";
}

function formatReleaseDate([year, month, day]) {
  return new Date(year, month - 1, day).toLocaleDateString(currentLocale(), {
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

function daysUntil([year, month, day]) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(year, month - 1, day);
  return Math.round((target - today) / 86400000);
}

function openProjectModal(id) {
  const project = PROJECTS[id];
  const modal = document.getElementById("project-modal");

  if (!project || !modal) {
    return;
  }

  // Sin fecha: se muestra "Sin fecha todavía" y no hay cuenta atrás.
  const hasRelease = Array.isArray(project.release);
  const days = hasRelease ? daysUntil(project.release) : null;

  let countdown;

  if (!hasRelease) {
    countdown = "";
  } else if (days > 1) {
    countdown = `¡Faltan ${days} días!`;
  } else if (days === 1) {
    countdown = "¡Sale mañana!";
  } else if (days === 0) {
    countdown = "¡Sale hoy!";
  } else {
    countdown = "¡Ya disponible!";
  }

  const status = projectStatus(project);

  modal.querySelector("#project-modal-title").textContent = project.title;
  modal.querySelector("#project-modal-badge").textContent = status.label;
  modal.querySelector("#project-modal-genre").textContent = project.genre || "Por confirmar";
  modal.querySelector("#project-modal-platforms").textContent = projectPlatforms(project);
  modal.querySelector("#project-modal-status").textContent = status.label;

  modal.querySelector("#project-modal-category").textContent = project.category;
  modal.querySelector("#project-modal-people").textContent = project.people
    ? `${project.people} ${project.people === 1 ? "persona" : "personas"}`
    : "Por confirmar";
  modal.querySelector("#project-modal-release").textContent = hasRelease
    ? formatReleaseDate(project.release)
    : "Sin fecha todavía";

  const countdownElement = modal.querySelector("#project-modal-countdown");
  countdownElement.textContent = countdown;
  countdownElement.hidden = !countdown;

  const description = modal.querySelector("#project-modal-description");
  description.innerHTML = "";

  project.description.forEach((paragraph) => {
    const p = document.createElement("p");
    p.textContent = paragraph;
    description.appendChild(p);
  });

  renderProjectGallery(modal, project);
  renderProjectStores(modal, project);

  modal.dataset.project = id;
  modal.querySelector("#project-copy-status").textContent = "";
  modal.querySelector("#project-copy-url").hidden = true;

  if (typeof renderWishlistButtons === "function") {
    renderWishlistButtons(id);
  }

  if (typeof renderProjectRoblox === "function") {
    renderProjectRoblox(id);
  }

  // El tráiler va SIEMPRE al final de la descripción.
  // Si el juego aún no tiene, se avisa de que no hay tráiler.
  description.appendChild(createTrailer(project));

  openModal(modal);
}

/* =========================================================
   CAPTURAS DE LA FICHA
   La imagen principal va primero; al pulsar una miniatura se
   ve en grande arriba. Si el juego aún no tiene capturas, se
   añade un hueco de «Próximamente».
   ========================================================= */

function renderProjectGallery(modal, project) {
  const gallery = modal.querySelector("#project-modal-gallery");
  const mainImage = modal.querySelector("#project-modal-image");
  const caption = modal.querySelector("#project-modal-caption");

  if (!gallery || !mainImage) {
    return;
  }

  const images = [
    { src: project.image, caption: "Arte principal" },
    ...(project.gallery || [])
  ];

  gallery.innerHTML = "";

  function show(index) {
    mainImage.src = images[index].src;
    mainImage.alt = `${project.title}: ${images[index].caption}`;

    if (caption) {
      caption.textContent = images[index].caption;
    }

    gallery.querySelectorAll(".project-thumb").forEach((thumb, i) => {
      thumb.setAttribute("aria-pressed", String(i === index));
    });
  }

  images.forEach((item, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "project-thumb";
    button.setAttribute("aria-label", `Ver ${item.caption}`);

    const img = document.createElement("img");
    img.src = item.src;
    img.alt = "";
    img.loading = "lazy";

    button.appendChild(img);
    button.addEventListener("click", () => show(index));
    gallery.appendChild(button);
  });

  if (!project.gallery || project.gallery.length === 0) {
    const soon = document.createElement("div");
    soon.className = "project-thumb project-thumb-soon";
    setIconText(soon, "camera", "Más capturas pronto");
    gallery.appendChild(soon);
  }

  show(0);
}

/* =========================================================
   TIENDAS: botones «Comprar en Steam», «Ver en Roblox»...
   Solo salen si el juego tiene alguna en «stores».
   ========================================================= */

function renderProjectStores(modal, project) {
  const box = modal.querySelector("#project-stores");

  if (!box) {
    return;
  }

  box.innerHTML = "";

  (project.stores || []).forEach((store) => {
    const link = document.createElement("a");
    link.className = "primary-button store-button";
    link.href = store.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    setIconText(link, "cart", store.label);
    link.setAttribute("aria-label", `${store.label} (se abre en otra pestaña)`);
    box.appendChild(link);
  });

  box.hidden = !box.children.length;
}

/* =========================================================
   TRÁILER DE YOUTUBE DENTRO DE LA FICHA
   Se usa youtube-nocookie.com (no guarda cookies hasta que se
   reproduce). El reproductor de YouTube ya trae volumen y
   pantalla completa; "allowfullscreen" es lo que permite
   ponerlo en grande. Este dominio está permitido en la CSP
   (frame-src) de index.html.
   ========================================================= */

/* Crea el <iframe> del tráiler (se usa en la ficha y en la tarjeta). */
function createTrailerFrame(project) {
  const frame = document.createElement("div");
  frame.className = "video-frame";

  const iframe = document.createElement("iframe");
  iframe.src =
    `https://www.youtube-nocookie.com/embed/${encodeURIComponent(project.trailer)}?rel=0`;
  iframe.title = `Tráiler de ${project.title}`;
  iframe.loading = "lazy";
  iframe.referrerPolicy = "strict-origin-when-cross-origin";
  iframe.allow = "encrypted-media; picture-in-picture; fullscreen";
  iframe.allowFullscreen = true;

  frame.appendChild(iframe);
  return frame;
}

function createTrailer(project) {
  const wrapper = document.createElement("section");
  wrapper.className = "project-trailer";
  wrapper.setAttribute("aria-labelledby", "project-trailer-title");

  const title = document.createElement("h3");
  title.id = "project-trailer-title";
  title.className = "project-trailer-title";
  title.textContent = "Ver Trailer";

  const frame = project.trailer
    ? createTrailerFrame(project)
    : createNoTrailerFrame();
  frame.classList.add("project-trailer-frame");
  wrapper.append(title, frame);

  return wrapper;
}

/* Recuadro que sustituye al vídeo cuando un juego no tiene tráiler. */
function createNoTrailerFrame() {
  const frame = document.createElement("div");
  frame.className = "video-frame trailer-unavailable";

  const icon = document.createElement("span");
  icon.className = "trailer-unavailable-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.appendChild(makeIcon("film"));

  const text = document.createElement("p");
  text.textContent = "No hay tráiler disponible todavía";

  frame.append(icon, text);
  return frame;
}

/*
 * Al cerrar la ficha (con la ×, con Escape o pulsando fuera)
 * se quita el vídeo, para que el tráiler no siga sonando
 * con la ventana cerrada.
 */
function stopTrailerWhenModalCloses() {
  const modal = document.getElementById("project-modal");

  if (!modal) {
    return;
  }

  new MutationObserver(() => {
    if (modal.classList.contains("hidden")) {
      modal
        .querySelectorAll(".project-trailer")
        .forEach((trailer) => trailer.remove());
    }
  }).observe(modal, { attributes: true, attributeFilter: ["class"] });
}

/*
 * Tráiler también en la TARJETA del juego (sección "Juegos en
 * desarrollo"), debajo de la categoría y con "Ver trailer" encima.
 * La tarjeta entera abre la ficha al pulsarla, así que los clics
 * y teclas dentro del bloque del tráiler NO se pasan a la tarjeta:
 * pulsar "Ver trailer" no abre la ficha por error.
 */
function addCardTrailer(card, project) {
  const wrapper = document.createElement("div");
  wrapper.className = "card-trailer";

  // En el móvil el tráiler va plegado: se abre al pulsar el título
  const title = document.createElement("button");
  title.type = "button";
  title.className = "card-trailer-title";
  title.textContent = "Ver tráiler";
  title.setAttribute("aria-expanded", "false");
  title.addEventListener("click", () => {
    const open = wrapper.classList.toggle("is-open");
    title.setAttribute("aria-expanded", String(open));
  });

  wrapper.append(
    title,
    project.trailer ? createTrailerFrame(project) : createNoTrailerFrame()
  );

  ["click", "keydown"].forEach((type) => {
    wrapper.addEventListener(type, (event) => event.stopPropagation());
  });

  card.appendChild(wrapper);
}

/*
 * Datos rápidos en la TARJETA: género, plataformas y fase,
 * y un aviso de que al pulsar se abre la ficha completa.
 */
function addCardMeta(card, project) {
  const meta = document.createElement("ul");
  meta.className = "card-meta";

  [
    ["tag", project.genre || "Por confirmar"],
    ["monitor", projectPlatforms(project)],
    ["wrench", projectStatus(project).label]
  ].forEach(([name, text]) => {
    const item = document.createElement("li");
    setIconText(item, name, text);
    meta.appendChild(item);
  });

  const more = document.createElement("p");
  more.className = "card-more";
  more.replaceChildren(document.createTextNode("Ver ficha completa "), makeIcon("arrow-right"));

  card.append(meta, more);
}

function bindProjectCard(card) {
  const id = card.dataset.project;

  // Con tráiler se muestra el vídeo; sin tráiler, el aviso.
  if (PROJECTS[id]) {
    addCardMeta(card, PROJECTS[id]);
    addCardTrailer(card, PROJECTS[id]);
  }

  card.addEventListener("click", () => openProjectModal(id));

  card.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openProjectModal(id);
    }
  });
}

async function copyProjectLink() {
  const modal = document.getElementById("project-modal");
  const projectId = modal.dataset.project;
  const project = PROJECTS[projectId];
  const status = modal.querySelector("#project-copy-status");
  const field = modal.querySelector("#project-copy-url");
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set("proyecto", RENAMED_PROJECTS[projectId]?.slug || projectId);
  url.hash = project.section === "juegos" ? "juegos" : "desarrollo";

  try {
    await navigator.clipboard.writeText(url.href);
  } catch {
    if (modal.dataset.project !== projectId || modal.classList.contains("hidden")) {
      return;
    }
    status.textContent = t("Selecciona y copia este enlace.");
    field.value = url.href;
    field.hidden = false;
    field.focus();
    field.select();
    return;
  }

  if (modal.dataset.project === projectId && !modal.classList.contains("hidden")) {
    field.hidden = true;
    status.textContent = t("Enlace copiado.");
  }
}

async function initializeProjects() {
  stopTrailerWhenModalCloses();
  document.getElementById("project-copy-link").addEventListener("click", copyProjectLink);

  document.querySelectorAll(".dev-card[data-project]").forEach(bindProjectCard);

  // Espera al catálogo para abrir también las fichas creadas por el equipo.
  await loadProjectsFromDb();

  const name = new URLSearchParams(location.search).get("proyecto");
  const projectId = Object.keys(RENAMED_PROJECTS).find((id) => RENAMED_PROJECTS[id].slug === name) || name;
  if (projectId && Object.hasOwn(PROJECTS, projectId) && !document.querySelector(".modal:not(.hidden)")) {
    openProjectModal(projectId);
    document.querySelector("#project-modal .modal-close")?.focus({ preventScroll: true });
  }
}

/* =========================================================
   JUEGOS EDITABLES DESDE EL PANEL DEL EQUIPO
   Si existe la tabla «projects» y tiene juegos, sustituyen a los
   de arriba. Si no, la web sigue con los que vienen escritos aquí.
   ========================================================= */

const PROJECT_MEDIA_BUCKET = "project-media";

// Las imágenes subidas desde el panel van a Storage; las de img/ se quedan
function projectMediaUrl(path) {
  // Las capturas de img/juegos/ son WebP (las filas antiguas aún dicen .png)
  if (path && /^img\/juegos\/[a-z0-9-]+\.png$/.test(path)) {
    return path.replace(/\.png$/, ".webp");
  }
  if (!path || /^(https?:|data:|img\/)/.test(path)) {
    return path || "";
  }

  return supabaseClient.storage.from(PROJECT_MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
}

function projectFromRow(row, previous) {
  const image = projectMediaUrl(row.image);

  return {
    title: row.title,
    section: row.section || "desarrollo",
    image: previous?.image?.split("?")[0] === image ? previous.image : image,
    imageAlt: row.image_alt || row.title,
    category: row.category || "Juego",
    genre: row.genre || "",
    platforms: Array.isArray(row.platforms) ? row.platforms : [],
    roblox: { placeId: row.roblox_place_id || "" },
    status: row.status || "development",
    people: row.people || 1,
    trailer: row.trailer || "",
    // La fecha viene de «Lanzamientos» (game_releases)
    release: previous ? previous.release : null,
    stores: Array.isArray(row.stores) ? row.stores.filter((store) => store && store.label && /^https:\/\//.test(store.url || "")) : [],
    gallery: Array.isArray(row.gallery)
      ? row.gallery.filter((item) => item && item.src).map((item) => ({ src: projectMediaUrl(item.src), caption: item.caption || "" }))
      : [],
    description: String(row.description || "")
      .split(/\n\s*\n/)
      .map((paragraph) => paragraph.trim())
      .filter(Boolean)
  };
}

function projectCardElement(id, project) {
  const card = document.createElement("div");
  card.className = "card dev-card project-card";
  card.dataset.project = id;
  card.tabIndex = 0;
  card.setAttribute("role", "button");
  card.setAttribute("aria-label", `Ver detalles de ${project.title}`);

  const media = document.createElement("div");
  media.className = "dev-card-media";
  const image = document.createElement("img");
  // En la tarjeta va la miniatura (img/juegos/mini/); la grande, en la ficha
  image.src = (project.image || "img/icons/icon-512.png").replace(/^img\/juegos\/([a-z0-9-]+\.webp)(\?.*)?$/, "img/juegos/mini/$1$2");
  image.alt = project.imageAlt || project.title;
  image.loading = "lazy";
  image.decoding = "async";
  image.dataset.fallbackLabel = project.title;
  media.appendChild(image);

  const title = document.createElement("h3");
  title.textContent = project.title;

  const category = document.createElement("p");
  category.className = "dev-card-category";
  const label = document.createElement("span");
  label.textContent = "Categoría:";
  category.append(label, document.createTextNode(` ${project.category}`));

  card.append(media, title, category);
  bindProjectCard(card);
  return card;
}

function renderProjectSections() {
  const groups = { desarrollo: [], juegos: [] };

  Object.entries(PROJECTS).forEach(([id, project]) => {
    (groups[project.section] || groups.desarrollo).push([id, project]);
  });

  // En desarrollo
  const devGrid = document.querySelector("#desarrollo .cards-grid");

  if (devGrid) {
    devGrid.replaceChildren(...groups.desarrollo.map(([id, project]) => projectCardElement(id, project)));
  }

  // Nuestros juegos: si hay alguno, se cambia el «No hay nada todavía»
  const games = document.querySelector("#juegos .container");

  if (games) {
    let grid = games.querySelector(".cards-grid");

    if (!grid) {
      grid = document.createElement("div");
      grid.className = "cards-grid";
      games.querySelector(".empty-state")?.before(grid);
    }

    grid.replaceChildren(...groups.juegos.map(([id, project]) => projectCardElement(id, project)));
    grid.hidden = !groups.juegos.length;

    const empty = games.querySelector(".empty-state");

    if (empty) {
      empty.hidden = groups.juegos.length > 0;
    }
  }

  initializeCardImageFallbacks();
}

// El alta de un proyecto crea su fila de lanzamiento. Esa fila se conserva
// al borrar el proyecto y, a diferencia de una ficha oculta, es pública.
async function registeredStudioProjectIds() {
  const { data, error } = await supabaseClient
    .from("game_releases")
    .select("project_id, title")
    .in("project_id", Object.keys(STUDIO_PROJECTS));

  // Con el nombre anterior todavía no está registrado
  const rows = (data || []).filter((row) => !hasOldTitle(row.project_id, row.title));
  return { ids: new Set(rows.map((row) => row.project_id)), error };
}

async function loadProjectsFromDb() {
  if (typeof isSupabaseConfigured !== "function" || !isSupabaseConfigured()) {
    return;
  }

  const { data, error } = await supabaseClient
    .from("projects")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("title", { ascending: true });

  if (error || !data) {
    return;
  }

  const storedIds = new Set(data.map((row) => row.id));
  const pending = Object.entries(STUDIO_PROJECTS).filter(([id]) => !storedIds.has(id));
  const registered = pending.length ? (await registeredStudioProjectIds()).ids : new Set();

  // Si el catálogo aún está vacío, conserva las tarjetas del sitio.
  if (!data.length && !registered.size) {
    return;
  }

  const previous = { ...PROJECTS };
  Object.keys(PROJECTS).forEach((id) => delete PROJECTS[id]);

  data.forEach((row) => {
    if (hasOldTitle(row.id, row.title)) {
      PROJECTS[row.id] = STUDIO_PROJECTS[row.id];
    } else if (row.visible) {
      PROJECTS[row.id] = projectFromRow(row, previous[row.id]);
    }
  });

  pending.forEach(([id, project]) => {
    if (!registered.has(id)) {
      PROJECTS[id] = project;
    }
  });

  if (typeof loadReleaseDates === "function") {
    await loadReleaseDates();
  }

  renderProjectSections();

  if (typeof loadRobloxStats === "function" && robloxProjects().length) {
    loadRobloxStats();
  }
}

function escapeHtml(
  value
) {
  const div =
    document.createElement(
      "div"
    );

  div.textContent = value;

  return div.innerHTML;
}

/* =========================================================
   IMÁGENES DE TARJETAS
   ========================================================= */

/*
 * Si una imagen de tarjeta (por ejemplo antitronks.png) no
 * carga -ruta equivocada, mayúsculas/minúsculas distintas al
 * repositorio, archivo no subido, etc.- esto evita que quede
 * un hueco roto y avisa en la consola con la ruta exacta que
 * ha fallado, para poder depurarlo fácilmente.
 */

function initializeCardImageFallbacks() {
  document
    .querySelectorAll(".dev-card-media img")
    .forEach((img) => {
      // Cada imagen se prepara una sola vez (las tarjetas pueden repintarse)
      if (img.dataset.fallbackReady) {
        return;
      }

      img.dataset.fallbackReady = "1";

      // Fondo desenfocado con la misma imagen, para que las portadas
      // cuadradas no queden en un marco vacío
      img.closest(".dev-card-media")?.style.setProperty(
        "--media-image",
        `url("${img.src}")`
      );

      img.addEventListener(
        "error",
        () => {
          console.error(
            `TronkStudios: no se ha podido cargar la imagen "${img.getAttribute(
              "src"
            )}". Comprueba que el archivo existe en el repositorio, que el nombre coincide EXACTAMENTE (mayúsculas/minúsculas incluidas: GitHub Pages distingue entre "Antitronks.png" y "antitronks.png") y que la ruta es correcta.`
          );

          const fallback =
            document.createElement(
              "div"
            );

          fallback.className =
            "dev-card-media-fallback";

          setIconText(fallback, "gamepad", img.dataset
                .fallbackLabel ||
              img.alt ||
              "Imagen no disponible");

          img.replaceWith(
            fallback
          );
        },
        {
          once: true
        }
      );
    });
}
