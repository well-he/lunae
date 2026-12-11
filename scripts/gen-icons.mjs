import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const publicDir = path.resolve(__dirname, '..', 'public')
fs.mkdirSync(publicDir, { recursive: true })

const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v))
const mix = (a, b, t) => a + (b - a) * t

function smoothCoverage(distance, edge = 0.9) {
  return 1 - clamp(distance / edge + 0.5)
}

function circleCoverage(x, y, cx, cy, r, edge = 1.1) {
  const d = Math.hypot(x - cx, y - cy) - r
  return smoothCoverage(d, edge)
}

function roundedRectCoverage(x, y, w, h, r, edge = 1.1) {
  const qx = Math.abs(x - w / 2) - (w / 2 - r)
  const qy = Math.abs(y - h / 2) - (h / 2 - r)
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0))
  const inside = Math.min(Math.max(qx, qy), 0)
  const d = outside + inside - r
  return smoothCoverage(d, edge)
}

function render(size, { maskable = false, rounded = true } = {}) {
  const pixels = Buffer.alloc(size * size * 4)
  const scale = maskable ? 0.78 : 1
  const cx = size / 2
  const moonOuter = size * 0.245 * scale
  const moonInner = size * 0.225 * scale
  const moonCx = size * 0.5
  const moonCy = size * 0.5
  const cutCx = moonCx + size * 0.095 * scale
  const cutCy = moonCy - size * 0.05 * scale
  const star1 = { x: size * 0.7, y: size * 0.29, r: size * 0.028 * scale }
  const star2 = { x: size * 0.31, y: size * 0.68, r: size * 0.017 * scale }
  const radius = rounded ? size * 0.225 : 0

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      // 2×2 超采样，边缘更柔和
      let rSum = 0
      let gSum = 0
      let bSum = 0
      let aSum = 0
      for (const [ox, oy] of [
        [0.25, 0.25],
        [0.75, 0.25],
        [0.25, 0.75],
        [0.75, 0.75],
      ]) {
        const px = x + ox
        const py = y + oy
        const t = clamp((px / size) * 0.68 + (py / size) * 0.32)
        let r = mix(250, 193, t)
        let g = mix(166, 52, t)
        let b = mix(188, 94, t)
        // 左上柔光
        const glow = clamp(1 - Math.hypot(px - size * 0.28, py - size * 0.18) / (size * 0.72))
        r = mix(r, 255, glow * 0.16)
        g = mix(g, 233, glow * 0.16)
        b = mix(b, 240, glow * 0.16)

        let alpha = maskable ? 1 : 1
        if (rounded && !maskable) alpha = roundedRectCoverage(px, py, size, size, radius, 1.4)

        const outer = circleCoverage(px, py, moonCx, moonCy, moonOuter, 1.4)
        const cut = circleCoverage(px, py, cutCx, cutCy, moonInner, 1.4)
        const moon = clamp(outer - cut)
        if (moon > 0) {
          r = mix(r, 255, moon)
          g = mix(g, 253, moon)
          b = mix(b, 249, moon)
        }
        const s1 = circleCoverage(px, py, star1.x, star1.y, star1.r, 1.1) * 0.92
        const s2 = circleCoverage(px, py, star2.x, star2.y, star2.r, 1.1) * 0.7
        const star = clamp(s1 + s2)
        if (star > 0) {
          r = mix(r, 255, star)
          g = mix(g, 248, star)
          b = mix(b, 236, star)
        }

        rSum += r
        gSum += g
        bSum += b
        aSum += alpha
      }
      const index = (y * size + x) * 4
      pixels[index] = Math.round(rSum / 4)
      pixels[index + 1] = Math.round(gSum / 4)
      pixels[index + 2] = Math.round(bSum / 4)
      pixels[index + 3] = Math.round((aSum / 4) * 255)
    }
  }
  return pixels
}

const crcTable = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n += 1) {
    let c = n
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

function crc32(buffer) {
  let crc = 0xffffffff
  for (let i = 0; i < buffer.length; i += 1) {
    crc = crcTable[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii')
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length, 0)
  const crcBuffer = Buffer.alloc(4)
  crcBuffer.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0)
  return Buffer.concat([length, typeBuffer, data, crcBuffer])
}

function encodePng(pixels, size) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  const raw = Buffer.alloc((size * 4 + 1) * size)
  for (let y = 0; y < size; y += 1) {
    raw[y * (size * 4 + 1)] = 0
    pixels.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4)
  }
  const idat = zlib.deflateSync(raw, { level: 9 })
  return Buffer.concat([signature, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))])
}

function writeIcon(name, size, options) {
  const png = encodePng(render(size, options), size)
  fs.writeFileSync(path.join(publicDir, name), png)
  console.log(`wrote public/${name} (${png.length} bytes)`)
}

writeIcon('pwa-192x192.png', 192)
writeIcon('pwa-512x512.png', 512)
writeIcon('maskable-512x512.png', 512, { maskable: true, rounded: false })
writeIcon('apple-touch-icon.png', 180, { rounded: false })

const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Lunae 月月">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#F9A3BA"/>
      <stop offset="1" stop-color="#C73A63"/>
    </linearGradient>
    <mask id="moon">
      <rect width="64" height="64" fill="black"/>
      <circle cx="30" cy="32" r="16" fill="white"/>
      <circle cx="36.5" cy="28.5" r="14.5" fill="black"/>
      <circle cx="46" cy="18" r="1.7" fill="white"/>
      <circle cx="18.5" cy="45" r="1" fill="white"/>
    </mask>
  </defs>
  <rect width="64" height="64" rx="15" fill="url(#g)"/>
  <rect width="64" height="64" rx="15" fill="white" mask="url(#moon)"/>
</svg>
`
fs.writeFileSync(path.join(publicDir, 'favicon.svg'), favicon)
console.log('wrote public/favicon.svg')
