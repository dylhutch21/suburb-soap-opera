import * as livingRoom from "./livingRoom.js";
export const ENVIRONMENTS = { livingRoom };
export function buildEnvironment(scene, cfg = {}) {
  const env = ENVIRONMENTS[cfg.type || "livingRoom"];
  if (!env) throw new Error(`Unknown environment ${cfg.type}`);
  return env.build(scene, cfg.options || {});
}
