// Moralashes — registro, inicio de sesión y citas con Supabase
// Solo se activa cuando supabase/config.js tiene url + anonKey.
// Si no hay configuración, la página sigue funcionando con WhatsApp
// exactamente como antes. No incluye la service_role key: el admin
// se controla con políticas RLS para oliverosimer92@gmail.com.

(function () {
  const cfg = window.MORALASHES_SUPABASE || {};
  const configurado = Boolean(cfg.url && cfg.anonKey && window.supabase);
  const ADMIN_EMAIL = "oliverosimer92@gmail.com";
  const $ = (s) => document.querySelector(s);
  const pagina = document.body?.dataset?.pagina || "index";
  const irA = (url) => {
    if (!location.pathname.endsWith(url)) location.href = url;
  };

  // Escapa valores que vienen de la base antes de meterlos en innerHTML,
  // para que un nombre o una nota con < > & no ejecute código en el navegador.
  function escapar(texto) {
    return String(texto ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function mostrarMensaje(id, texto, esError) {
    const el = $(id);
    if (!el) return;
    el.textContent = texto || "";
    el.hidden = !texto;
    el.classList.toggle("error-cita", Boolean(esError));
    el.classList.toggle("exito-cita", Boolean(texto && !esError));
  }

  // Sin Supabase configurado: los formularios no recargan la página,
  // solo muestran el aviso explicativo.
  if (!configurado) {
    if (pagina === "panel") {
      irA("login.html");
      return;
    }
    const aviso = $("#cuenta-aviso");
    if (aviso) {
      aviso.hidden = false;
      aviso.textContent =
        "El registro y la reserva en la página se activan cuando Imer pegue la URL y la clave anónima de Supabase en supabase/config.js. Mientras tanto, las citas se piden por WhatsApp.";
    }
    document.querySelectorAll("#form-registro, #form-login").forEach((form) => {
      form.addEventListener("submit", (evento) => {
        evento.preventDefault();
        mostrarMensaje("#mensaje-cuenta", "El registro todavía no está activo. Pide tu cita por WhatsApp.", true);
      });
    });
    return;
  }

  const supabase = window.supabase.createClient(cfg.url, cfg.anonKey);
  let sesionActual = null;
  let filtroAdmin = "todas";
  let ultimasCitasAdmin = [];
  let perfilesAdmin = {};

  const esAdmin = () => Boolean(sesionActual && sesionActual.user.email === ADMIN_EMAIL);
  const correoValido = (correo) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo);

  async function cargarPerfilNombre() {
    if (!sesionActual) return;
    const campoNombre = $("#nombre");
    if (!campoNombre || campoNombre.value.trim()) return;
    const { data } = await supabase
      .from("profiles")
      .select("nombre")
      .eq("id", sesionActual.user.id)
      .maybeSingle();
    if (data?.nombre) campoNombre.value = data.nombre;
  }

  function pintarSesion() {
    const adminActivo = esAdmin();
    // Menú de la página principal: cambia según haya sesión o no.
    const navCuenta = $("#nav-cuenta");
    if (navCuenta) {
      navCuenta.textContent = sesionActual ? "Mi cuenta" : "Iniciar sesión";
      navCuenta.href = sesionActual ? "panel.html" : "login.html";
    }
    const navAdmin = $("#nav-admin");
    if (navAdmin) navAdmin.hidden = !adminActivo;
    // Con sesión, la página de acceso ya no tiene nada que hacer: al panel.
    if (pagina === "login" && sesionActual) {
      irA("panel.html");
      return;
    }
    // Sin sesión, el panel no se puede ver: a la página de acceso.
    if (pagina === "panel" && !sesionActual) {
      irA("login.html");
      return;
    }
    const sesion = $("#cuenta-sesion");
    if (sesion) {
      sesion.textContent = sesionActual
        ? `Sesión iniciada como ${sesionActual.user.email}.`
        : "Sin sesión. Crea tu cuenta o inicia sesión para reservar en la página.";
    }
    const admin = $("#admin");
    if (admin) admin.hidden = !adminActivo;
    cargarMisCitas();
    if (sesionActual) cargarPerfilNombre();
    if (adminActivo) cargarAdmin();
  }

  async function cargarMisCitas() {
    const lista = $("#lista-mis-citas");
    if (!lista) return;
    if (!sesionActual) {
      lista.innerHTML = "<p>Inicia sesión para ver tus citas.</p>";
      return;
    }
    const { data, error } = await supabase
      .from("citas")
      .select("id, servicio, fecha, hora, estado, notas")
      .eq("user_id", sesionActual.user.id)
      .order("fecha", { ascending: true })
      .order("hora", { ascending: true });
    if (error) {
      lista.innerHTML = "<p>No se pudieron cargar tus citas. Inténtalo de nuevo.</p>";
      return;
    }
    if (!data.length) {
      lista.innerHTML = "<p>Todavía no tienes citas. Pide la primera en el formulario de arriba.</p>";
      return;
    }
    lista.innerHTML = data
      .map((cita) => {
        const fecha = String(cita.fecha).split("-").reverse().join("/");
        return `<article class="cita">
          <p><strong>${escapar(cita.servicio)}</strong> · ${fecha} · ${escapar(cita.hora)} h</p>
          <p>Estado: <strong class="estado estado-${cita.estado}">${escapar(cita.estado)}</strong>${cita.notas ? ` · ${escapar(cita.notas)}` : ""}</p>
          ${cita.estado !== "cancelada"
            ? `<div class="grupo-botones"><button type="button" class="btn btn-chico" data-cancelar-cita="${cita.id}">Cancelar cita</button></div>`
            : ""}
        </article>`;
      })
      .join("");
    lista.querySelectorAll("[data-cancelar-cita]").forEach((boton) => {
      boton.addEventListener("click", async () => {
        if (!window.confirm("¿Seguro que quieres cancelar esta cita?")) return;
        boton.disabled = true;
        const { error: errCancel } = await supabase
          .from("citas")
          .update({ estado: "cancelada" })
          .eq("id", boton.dataset.cancelarCita)
          .eq("user_id", sesionActual.user.id);
        boton.disabled = false;
        if (errCancel) {
          mostrarMensaje("#mensaje-cuenta", "No se pudo cancelar la cita. Inténtalo de nuevo.", true);
          return;
        }
        mostrarMensaje("#mensaje-cuenta", "Cita cancelada.", false);
        cargarMisCitas();
        if (esAdmin()) cargarAdmin();
      });
    });
  }

  // ---------- Administración (solo oliverosimer92@gmail.com) ----------
  function nombreClienta(userId) {
    const p = perfilesAdmin[userId];
    if (!p) return "Clienta sin perfil";
    return `${escapar(p.nombre || "Sin nombre")}${p.email ? ` · ${escapar(p.email)}` : ""}${p.telefono ? ` · ${escapar(p.telefono)}` : ""}`;
  }

  function pintarAdminCitas() {
    const lista = $("#lista-admin-citas");
    if (!lista) return;
    const citas = ultimasCitasAdmin.filter(
      (c) => filtroAdmin === "todas" || c.estado === filtroAdmin
    );
    if (!citas.length) {
      lista.innerHTML = `<p>No hay citas ${filtroAdmin === "todas" ? "" : escapar(filtroAdmin) + "s "}por ahora.</p>`;
      return;
    }
    lista.innerHTML = citas
      .map((cita) => {
        const fecha = String(cita.fecha).split("-").reverse().join("/");
        return `<article class="cita">
          <p><strong>${escapar(cita.servicio)}</strong> · ${fecha} · ${escapar(cita.hora)} h</p>
          <p>Clienta: ${nombreClienta(cita.user_id)}</p>
          <p>Estado: <strong class="estado estado-${cita.estado}">${escapar(cita.estado)}</strong>${cita.notas ? ` · ${escapar(cita.notas)}` : ""}</p>
          <div class="grupo-botones">
            ${cita.estado === "pendiente"
              ? `<button type="button" class="btn btn-chico" data-admin-confirmar="${cita.id}">Confirmar</button>`
              : ""}
            ${cita.estado !== "cancelada"
              ? `<button type="button" class="btn btn-chico btn-secundario" data-admin-cancelar="${cita.id}">Cancelar</button>`
              : ""}
            <button type="button" class="btn btn-chico btn-secundario" data-admin-eliminar="${cita.id}">Eliminar</button>
          </div>
          ${cita.estado !== "cancelada"
            ? `<div class="admin-cambio">
              <label>Nueva fecha
                <input type="date" data-admin-fecha="${cita.id}" value="${cita.fecha}">
              </label>
              <label>Nueva hora
                <input type="time" min="10:00" max="18:00" data-admin-hora="${cita.id}" value="${cita.hora}">
              </label>
              <button type="button" class="btn btn-chico" data-admin-cambiar="${cita.id}">Cambiar fecha/hora</button>
            </div>`
            : ""}
        </article>`;
      })
      .join("");
    lista.querySelectorAll("[data-admin-confirmar]").forEach((boton) => {
      boton.addEventListener("click", () => cambiarEstadoAdmin(boton.dataset.adminConfirmar, "confirmada"));
    });
    lista.querySelectorAll("[data-admin-cancelar]").forEach((boton) => {
      boton.addEventListener("click", () => {
        if (!window.confirm("¿Seguro que quieres cancelar esta cita?")) return;
        cambiarEstadoAdmin(boton.dataset.adminCancelar, "cancelada");
      });
    });
    lista.querySelectorAll("[data-admin-eliminar]").forEach((boton) => {
      boton.addEventListener("click", async () => {
        if (!window.confirm("¿Seguro que quieres eliminar esta cita para siempre?")) return;
        const { error } = await supabase.from("citas").delete().eq("id", boton.dataset.adminEliminar);
        if (error) {
          mostrarMensaje("#mensaje-admin", `No se pudo eliminar la cita: ${error.message}`, true);
          return;
        }
        mostrarMensaje("#mensaje-admin", "Cita eliminada.", false);
        cargarAdmin();
      });
    });
    lista.querySelectorAll("[data-admin-cambiar]").forEach((boton) => {
      boton.addEventListener("click", () => {
        const id = boton.dataset.adminCambiar;
        const fecha = lista.querySelector(`[data-admin-fecha="${id}"]`)?.value;
        const hora = lista.querySelector(`[data-admin-hora="${id}"]`)?.value;
        cambiarFechaAdmin(id, fecha, hora);
      });
    });
  }

  async function cambiarEstadoAdmin(id, estado) {
    const { error } = await supabase.from("citas").update({ estado }).eq("id", id);
    if (error) {
      mostrarMensaje("#mensaje-admin", `No se pudo actualizar la cita: ${error.message}`, true);
      return;
    }
    mostrarMensaje("#mensaje-admin", estado === "confirmada" ? "Cita confirmada." : "Cita cancelada.", false);
    cargarAdmin();
    cargarMisCitas();
  }

  async function cambiarFechaAdmin(id, fecha, hora) {
    if (!fecha || !hora) {
      mostrarMensaje("#mensaje-admin", "Elige la nueva fecha y la nueva hora.", true);
      return;
    }
    const dia = new Date(`${fecha}T12:00:00`).getDay();
    const hoy = new Date();
    const hoyLocal = [hoy.getFullYear(), String(hoy.getMonth() + 1).padStart(2, "0"), String(hoy.getDate()).padStart(2, "0")].join("-");
    if (fecha < hoyLocal || ![0, 5, 6].includes(dia) || hora < "10:00" || hora > "18:00") {
      mostrarMensaje("#mensaje-admin", "Solo fechas futuras, viernes, sábado o domingo, de 10:00 a 18:00.", true);
      return;
    }
    if (!window.confirm("Al cambiar la fecha, la cita vuelve a quedar como pendiente para avisarle a la clienta. ¿Continuar?")) return;
    const { error } = await supabase.from("citas").update({ fecha, hora, estado: "pendiente" }).eq("id", id);
    if (error) {
      if (error.code === "23505") {
        mostrarMensaje("#mensaje-admin", "Ese horario ya está ocupado. Elige otra fecha u hora.", true);
      } else {
        mostrarMensaje("#mensaje-admin", `No se pudo cambiar la cita: ${error.message}`, true);
      }
      return;
    }
    mostrarMensaje("#mensaje-admin", "Fecha y hora actualizadas. La cita quedó como pendiente.", false);
    cargarAdmin();
    cargarMisCitas();
  }

  async function cargarAdmin() {
    const listaCitas = $("#lista-admin-citas");
    const listaUsuarios = $("#lista-admin-usuarios");
    if (!listaCitas || !listaUsuarios) return;
    // Perfiles primero, para mostrar el nombre de cada clienta en sus citas.
    let { data: perfiles, error: errPerfiles } = await supabase
      .from("profiles")
      .select("id, nombre, email, telefono, created_at")
      .order("created_at", { ascending: false });
    if (errPerfiles && (errPerfiles.code === "PGRST204" || errPerfiles.code === "42703")) {
      // Si aún no existe la columna email, reintenta sin ella.
      const reintento = await supabase
        .from("profiles")
        .select("id, nombre, telefono, created_at")
        .order("created_at", { ascending: false });
      perfiles = reintento.data;
      errPerfiles = reintento.error;
    }
    if (errPerfiles) {
      listaUsuarios.innerHTML = "<p>No se pudieron cargar las clientas. Revisa que hayas corrido las políticas de administrador en Supabase.</p>";
    } else {
      perfilesAdmin = Object.fromEntries((perfiles || []).map((p) => [p.id, p]));
      listaUsuarios.innerHTML = !perfiles?.length
        ? "<p>Todavía no hay clientas registradas.</p>"
        : perfiles
            .map((p) => {
              const alta = p.created_at ? String(p.created_at).slice(0, 10).split("-").reverse().join("/") : "";
              return `<article class="cita"><p><strong>${escapar(p.nombre || "Sin nombre")}</strong>${p.email ? ` · ${escapar(p.email)}` : ""}${p.telefono ? ` · ${escapar(p.telefono)}` : ""}${alta ? ` · desde ${alta}` : ""}</p></article>`;
            })
            .join("");
    }
    const { data: citas, error: errCitas } = await supabase
      .from("citas")
      .select("id, user_id, servicio, fecha, hora, estado, notas")
      .order("fecha", { ascending: true })
      .order("hora", { ascending: true });
    if (errCitas) {
      listaCitas.innerHTML = "<p>No se pudieron cargar las citas. Revisa que hayas corrido las políticas de administrador en Supabase.</p>";
      return;
    }
    ultimasCitasAdmin = citas || [];
    pintarAdminCitas();
  }

  // Registro: correo + contraseña, con nombre y teléfono en profiles.
  // Requiere "Confirm email" apagado en Supabase para la prueba (ver guía).
  async function registrar(evento) {
    evento.preventDefault();
    const boton = evento.submitter;
    if (boton?.disabled) return;
    if (boton) boton.disabled = true;
    try {
      const nombre = $("#registro-nombre").value.trim();
      const telefono = $("#registro-telefono").value.trim();
      const correo = $("#registro-correo").value.trim();
      const contrasena = $("#registro-contrasena").value;
      if (!nombre || !correoValido(correo) || contrasena.length < 6) {
        mostrarMensaje("#mensaje-cuenta", "Completa tu nombre, un correo válido y una contraseña de al menos 6 caracteres.", true);
        return;
      }
      const { data, error } = await supabase.auth.signUp({ email: correo, password: contrasena });
      if (error || !data.user) {
        mostrarMensaje("#mensaje-cuenta", error ? `No se pudo crear la cuenta: ${error.message}` : "No se pudo crear la cuenta.", true);
        return;
      }
      if (!data.session) {
        mostrarMensaje("#mensaje-cuenta", "Cuenta creada. Revisa tu correo para confirmarla y luego inicia sesión.", false);
        return;
      }
      // Guarda el perfil; si aún no existe la columna email, reintenta sin ella.
      let { error: errPerfil } = await supabase
        .from("profiles")
        .insert({ id: data.user.id, nombre, telefono: telefono || null, email: correo });
      if (errPerfil && (errPerfil.code === "PGRST204" || errPerfil.code === "42703")) {
        const reintento = await supabase
          .from("profiles")
          .insert({ id: data.user.id, nombre, telefono: telefono || null });
        errPerfil = reintento.error;
      }
      if (errPerfil) {
        mostrarMensaje("#mensaje-cuenta", `Cuenta creada, pero no se guardó el perfil: ${errPerfil.message}`, true);
        return;
      }
      mostrarMensaje("#mensaje-cuenta", "Cuenta creada. Ya puedes pedir tu cita en la página.", false);
      document.querySelector("#form-registro")?.reset();
      sesionActual = data.session;
      pintarSesion();
    } finally {
      if (boton) boton.disabled = false;
    }
  }

  async function iniciarSesion(evento) {
    evento.preventDefault();
    const boton = evento.submitter;
    if (boton?.disabled) return;
    if (boton) boton.disabled = true;
    try {
      const correo = $("#login-correo").value.trim();
      const contrasena = $("#login-contrasena").value;
      if (!correoValido(correo) || !contrasena) {
        mostrarMensaje("#mensaje-cuenta", "Escribe un correo válido y tu contraseña.", true);
        return;
      }
      const { data, error } = await supabase.auth.signInWithPassword({ email: correo, password: contrasena });
      if (error) {
        mostrarMensaje("#mensaje-cuenta", `No se pudo iniciar sesión: ${error.message}`, true);
        return;
      }
      sesionActual = data.session;
      mostrarMensaje("#mensaje-cuenta", "Sesión iniciada.", false);
      document.querySelector("#form-login")?.reset();
      pintarSesion();
    } finally {
      if (boton) boton.disabled = false;
    }
  }

  async function cerrarSesion() {
    await supabase.auth.signOut();
    sesionActual = null;
    mostrarMensaje("#mensaje-cuenta", "Sesión cerrada.", false);
    pintarSesion();
  }

  // Lo llama app.js después de validar día/hora (vie/sáb/dom, 10:00-18:00).
  // Devuelve true si la cita quedó guardada; false si hay que usar WhatsApp.
  window.reservarEnSupabase = async function (datos) {
    if (!sesionActual) {
      mostrarMensaje(
        "#error-cita",
        "Para reservar en la página primero crea tu cuenta o inicia sesión en \"Mi cuenta\".",
        true
      );
      return true; // true = ya se atendió (con el aviso); no abrir WhatsApp de sorpresa.
    }
    const { error } = await supabase.from("citas").insert({
      user_id: sesionActual.user.id,
      servicio: datos.servicio,
      fecha: datos.fecha,
      hora: datos.hora,
      notas: datos.notas || null,
      estado: "pendiente"
    });
    if (error) {
      if (error.code === "23505") {
        mostrarMensaje("#error-cita", "Ese horario ya está ocupado. Elige otra fecha u hora.", true);
        return true;
      }
      const mensaje = String(error.message || "");
      if (/fetch|network|Failed to fetch/i.test(mensaje)) {
        mostrarMensaje("#error-cita", "No se pudo conectar con el servidor. Te abrimos WhatsApp para que pidas tu cita por ahí.", true);
        return false; // false = seguir al flujo de WhatsApp
      }
      mostrarMensaje("#error-cita", `No se pudo guardar la cita: ${error.message}`, true);
      return true;
    }
    mostrarMensaje(
      "#error-cita",
      `Cita pedida: ${datos.servicio} el ${datos.fecha.split("-").reverse().join("/")} a las ${datos.hora}. Quedó como pendiente; te confirmaremos por WhatsApp.`,
      false
    );
    document.querySelector("#form-cita")?.reset();
    cargarMisCitas();
    if (esAdmin()) cargarAdmin();
    return true;
  };

  document.querySelector("#form-registro")?.addEventListener("submit", registrar);
  document.querySelector("#form-login")?.addEventListener("submit", iniciarSesion);
  document.querySelector("#btn-cerrar-sesion")?.addEventListener("click", cerrarSesion);
  document.querySelectorAll("[data-filtro-admin]").forEach((boton) => {
    boton.addEventListener("click", () => {
      filtroAdmin = boton.dataset.filtroAdmin;
      document.querySelectorAll("[data-filtro-admin]").forEach((b) =>
        b.classList.toggle("filtro-activo", b === boton)
      );
      pintarAdminCitas();
    });
  });

  // onAuthStateChange ya emite el evento inicial con la sesión guardada,
  // así que no hace falta un getSession() aparte (evita cargar todo dos veces).
  supabase.auth.onAuthStateChange((_evento, sesion) => {
    sesionActual = sesion;
    pintarSesion();
  });
})();
