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

/* ---------- splash do iOS ---------- */

// O iOS ignora background_color e icons do manifest na abertura do app: sem
// apple-touch-startup-image a tela fica branca ate o primeiro desenho. E a
// imagem so e usada se o tamanho bater EXATAMENTE com a tela do aparelho, por
// isso uma por tela, escolhida por media query.
//
// So retrato: o manifest trava orientation em portrait.
// [largura CSS, altura CSS, densidade]
const TELAS = [
  [440, 956, 3], // iPhone 16 Pro Max
  [402, 874, 3], // iPhone 16 Pro
  [430, 932, 3], // iPhone 14 Pro Max, 15/16 Plus, 15 Pro Max
  [393, 852, 3], // iPhone 14 Pro, 15, 15 Pro, 16
  [428, 926, 3], // iPhone 12/13 Pro Max, 14 Plus
  [390, 844, 3], // iPhone 12, 12 Pro, 13, 13 Pro, 14
  [375, 812, 3], // iPhone X, XS, 11 Pro, 12 mini, 13 mini
  [414, 896, 3], // iPhone XS Max, 11 Pro Max
  [414, 896, 2], // iPhone XR, 11
  [414, 736, 3], // iPhone 6/7/8 Plus
  [375, 667, 2], // iPhone 6/7/8, SE 2a e 3a geracao
  [320, 568, 2], // iPhone SE 1a geracao
  [1032, 1376, 2], // iPad Pro 13" (M4)
  [1024, 1366, 2], // iPad Pro 12,9"
  [834, 1210, 2], // iPad Pro 11" (M4)
  [834, 1194, 2], // iPad Pro 11"
  [820, 1180, 2], // iPad Air 10,9", iPad 10a geracao
  [810, 1080, 2], // iPad 10,2"
  [768, 1024, 2], // iPad 9,7", iPad mini ate a 5a geracao
  [744, 1133, 2], // iPad mini 6a geracao em diante
];

const destinoSplash = path.join(aqui, '..', 'public', 'splash');
const indexHtml = path.join(aqui, '..', 'index.html');

// Fundo igual ao background_color do manifest e ao fundo do app, para a troca
// da splash para a primeira tela nao piscar.
function splash(largura, altura) {
  const icone = Math.round(Math.min(largura, altura) * 0.28);
  const x = Math.round((largura - icone) / 2);
  // Um pouco acima do centro, onde o olho espera o logo.
  const y = Math.round(altura * 0.44 - icone / 2);
  const desenho = svg(Math.round(icone * 0.19), 0.72)
    .replace('width="512" height="512"', `x="${x}" y="${y}" width="${icone}" height="${icone}"`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${largura}" height="${altura}">
  <rect width="100%" height="100%" fill="${CREME}"/>
  ${desenho}
</svg>`;
}

await fs.rm(destinoSplash, { recursive: true, force: true });
await fs.mkdir(destinoSplash, { recursive: true });

const links = [];
for (const [w, h, dpr] of TELAS) {
  const largura = w * dpr;
  const altura = h * dpr;
  const arquivo = `splash-${largura}x${altura}.png`;

  await sharp(Buffer.from(splash(largura, altura)))
    .png({ compressionLevel: 9, palette: true })
    .toFile(path.join(destinoSplash, arquivo));

  links.push(
    `    <link rel="apple-touch-startup-image" href="/splash/${arquivo}" ` +
      `media="(device-width: ${w}px) and (device-height: ${h}px) and ` +
      `(-webkit-device-pixel-ratio: ${dpr}) and (orientation: portrait)" />`,
  );
  console.log(`${arquivo}  ${w}x${h} @${dpr}x`);
}

// Reescreve so o trecho entre os marcadores; o resto do index.html e manual.
const INICIO = '<!-- splash:inicio (gerado por npm run icones) -->';
const FIM = '<!-- splash:fim -->';
const html = await fs.readFile(indexHtml, 'utf8');
const de = html.indexOf(INICIO);
const ate = html.indexOf(FIM);
if (de === -1 || ate === -1) {
  throw new Error(`index.html sem os marcadores ${INICIO} ... ${FIM}`);
}
const novo = `${html.slice(0, de + INICIO.length)}\n${links.join('\n')}\n    ${html.slice(ate)}`;
await fs.writeFile(indexHtml, novo);

console.log(`\n${TELAS.length} splash screens em web/public/splash/ e links atualizados no index.html`);
