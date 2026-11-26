# Moralashes

Uñas, keratina y rizado de pestañas en Terrazas del Valle, Tijuana, B.C.

Página estática (`index.html`, `style.css` y `app.js`) con registro, reserva y administración conectados a Supabase (Auth + Postgres).

## Horario

Viernes, sábado y domingo de 10:00 AM a 6:00 PM.

## Cómo funciona

- **Clientas:** crean su cuenta con correo y contraseña en "Mi cuenta", piden su cita en la página (queda como `pendiente`) y la ven o cancelan en "Mis citas". Sin cuenta, el formulario abre WhatsApp con el mensaje listo.
- **Administración:** solo la cuenta `oliverosimer92@gmail.com` ve la sección "Administración", con todas las citas (filtros por estado), para confirmar, cancelar, cambiar fecha/hora o eliminar, y la lista de clientas registradas. El acceso se controla con políticas RLS en Supabase, no solo en la página.
- **Base de datos:** `supabase/schema.sql` crea las tablas `profiles` y `citas` (viernes/sábado/domingo, 10:00–18:00, sin fechas pasadas, un hueco por fecha y hora). `supabase/admin-policies.sql` tiene solo las políticas de administrador, para correrlo sobre una base ya creada.

## Publicar

Activa GitHub Pages en Settings → Pages, con la rama `main` y la carpeta raíz `/ (root)`. La página queda en https://imeroliveros.github.io/Moralashes/

## Editar precios y reseñas

Edita en `app.js`:
- `SERVICIOS`: `precio` y `duracion` de cada servicio.
- `RESENAS`: agrega reseñas con `texto`, `nombre` y `servicio`.

Los precios y reseñas actuales son datos de prueba; hay que reemplazarlos por los reales antes de usar la página en serio.

## Correos automáticos

Todavía no hay correos automáticos de confirmación/cancelación. Cuando la cita se confirma, por ahora se avisa por WhatsApp. El paso siguiente es una Edge Function en Supabase con Resend.
