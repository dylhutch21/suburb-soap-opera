import * as livingRoom from "./livingRoom.js";
import * as garden from "./garden.js";
import * as bedroom from "./bedroom.js";
import * as kitchen from "./kitchen.js";
import * as confessional from "./confessional.js";
import * as driveway from "./driveway.js";
export const ENVIRONMENTS = { livingRoom, garden, bedroom, kitchen, confessional, driveway };
export function buildEnvironment(scene, cfg = {}) {
  const env = ENVIRONMENTS[cfg.type || "livingRoom"];
  if (!env) throw new Error(`Unknown environment ${cfg.type}`);
  return env.build(scene, cfg.options || {});
}
