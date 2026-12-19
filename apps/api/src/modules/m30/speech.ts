import express from "express";
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
const localRequire = createRequire(import.meta.url);
const model = resolve("models/para30/model.int8.onnx"),
  tokens = resolve("models/para30/tokens.txt");
type Stream = {
  acceptWaveform: (input: {
    sampleRate: number;
    samples: Float32Array;
  }) => void;
};
type Engine = {
  createStream: () => Stream;
  decodeAsync: (s: Stream) => Promise<{ text: string }>;
};
let loaded: Promise<Engine> | undefined;
function engine(): Promise<Engine> {
  if (!existsSync(model) || !existsSync(tokens)) throw Error("缺少离线语音包");
  return (loaded ??= localRequire(
    "sherpa-onnx-node",
  ).OfflineRecognizer.createAsync({
    featConfig: { sampleRate: 16000, featureDim: 80 },
    modelConfig: {
      paraformer: { model },
      tokens,
      provider: "cpu",
      numThreads: 3,
      debug: 0,
    },
  }));
}
export async function transcribe(raw: Buffer) {
  const samples = new Float32Array(raw.length / 2);
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    samples[i] = raw.readInt16LE(2 * i) / 32768;
    peak = Math.max(peak, Math.abs(samples[i]));
  }
  if (peak < 0.008) return "";
  const recognizer = await engine();
  const stream = recognizer.createStream();
  stream.acceptWaveform({ sampleRate: 16000, samples });
  const result = await recognizer.decodeAsync(stream);
  return result.text.trim();
}
let decoding = false;
export const dictation = express.Router();
dictation.post(
  "/",
  (req, res, next) => {
    const local = (h: string) => /^(::1|(::ffff:)?127\.0\.0\.1)$/.test(h);
    const origin = req.get("origin") || "";
    if (
      !local(req.socket.remoteAddress || "") ||
      !local(req.get("x-forwarded-for") || "127.0.0.1") ||
      !/^http:\/\/(localhost|127\.0\.0\.1|\[::1\]):3004$/.test(origin) ||
      req.get("host") !== new URL(origin).host ||
      req.get("x-shop-voice") !== "30"
    ) {
      res.sendStatus(403);
      return;
    }
    next();
  },
  express.raw({ type: "application/octet-stream", limit: "1mb" }),
  async (req, res) => {
    if (
      !Buffer.isBuffer(req.body) ||
      req.body.length < 3200 ||
      req.body.length > 960000 ||
      req.body.length % 2
    ) {
      res.sendStatus(400);
      return;
    }
    if (decoding) {
      res.status(429).json({ error: "正在处理另一段口播，请稍后再试。" });
      return;
    }
    decoding = true;
    try {
      res.json({ text: await transcribe(req.body) });
    } catch {
      loaded = undefined;
      res
        .status(503)
        .json({ error: "本机听写引擎未就绪，请检查本地模型文件。" });
    } finally {
      decoding = false;
    }
  },
);
