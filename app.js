const CONFIG = {
  nombre: "Moralashes",
  whatsapp: "526612333334",
  instagram: "moraless_1111",
  ubicacion: "Terrazas del Valle, Tijuana, B.C.",
  horario: [
    "Viernes: 10:00 AM - 6:00 PM",
    "Sábado: 10:00 AM - 6:00 PM",
    "Domingo: 10:00 AM - 6:00 PM"
  ]
};

const SERVICIOS = [
  {
    nombre: "Uñas",
    texto: "Manicure y diseños para llevar en tus manos un estilo muy tuyo.",
    // Datos de prueba: reemplazar por precio y duración reales antes de publicar
    precio: "$350",
    duracion: "1 h 30 min",
    mensajeCita: "Me gustaría platicar sobre el diseño que tengo en mente y consultar disponibilidad.",
    placeholder: "Cuéntame el color, diseño o idea que tienes en mente..."
  },
  {
    nombre: "Keratina",
    texto: "Un tratamiento para ayudar a que tu cabello se sienta más suave y manejable.",
    // Datos de prueba: reemplazar por precio y duración reales antes de publicar
    precio: "$850",
    duracion: "2 h",
    mensajeCita: "Me gustaría conocer el precio y los detalles del tratamiento de keratina.",
    placeholder: "Si quieres, cuéntame qué te gustaría saber sobre el tratamiento..."
  },
  {
    nombre: "Rizado de pestañas",
    texto: "Realza tu mirada con un rizado natural para tus pestañas.",
    // Datos de prueba: reemplazar por precio y duración reales antes de publicar
    precio: "$280",
    duracion: "45 min",
    mensajeCita: "Me gustaría conocer el precio y los detalles del rizado de pestañas.",
    placeholder: "Cuéntame si tienes alguna duda o el efecto que te gustaría..."
  }
];

// Reseñas de prueba: reemplazar por reseñas reales antes de publicar
const RESENAS = [
  { texto: "Me encantó el resultado, mis uñas quedaron hermosas y duraron muchísimo.", nombre: "Ana", servicio: "Uñas" },
  { texto: "La keratina me dejó el cabello súper suave y manejable, vale totalmente la pena.", nombre: "Valeria", servicio: "Keratina" },
  { texto: "El rizado me dejó la mirada increíble, súper natural. Volveré seguro.", nombre: "Fernanda", servicio: "Rizado de pestañas" }
];

const ESMALTES = [
  { nombre: "Cereza", color: "#b3122f", texto: "#ffffff" },
  { nombre: "Chicle", color: "#f58fbd", texto: "#2b1631" },
  { nombre: "Nude", color: "#e6bfa8", texto: "#2b1631" },
  { nombre: "Lila", color: "#8e6bd1", texto: "#ffffff" },
  { nombre: "Menta", color: "#7fd1b0", texto: "#102a22" }
];

const $ = (selector) => document.querySelector(selector);

function elegirEsmalte(esmalte, boton) {
  const raiz = document.documentElement.style;

  raiz.setProperty("--accent", esmalte.color);
  raiz.setProperty("--on-accent", esmalte.texto);

  document.querySelectorAll(".esmalte").forEach((opcion) => {
    const seleccionado = opcion === boton;
    opcion.setAttribute("aria-checked", String(seleccionado));
    opcion.tabIndex = seleccionado ? 0 : -1;
  });

  $("#nombre-esmalte").textContent = esmalte.nombre;
}

