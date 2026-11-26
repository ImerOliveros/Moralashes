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

  function mostrarMensaje(id, texto, esError) {
    const el = $(id);
    if (!el) return;
    el.textContent = texto || "";
    el.hidden = !texto;
    el.classList.toggle("error-cita", Boolean(esError));
    el.classList.toggle("exito-cita", Boolean(texto && !esError));
  }

  // Sin Supabase configurado: deja el aviso explicativo y no toca el formulario.
  if (!configurado) {
    const aviso = $("#cuenta-aviso");
    if (aviso) {
      aviso.hidden = false;
      aviso.textContent =
        "El registro y la reserva en la página se activan cuando Imer pegue la URL y la clave anónima de Supabase en supabase/config.js. Mientras tanto, las citas se piden por WhatsApp.";
    }
    return;
  }

  const supabase = window.supabase.createClient(cfg.url, cfg.anonKey);
  let sesionActual = null;
  let filtroAdmin = "todas";
  let ultimasCitasAdmin = [];
  let perfilesAdmin = {};

  const esAdmin = () => Boolean(sesionActual && sesionActual.user.email === ADMIN_EMAIL);

  function pintarSesion() {
    const sesion = $("#cuenta-sesion");
    const sinSesion = $("#cuenta-sin-sesion");
    const conSesion = $("#cuenta-con-sesion");
    const admin = $("#admin");
    const navAdmin = $("#nav-admin");
    if (!sesion || !sinSesion || !conSesion) return;
    if (sesionActual) {
      sesion.textContent = `Sesión iniciada como ${sesionActual.user.email}.`;
      sinSesion.hidden = true;
      conSesion.hidden = false;
    } else {
      sesion.textContent = "Sin sesión. Crea tu cuenta o inicia sesión para reservar en la página.";
      sinSesion.hidden = false;
      conSesion.hidden = true;
    }
    const adminActivo = esAdmin();
    if (admin) admin.hidden = !adminActivo;
    if (navAdmin) navAdmin.hidden = !adminActivo;
    cargarMisCitas();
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
      lista.innerHTML = "<p>Todavía no tienes citas. Pide la primera en el formulario de abajo.</p>";
      return;
    }
    lista.innerHTML = data
      .map((cita) => {
        const fecha = String(cita.fecha).split("-").reverse().join("/");
        return `<article class="cita">
          <p><strong>${cita.servicio}</strong> · ${fecha} · ${cita.hora} h</p>
          <p>Estado: <strong>${cita.estado}</strong>${cita.notas ? ` · ${cita.notas}` : ""}</p>
          ${cita.estado !== "cancelada"
            ? `<div class="grupo-botones"><button type="button" class="btn btn-chico" data-cancelar-cita="${cita.id}">Cancelar cita</button></div>`
            : ""}
        </article>`;
      })
      .join("");
    lista.querySelectorAll("[data-cancelar-cita]").forEach((boton) => {
      boton.addEventListener("click", async () => {
        const { error: errCancel } = await supabase
          .from("citas")
          .update({ estado: "cancelada" })
          .eq("id", boton.dataset.cancelarCita)
          .eq("user_id", sesionActual.user.id);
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
    return `${p.nombre || "Sin nombre"}${p.email ? ` · ${p.email}` : ""}${p.telefono ? ` · ${p.telefono}` : ""}`;
  }

  function pintarAdminCitas() {
    const lista = $("#lista-admin-citas");
    if (!lista) return;
    const citas = ultimasCitasAdmin.filter(
      (c) => filtroAdmin === "todas" || c.estado === filtroAdmin
    );
    if (!citas.length) {
      lista.innerHTML = `<p>No hay citas ${filtroAdmin === "todas" ? "" : filtroAdmin + "s "}por ahora.</p>`;
      return;
    }
    lista.innerHTML = citas
      .map((cita) => {
        const fecha = String(cita.fecha).split("-").reverse().join("/");
        return `<article class="cita">
          <p><strong>${cita.servicio}</strong> · ${fecha} · ${cita.hora} h</p>
          <p>Clienta: ${nombreClienta(cita.user_id)}</p>
          <p>Estado: <strong>${cita.estado}</strong>${cita.notas ? ` · ${cita.notas}` : ""}</p>
          <div class="grupo-botones">
            ${cita.estado === "pendiente"
              ? `<button type="button" class="btn btn-chico" data-admin-confirmar="${cita.id}">Confirmar</button>`
              : ""}
            ${cita.estado !== "cancelada"
              ? `<button type="button" class="btn btn-chico btn-secundario" data-admin-cancelar="${cita.id}">Cancelar</button>`
              : ""}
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
      boton.addEventListener("click", () => cambiarEstadoAdmin(boton.dataset.adminCancelar, "cancelada"));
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
    if (![0, 5, 6].includes(dia) || hora < "10:00" || hora > "18:00") {
      mostrarMensaje("#mensaje-admin", "Solo viernes, sábado o domingo, de 10:00 a 18:00.", true);
      return;
    }
    const { error } = await supabase.from("citas").update({ fecha, hora }).eq("id", id);
    if (error) {
      mostrarMensaje("#mensaje-admin", `No se pudo cambiar la cita: ${error.message}`, true);
      return;
    }
    mostrarMensaje("#mensaje-admin", "Fecha y hora actualizadas.", false);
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
    if (errPerfiles) {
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
            .map((p) => `<article class="cita"><p><strong>${p.nombre || "Sin nombre"}</strong>${p.email ? ` · ${p.email}` : ""}${p.telefono ? ` · ${p.telefono}` : ""}</p></article>`)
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
    const nombre = $("#registro-nombre").value.trim();
    const telefono = $("#registro-telefono").value.trim();
    const correo = $("#registro-correo").value.trim();
    const contrasena = $("#registro-contrasena").value;
    if (!nombre || !correo || contrasena.length < 6) {
      mostrarMensaje("#mensaje-cuenta", "Completa tu nombre, un correo válido y una contraseña de al menos 6 caracteres.", true);
      return;
    }
    const { data, error } = await supabase.auth.signUp({ email: correo, password: contrasena });
    if (error || !data.user) {
      mostrarMensaje("#mensaje-cuenta", error ? `No se pudo crear la cuenta: ${error.message}` : "No se pudo crear la cuenta.", true);
      return;
    }
    // Guarda el perfil; si aún no existe la columna email, reintenta sin ella.
    let { error: errPerfil } = await supabase
      .from("profiles")
      .insert({ id: data.user.id, nombre, telefono: telefono || null, email: correo });
    if (errPerfil && String(errPerfil.message).includes("email")) {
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
  }

  async function iniciarSesion(evento) {
    evento.preventDefault();
    const correo = $("#login-correo").value.trim();
    const contrasena = $("#login-contrasena").value;
    const { data, error } = await supabase.auth.signInWithPassword({ email: correo, password: contrasena });
    if (error) {
      mostrarMensaje("#mensaje-cuenta", `No se pudo iniciar sesión: ${error.message}`, true);
      return;
    }
    sesionActual = data.session;
    mostrarMensaje("#mensaje-cuenta", "Sesión iniciada.", false);
    document.querySelector("#form-login")?.reset();
    pintarSesion();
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
      document.querySelector("#cuenta")?.scrollIntoView({ behavior: "smooth" });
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
      mostrarMensaje("#error-cita", `No se pudo guardar la cita: ${error.message}`, true);
      return true;
    }
    mostrarMensaje(
      "#error-cita",
      `Cita pedida: ${datos.servicio} el ${datos.fecha.split("-").reverse().join("/")} a las ${datos.hora}. Quedó como pendiente; Imer y Mora te la confirman por correo.`,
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

  supabase.auth.getSession().then(({ data }) => {
    sesionActual = data.session;
    pintarSesion();
  });
  supabase.auth.onAuthStateChange((_evento, sesion) => {
    sesionActual = sesion;
    pintarSesion();
  });
})();
