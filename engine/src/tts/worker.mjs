// Child process: synthesise a JSON list of {text, voice, speed} into the cache.
import { synthesize } from "./kokoro.mjs";
let input = "";
for await (const chunk of process.stdin) input += chunk;
for (const it of JSON.parse(input)) {
  await synthesize(it.text, { voice: it.voice, speed: it.speed ?? 1 });
  process.stdout.write(`  tts: ${it.voice} "${it.text}"\n`);
}
process.exit(0);