function pintarEsmaltes() {
  if (!$("#esmaltes") || !$("#nombre-esmalte")) return;
  ESMALTES.forEach((esmalte, indice) => {
    const boton = document.createElement("button");

    boton.type = "button";
    boton.className = "esmalte";
    boton.setAttribute("role", "radio");
    boton.setAttribute("aria-label", esmalte.nombre);
    boton.setAttribute("aria-checked", "false");
    boton.tabIndex = -1;
    boton.style.background = esmalte.color;
    boton.addEventListener("click", () => elegirEsmalte(esmalte, boton));
    boton.addEventListener("keydown", (evento) => {
      if (!["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(evento.key)) {
        return;
      }

      evento.preventDefault();
      const avance = evento.key === "ArrowRight" || evento.key === "ArrowDown" ? 1 : -1;
      const siguienteIndice = (indice + avance + ESMALTES.length) % ESMALTES.length;
      const siguienteBoton = $("#esmaltes").children[siguienteIndice];
      siguienteBoton.focus();
      siguienteBoton.click();
    });

    $("#esmaltes").appendChild(boton);

    if (indice === 1) {
      elegirEsmalte(esmalte, boton);
    }
  });
}

function pintarServicios() {
  const lista = $("#lista-servicios");
  const selector = $("#servicio");
  if (lista) {
    lista.innerHTML = SERVICIOS.map(
      (servicio, indice) => {
        const meta = [servicio.precio, servicio.duracion].filter(Boolean).join(" · ");
        return `
      <article class="servicio">
        <div><span class="servicio-numero">0${indice + 1}</span><h3>${servicio.nombre}</h3></div>
        <p>${servicio.texto}</p>
        ${meta ? `<p class="servicio-meta"><strong>${meta}</strong></p>` : ""}
        <a href="panel.html?servicio=${encodeURIComponent(servicio.nombre)}" data-servicio="${servicio.nombre}">Pedir cita</a>
      </article>
    `;
      }
    ).join("");
  }
  if (!selector) return;
  selector.innerHTML = SERVICIOS.map(
    (servicio) => `<option value="${servicio.nombre}">${servicio.nombre}</option>`
  ).join("");

  const actualizarPlaceholder = () => {
    const notas = $("#notas");
    const servicio = SERVICIOS.find((opcion) => opcion.nombre === selector.value);
    if (notas && servicio) notas.placeholder = servicio.placeholder;
  };

  selector.addEventListener("change", actualizarPlaceholder);
  // Preselección cuando se llega desde un "Pedir cita" de la página principal.
  const pedido = new URLSearchParams(location.search).get("servicio");
  if (pedido && SERVICIOS.some((opcion) => opcion.nombre === pedido)) {
    selector.value = pedido;
  }
  actualizarPlaceholder();
}

function pintarResenas() {
  const contenedor = $("#lista-resenas");
  if (!contenedor) return;
  if (!RESENAS.length) {
    contenedor.innerHTML = "";
    return;
  }
  contenedor.innerHTML = RESENAS.map(
    (resena) => `
      <blockquote class="resena">
        <p>“${resena.texto}”</p>
        <footer>— ${resena.nombre}${resena.servicio ? ` · ${resena.servicio}` : ""}</footer>
      </blockquote>
    `
  ).join("");
}

function mostrarErrorCita(mensaje) {
  const error = $("#error-cita");
  if (!error) return;
  error.textContent = mensaje;
  error.hidden = !mensaje;
}

let enviandoCita = false;
async function enviarPorWhatsApp(evento) {
  evento.preventDefault();
  if (enviandoCita) return;
  enviandoCita = true;
  try {
  mostrarErrorCita("");

  const nombre = $("#nombre").value.trim();
  const servicio = $("#servicio").value;
  const fechaInput = $("#fecha").value;
  const hora = $("#hora").value;
  const notas = $("#notas").value.trim();

  if (!nombre) {
    mostrarErrorCita("Escribe tu nombre para poder agendar tu cita.");
    return;
  }
  if (!fechaInput || !hora) {
    mostrarErrorCita("Elige una fecha y una hora para tu cita.");
    return;
  }
  // No se aceptan fechas pasadas (el input tiene min=hoy, pero con novalidate se puede escribir a mano).
  const hoy = new Date();
  const hoyLocal = [
    hoy.getFullYear(),
    String(hoy.getMonth() + 1).padStart(2, "0"),
    String(hoy.getDate()).padStart(2, "0")
  ].join("-");
  if (fechaInput < hoyLocal) {
    mostrarErrorCita("Esa fecha ya pasó. Elige una fecha a partir de hoy.");
    return;
  }
  // Solo viernes (5), sábado (6) y domingo (0). Se usa mediodía local para evitar desfases de zona horaria.
  const fechaElegida = new Date(`${fechaInput}T12:00:00`);
  const dia = fechaElegida.getDay();
  if (![0, 5, 6].includes(dia)) {
    mostrarErrorCita("Atendemos solo viernes, sábado y domingo. Elige una fecha en esos días.");
    return;
  }
  if (hora < "10:00" || hora > "18:00") {
    mostrarErrorCita("El horario de atención es de 10:00 AM a 6:00 PM. Elige una hora dentro de ese rango.");
    return;
  }

  // Si Supabase está configurado, la cita se guarda en la base de datos (cuenta.js).
  // reservarEnSupabase devuelve true cuando ya atendió la petición
  // (guardada, aviso de sesión o error mostrado); solo si devuelve false
  // se sigue al flujo anterior de WhatsApp.
  if (typeof window.reservarEnSupabase === "function") {
    const atendida = await window.reservarEnSupabase({ nombre, servicio, fecha: fechaInput, hora, notas });
    if (atendida) return;
  }

  const fecha = fechaInput.split("-").reverse().join("/");
  const datosServicio = SERVICIOS.find((opcion) => opcion.nombre === servicio);

  const partesMensaje = [
    `Hola, soy ${nombre}. Me gustaría agendar una cita para ${servicio}.`,
    datosServicio.mensajeCita
  ];

  if (fecha || hora) {
    const fechaYHora = [
      fecha ? `el ${fecha}` : "",
      hora ? `alrededor de las ${hora}` : ""
    ].filter(Boolean).join(" ");
    partesMensaje.push(`La fecha y hora que prefiero son ${fechaYHora}.`);
  }

  if (notas) {
    partesMensaje.push(`Como referencia: ${notas}.`);
  }

  const mensaje = partesMensaje.join(" ");
  const url = `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(mensaje)}`;
  window.open(url, "_blank", "noopener,noreferrer");
  } finally {
    enviandoCita = false;
  }
}

function pintarDatosDelNegocio() {
  const logo = $("#logo");
  if (logo) logo.textContent = CONFIG.nombre;
  const ubicacion = $("#ubicacion-preview");
  if (ubicacion) ubicacion.textContent = CONFIG.ubicacion;
  const instagram = $("#instagram-link");
  if (instagram) {
    instagram.href = `https://instagram.com/${CONFIG.instagram}`;
    instagram.textContent = `@${CONFIG.instagram}`;
  }

  const mensajeResena = "Hola, ya tuve una cita en Moralashes y me gustaría compartir mi experiencia. Mi reseña es:";
  const resenaLink = $("#resena-link");
  if (resenaLink) {
    resenaLink.href = `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(mensajeResena)}`;
  }

  const contacto = $("#contacto");
  if (contacto) contacto.innerHTML = `
    <div class="footer-contenido">
      <div>
        <h3>${CONFIG.nombre}</h3>
        <p>${CONFIG.ubicacion}</p>
      </div>
      <div>
        <h3>Contacto</h3>
        <p><a href="https://instagram.com/${CONFIG.instagram}" target="_blank" rel="noopener noreferrer">Instagram: @${CONFIG.instagram}</a></p>
        <p><a href="https://wa.me/${CONFIG.whatsapp}" target="_blank" rel="noopener noreferrer">Escríbeme por WhatsApp</a></p>
      </div>
      <div>
        <h3>Horario de atención</h3>
        <ul class="horarios">
          ${CONFIG.horario.map((dia) => `<li>${dia}</li>`).join("")}
        </ul>
      </div>
    </div>
    <div class="footer-final">
      © ${new Date().getFullYear()} ${CONFIG.nombre}. Con cariño, para que brilles a tu manera.
      <span class="firma-creador">Página creada por Imer Oliveros.</span>
    </div>
  `;

  const hoy = new Date();
  const fechaLocal = [
    hoy.getFullYear(),
    String(hoy.getMonth() + 1).padStart(2, "0"),
    String(hoy.getDate()).padStart(2, "0")
  ].join("-");
  const fecha = $("#fecha");
  if (fecha) fecha.min = fechaLocal;
}

function crearWhatsAppFlotante() {
  const boton = document.createElement("a");

  boton.href = `https://wa.me/${CONFIG.whatsapp}`;
  boton.target = "_blank";
  boton.rel = "noopener noreferrer";
  boton.className = "whatsapp-flotante";
  boton.setAttribute("aria-label", "Contactar por WhatsApp");
  boton.innerHTML = `<span aria-hidden="true">💬</span><strong>WhatsApp</strong>`;
  document.body.appendChild(boton);
}

pintarDatosDelNegocio();
pintarEsmaltes();
pintarServicios();
pintarResenas();
crearWhatsAppFlotante();
$("#form-cita")?.addEventListener("submit", enviarPorWhatsApp);
