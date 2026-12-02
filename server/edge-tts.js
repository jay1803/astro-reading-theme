// Minimal Microsoft Edge "Read Aloud" TTS client for Cloudflare Workers / Pages Functions.
// Unofficial endpoint (no API key). Protocol + Sec-MS-GEC v2 token adapted from
// msedge-tts (MIT, https://github.com/Migushthe2nd/MsEdgeTTS) and rany2/edge-tts.
// If Microsoft changes the token scheme, update CHROMIUM_VERSION / hashSecMsGecV2 from those projects.

const TRUSTED_CLIENT_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
const CHROMIUM_VERSION = '143.0.3650.96';
const CHROMIUM_MAJOR = CHROMIUM_VERSION.split('.')[0];
const WSS = 'https://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1';
export const OUTPUT_FORMAT = 'audio-24khz-48kbitrate-mono-mp3';

// ---- Sec-MS-GEC v2 ("<CS64>-<SHA256>" of Edge's copyright line + windows ticks + token) ----
const EDGE_COPYRIGHT = 'Copyright (C) Microsoft Corporation. All rights reserved.';
const SWAP_FIRST = { w: 0xef0569fb, s: 0x76f50f34, p: 0xc3efea97 };
const SWAP_SECOND = { w: 0xc31713db, s: 0x1881ce3c, p: 0x35bd1ec9 };
const MIX_FIRST = [0xcf98b111, 0x87085b9f, 0x12ceb96d, 0x257e1d83];
const MIX_SECOND = [0xa27416f5, 0xd38396ff, 0x7c932b89, 0xbfa49f69];
const swapHalves = (v) => ((v << 16) | (v >>> 16)) >>> 0;
const swapTerm = (word, key, m) => {
  const sum = Math.imul(word, key) + Math.imul(swapHalves(word), m.w);
  const product = Math.imul(swapHalves(sum), m.s) >>> 0;
  return (Math.imul(swapHalves(product), m.p) + product) >>> 0;
};
const swapMul = (v, ms) => {
  for (const m of ms) v = Math.imul(swapHalves(v), m) >>> 0;
  return v;
};
const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('').toUpperCase();

function cs64(message, digest) {
  const dv = new DataView(digest.buffer, digest.byteOffset, digest.byteLength);
  const k1 = (dv.getUint32(0, true) | 1) >>> 0;
  const k2 = (dv.getUint32(4, true) | 1) >>> 0;
  const padded = new Uint8Array(Math.ceil(message.length / 8) * 8);
  padded.set(message);
  const w = new DataView(padded.buffer);
  let swapSum = 0, lastSwap = 0, mix = 0, mixSum = 0;
  for (let o = 0; o < padded.length; o += 8) {
    const a = w.getUint32(o, true);
    const b = w.getUint32(o + 4, true);
    const first = swapTerm(a, k1, SWAP_FIRST);
    lastSwap = swapTerm(b, k2, SWAP_SECOND);
    swapSum = (swapSum + first + lastSwap) >>> 0;
    mix = swapMul(Math.imul(mix + a, k1), MIX_FIRST);
    mixSum = (mixSum + mix) >>> 0;
    mix = swapMul(Math.imul(mix + b, k2), MIX_SECOND);
    mixSum = (mixSum + mix) >>> 0;
  }
  const out = new Uint8Array(8);
  const ov = new DataView(out.buffer);
  ov.setUint32(0, lastSwap ^ mix, true);
  ov.setUint32(4, swapSum ^ mixSum, true);
  return out;
}

async function secMsGec() {
  const ticks = Math.floor(Date.now() / 1000) + 11644473600;
  const windowsTicks = BigInt(ticks - (ticks % 300)) * 10000000n;
  const message = new TextEncoder().encode(EDGE_COPYRIGHT + windowsTicks.toString() + TRUSTED_CLIENT_TOKEN);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', message));
  return `${hex(cs64(message, digest))}-${hex(digest)}`;
}

// ---- synthesis ----
const uuid = () => crypto.randomUUID().replaceAll('-', '');
const stamp = () => new Date().toUTCString().replace('GMT', 'GMT+0000 (Coordinated Universal Time)');
const escapeXml = (s) =>
  s.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]);

/** Synthesize `text` (keep it under ~3000 chars) → Uint8Array of MP3. Throws on failure. */
export async function synthesize(text, { voice = 'zh-CN-XiaoxiaoNeural', rate = '+0%', timeoutMs = 25000 } = {}) {
  const url = `${WSS}?TrustedClientToken=${TRUSTED_CLIENT_TOKEN}&Sec-MS-GEC=${await secMsGec()}` +
    `&Sec-MS-GEC-Version=2-${CHROMIUM_VERSION}&ConnectionId=${uuid()}`;
  const resp = await fetch(url, {
    headers: {
      Upgrade: 'websocket',
      Pragma: 'no-cache',
      'Cache-Control': 'no-cache',
      Origin: 'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold',
      'User-Agent': `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${CHROMIUM_MAJOR}.0.0.0 Safari/537.36 Edg/${CHROMIUM_MAJOR}.0.0.0`,
      'Accept-Language': 'en-US,en;q=0.9',
      Cookie: `muid=${uuid().toUpperCase()};`,
    },
  });
  const ws = resp.webSocket;
  if (!ws) throw new Error(`edge-tts handshake failed: HTTP ${resp.status}`);
  ws.accept();

  const chunks = [];
  const done = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('edge-tts timeout')), timeoutMs);
    const finish = (fn, v) => {
      clearTimeout(timer);
      try { ws.close(1000); } catch {}
      fn(v);
    };
    ws.addEventListener('message', (ev) => {
      if (typeof ev.data === 'string') {
        if (ev.data.includes('Path:turn.end')) finish(resolve);
        return;
      }
      // Workers deliver binary frames as Blob (or ArrayBuffer); keep arrival order.
      chunks.push(
        (ev.data instanceof ArrayBuffer ? Promise.resolve(ev.data) : ev.data.arrayBuffer()).then((ab) => {
          const buf = new Uint8Array(ab);
          const headerLen = (buf[0] << 8) | buf[1];
          const header = new TextDecoder().decode(buf.subarray(2, 2 + headerLen));
          return header.includes('Path:audio') ? buf.subarray(2 + headerLen) : new Uint8Array(0);
        })
      );
    });
    ws.addEventListener('close', (ev) => finish(chunks.length ? resolve : reject, new Error(`edge-tts closed ${ev.code} ${ev.reason}`)));
    ws.addEventListener('error', () => finish(reject, new Error('edge-tts socket error')));
  });

  ws.send(
    `X-Timestamp:${stamp()}\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n` +
      `{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"false"},"outputFormat":"${OUTPUT_FORMAT}"}}}}\r\n`
  );
  const ssml =
    `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='en-US'>` +
    `<voice name='${voice}'><prosody pitch='+0Hz' rate='${rate}' volume='+0%'>${escapeXml(text)}</prosody></voice></speak>`;
  ws.send(`X-RequestId:${uuid()}\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:${stamp()}Z\r\nPath:ssml\r\n\r\n${ssml}`);

  await done;
  const parts = await Promise.all(chunks);
  const total = parts.reduce((n, c) => n + c.length, 0);
  if (!total) throw new Error('edge-tts returned no audio');
  const out = new Uint8Array(total);
  let o = 0;
  for (const c of parts) { out.set(c, o); o += c.length; }
  return out;
}
