import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

// Gera os icones do PWA a partir de um unico desenho vetorial.
// Rodar depois de mudar a marca:  npm run icones

const aqui = path.dirname(fileURLToPath(import.meta.url));
const destino = path.join(aqui, '..', 'public', 'icones');

const MARROM = '#8a5a2b';
const CREME = '#faf7f2';

// Limites do desenho dentro do viewBox de 512, com a espessura do traco da alca
// incluida. Servem para encaixar a cesta no quadro pela fracao desejada em vez
// de um fator de escala adivinhado.
const DESENHO_LADO = 264;
const DESENHO_CENTRO_Y = 240;

/**
 * @param {number} raio   cantos do fundo (0 = quadrado cheio)
 * @param {number} fracao quanto do lado do quadro o desenho deve ocupar
 */
function svg(raio, fracao) {
  const escala = (512 * fracao) / DESENHO_LADO;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <rect width="512" height="512" rx="${raio}" fill="${MARROM}"/>
  <g transform="translate(256 256) scale(${escala}) translate(-256 -${DESENHO_CENTRO_Y})">
    <path d="M176 204 a80 80 0 0 1 160 0" fill="none" stroke="${CREME}" stroke-width="24" stroke-linecap="round"/>
    <path d="M136 212 L376 212 L344 352 Q340 372 320 372 L192 372 Q172 372 168 352 Z" fill="${CREME}"/>
    <path d="M198 244 L208 336 M256 244 L256 336 M314 244 L304 336" fill="none" stroke="${MARROM}" stroke-width="13" stroke-linecap="round"/>
  </g>
</svg>`;
}

// purpose "maskable" precisa de folga: o Android recorta ate 20% de cada lado.
// Por isso o desenho entra menor e o fundo vai ate a borda, sem cantos.
const ICONES = [
  { arquivo: 'icone-192.png', lado: 192, raio: 40, fracao: 0.72 },
  { arquivo: 'icone-512.png', lado: 512, raio: 96, fracao: 0.72 },
  { arquivo: 'icone-512-maskable.png', lado: 512, raio: 0, fracao: 0.54 },
  { arquivo: 'apple-touch-icon.png', lado: 180, raio: 0, fracao: 0.68 },
  { arquivo: 'favicon.png', lado: 64, raio: 10, fracao: 0.8 },
];

await fs.mkdir(destino, { recursive: true });

for (const { arquivo, lado, raio, fracao } of ICONES) {
  await sharp(Buffer.from(svg(raio, fracao)))
    .resize(lado, lado)
    .png()
    .toFile(path.join(destino, arquivo));
  console.log(`${arquivo}  ${lado}x${lado}`);
}

console.log(`\n${ICONES.length} icones gerados em web/public/icones/`);
