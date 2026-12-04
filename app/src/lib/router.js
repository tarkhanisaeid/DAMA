// روتر سبک — بدون وابستگی.
export function createRouter() {
  const routes = [];
  const add = (method, pattern, handler, opts = {}) => {
    routes.push({ method, parts: pattern.split("/").filter(Boolean), handler, opts, pattern });
  };
  const r = {
    get: (p, h, o) => add("GET", p, h, o),
    post: (p, h, o) => add("POST", p, h, o),
    patch: (p, h, o) => add("PATCH", p, h, o),
    put: (p, h, o) => add("PUT", p, h, o),
    del: (p, h, o) => add("DELETE", p, h, o),
    match(method, pathname) {
      const parts = pathname.split("/").filter(Boolean);
      for (const route of routes) {
        if (route.method !== method) continue;
        if (route.parts.length !== parts.length) continue;
        const params = {};
        let ok = true;
        for (let i = 0; i < parts.length; i++) {
          const p = route.parts[i];
          if (p.startsWith(":")) params[p.slice(1)] = decodeURIComponent(parts[i]);
          else if (p !== parts[i]) { ok = false; break; }
        }
        if (ok) return { handler: route.handler, params, route, pathname };
      }
      return null;
    },
    list: () => routes,
  };
  return r;
}
