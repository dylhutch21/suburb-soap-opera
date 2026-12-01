// Local Kokoro-82M TTS (ONNX, CPU). Free, offline after first model download.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { paths } from "../config.mjs";
import { writeWav, readWav } from "../audio/wav.mjs";

let ttsPromise = null;
async function getTTS() {
  if (!ttsPromise) {
    ttsPromise = (async () => {
      const { KokoroTTS } = await import("kokoro-js");
      return KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", { dtype: "q8", device: "cpu" });
    })();
  }
  return ttsPromise;
}

/** Voices starting with b* are British English, a* American. */
export const voiceLang = (voice) => (voice.startsWith("b") ? "en-gb" : "en-us");

/**
 * Synthesize a line, cached on disk by (text, voice, speed).
 * Returns { file, samples, sampleRate }.
 */
export const cacheFile = (text, voice, speed) =>
  path.join(paths.ttsCache, `${voice}-${crypto.createHash("sha1").update(JSON.stringify({ text, voice, speed, v: 1 })).digest("hex").slice(0, 16)}.wav`);

/**
 * Generate any uncached lines in a child process. onnxruntime-node aborts on
 * process teardown, so keeping it out of the main process gives clean exits.
 */
export async function prewarm(items) {
  const todo = items.filter((it) => !fs.existsSync(cacheFile(it.text, it.voice, it.speed ?? 1)));
  if (!todo.length) return;
  const { spawn } = await import("node:child_process");
  const worker = fileURLToPath(new URL("./worker.mjs", import.meta.url));
  await new Promise((resolve, reject) => {
    const p = spawn(process.execPath, [worker], { stdio: ["pipe", "inherit", "pipe"] });
    p.stdin.end(JSON.stringify(todo));
    p.on("close", () => (todo.every((it) => fs.existsSync(cacheFile(it.text, it.voice, it.speed ?? 1))) ? resolve() : reject(new Error("TTS worker failed"))));
  });
}

export async function synthesize(text, { voice = "af_heart", speed = 1 } = {}) {
  fs.mkdirSync(paths.ttsCache, { recursive: true });
  const file = cacheFile(text, voice, speed);
  if (!fs.existsSync(file)) {
    const tts = await getTTS();
    const audio = await tts.generate(text, { voice, speed });
    writeWav(file, audio.audio, audio.sampling_rate);
  }
  return { file, ...readWav(file) };
}
