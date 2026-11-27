// Genera los íconos PNG de la PWA a partir del logotipo SVG.
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
const mark = (pad) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="${pad ? 0 : 112}" fill="#17352A"/>
<g transform="translate(${pad ? 96 : 0} ${pad ? 96 : 0}) scale(${pad ? 0.625 : 1})"><g transform="scale(16)"><path d="M10 18.5a6 6 0 0 0 10.6 3.4M22 13.5A6 6 0 0 0 11.4 10.1" fill="none" stroke="#C2EA6A" stroke-width="2.4" stroke-linecap="round"/><path d="M20.2 18.8l.6 3.3 3.2-1M11.8 13.2l-.6-3.3-3.2 1" fill="none" stroke="#C2EA6A" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></g></g></svg>`;
mkdirSync('public/icons', { recursive: true });
await sharp(Buffer.from(mark(false))).resize(192).png().toFile('public/icons/icon-192.png');
await sharp(Buffer.from(mark(false))).resize(512).png().toFile('public/icons/icon-512.png');
await sharp(Buffer.from(mark(true))).resize(512).png().toFile('public/icons/icon-maskable-512.png');
await sharp(Buffer.from(mark(true))).resize(180).png().toFile('public/icons/apple-touch-icon.png');
console.log('Íconos generados');
