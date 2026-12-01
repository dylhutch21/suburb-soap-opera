import fs from "node:fs";

/** Write mono Float32 PCM as 16-bit PCM WAV. */
export function writeWav(file, samples, sampleRate) {
  const n = samples.length;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write("WAVE", 8);
  buf.write("fmt ", 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24); buf.writeUInt32LE(sampleRate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write("data", 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }
  fs.writeFileSync(file, buf);
}

/** Read a 16-bit PCM or 32-bit float mono WAV into Float32Array. */
export function readWav(file) {
  const buf = fs.readFileSync(file);
  let off = 12, fmt = null, data = null;
  while (off < buf.length) {
    const id = buf.toString("ascii", off, off + 4); const size = buf.readUInt32LE(off + 4);
    if (id === "fmt ") fmt = { format: buf.readUInt16LE(off + 8), channels: buf.readUInt16LE(off + 10), sampleRate: buf.readUInt32LE(off + 12), bits: buf.readUInt16LE(off + 22) };
    if (id === "data") data = buf.subarray(off + 8, off + 8 + size);
    off += 8 + size + (size % 2);
  }
  const step = fmt.bits / 8 * fmt.channels, n = Math.floor(data.length / step);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = fmt.format === 3 ? data.readFloatLE(i * step) : data.readInt16LE(i * step) / 32768;
  return { samples: out, sampleRate: fmt.sampleRate };
}
