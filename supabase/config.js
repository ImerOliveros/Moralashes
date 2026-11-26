// Moralashes — configuración de Supabase (BORRADOR, no publicar con claves reales de servicio)
// Pega aquí SOLO la Project URL y la Publishable key de
// Supabase → Settings → API Keys. En el panel nuevo se llama
// "Publishable key" y empieza con "sb_publishable_..." (antes era
// la "anon key" que empezaba con "eyJ..."). Nunca pegues la
// Secret key / service_role key: esa nunca va en el navegador ni en GitHub.
window.MORALASHES_SUPABASE = {
  url: "https://tntaownysvwiuwbocxlr.supabase.co",
  anonKey: "sb_publishable_ioeA6np2hZV1FAObGWdSIA_9P3aAPUd"
};

// Correo de notificaciones del negocio (para el paso de Resend / Edge Function).
// El correo de la novia de Imer se agrega después, sin rehacer nada.
window.MORALASHES_NOTIFICACIONES = ["imeroliveros0@gmail.com"];
