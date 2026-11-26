// Moralashes — registro, inicio de sesión y citas con Supabase (BORRADOR)
// Solo se activa cuando supabase/config.js tiene url + anonKey.
// Si no hay configuración, la página sigue funcionando con WhatsApp
// exactamente como antes. No incluye la service_role key ni el panel
// de admin: eso va en una Edge Function en el siguiente paso.

(function () {
  const cfg = window.MORALASHES_SUPABASE || {};
  const configurado = Boolean(cfg.url && cfg.anonKey && window.supabase);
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

  function pintarSesion() {
    const sesion = $("#cuenta-sesion");
    const sinSesion = $("#cuenta-sin-sesion");
    const conSesion = $("#cuenta-con-sesion");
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
    cargarMisCitas();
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
            ? `<button type="button" class="btn btn-chico" data-cancelar-cita="${cita.id}">Cancelar cita</button>`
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
      });
    });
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
    const { error: errPerfil } = await supabase
      .from("profiles")
      .insert({ id: data.user.id, nombre, telefono: telefono || null });
    if (errPerfil) {
      mostrarMensaje("#mensaje-cuenta", `Cuenta creada, pero no se guardó el perfil: ${errPerfil.message}`, true);
      return;
    }
    mostrarMensaje("#mensaje-cuenta", "Cuenta creada. Ya puedes pedir tu cita en la página.", false);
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
    return true;
  };

  document.querySelector("#form-registro")?.addEventListener("submit", registrar);
  document.querySelector("#form-login")?.addEventListener("submit", iniciarSesion);
  document.querySelector("#btn-cerrar-sesion")?.addEventListener("click", cerrarSesion);

  supabase.auth.getSession().then(({ data }) => {
    sesionActual = data.session;
    pintarSesion();
  });
  supabase.auth.onAuthStateChange((_evento, sesion) => {
    sesionActual = sesion;
    pintarSesion();
  });
})();
