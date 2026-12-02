import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const paths = {
  root: ROOT,
  web: path.join(ROOT, "web"),
  episodes: path.join(ROOT, "episodes"),
  characters: path.join(ROOT, "characters"),
  build: path.join(ROOT, "build"),
  output: path.join(ROOT, "output"),
  ttsCache: path.join(ROOT, ".cache", "tts"),
  three: path.join(ROOT, "node_modules", "three"),
};
import { SERIES } from "./series.mjs";
export const SERVER_PORT = SERIES.port;
