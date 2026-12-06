import * as livingRoom from "./livingRoom.js";
import * as garden from "./garden.js";
import * as bedroom from "./bedroom.js";
import * as kitchen from "./kitchen.js";
import * as confessional from "./confessional.js";
import * as driveway from "./driveway.js";
import * as hotel from "./hotel.js";
import * as audi from "./audi.js";
import * as garage from "./garage.js";
import * as corridor from "./corridor.js";
import * as hotelRoom from "./hotelRoom.js";
export const ENVIRONMENTS = { livingRoom, garden, bedroom, kitchen, confessional, driveway, hotel, audi, garage, corridor, hotelRoom };
export function buildEnvironment(scene, cfg = {}) {
  const env = ENVIRONMENTS[cfg.type || "livingRoom"];
  if (!env) throw new Error(`Unknown environment ${cfg.type}`);
  const built = env.build(scene, cfg.options || {});
  // options.wide: { position, look, fov } replaces the set's fixed wide framing (e.g. a tighter waist-up two-shot)
  if (cfg.options?.wide) built.cameraHints = { ...built.cameraHints, wide: cfg.options.wide };
  return built;
}
