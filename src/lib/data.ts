// One import for the dashboard: in demo mode the same function names resolve to
// the in-memory sample gym, otherwise to the real Supabase data layer. Screens
// never branch on demo mode themselves.
import * as real from "./api";
import { demoApi, isDemo } from "./demo";

export const api: typeof real = new Proxy(real, {
  get(target, property) {
    if (isDemo()) {
      const handler = demoApi[String(property)];
      if (handler) return handler;
    }
    return Reflect.get(target, property);
  },
});
