/**
 * Session de secours pour le navigateur en jeu (cookies bloqués dans le cadre) :
 * le jeton signé est gardé dans le localStorage et ajouté en en-tête à chaque
 * requête vers le site (pages, Server Actions, rafraîchissements).
 * Utilisable côté navigateur et côté serveur.
 */
export const LS_STAFF = "orbit_s";
export const LS_CLIENT = "orbit_c";

/** Script exécuté avant tout le reste : patch de fetch pour les requêtes du même site. */
export const SESSION_BRIDGE = `(function(){try{var f=window.fetch;window.fetch=function(i,o){try{var u=typeof i==="string"?i:(i&&i.href)?i.href:i.url;if(new URL(u,location.href).origin===location.origin){var s=localStorage.getItem("${LS_STAFF}"),c=localStorage.getItem("${LS_CLIENT}");if(s||c){o=Object.assign({},o);var h=new Headers(o.headers||(i instanceof Request?i.headers:void 0));if(s)h.set("x-orbit-session",s);if(c)h.set("x-orbit-client",c);o.headers=h}}}catch(e){}return f.call(this,i,o)}}catch(e){}})();`;

export const storeToken = (key: string, token: string | null) => {
  try {
    if (token) localStorage.setItem(key, token);
    else localStorage.removeItem(key);
  } catch {}
};
export const readToken = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

/** Une seule tentative de reprise de session toutes les 10 s, pour ne jamais boucler. */
export const mayResume = (key: string) => {
  try {
    const k = `${key}_try`;
    const last = Number(sessionStorage.getItem(k) || 0);
    if (Date.now() - last < 10000) return false;
    sessionStorage.setItem(k, String(Date.now()));
    return true;
  } catch {
    return true;
  }
};

/** Session bien ouverte : la prochaine reprise (rechargement, réouverture) est de nouveau permise. */
export const resumeDone = (key: string) => {
  try {
    sessionStorage.removeItem(`${key}_try`);
  } catch {}
};
