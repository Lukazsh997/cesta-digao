import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { config } from '../config.js';

// Dois tamanhos: o card do catalogo no celular e a visualizacao ampliada.
const TAMANHOS = [
  { sufixo: '400', lado: 400, qualidade: 80 },
  { sufixo: '1200', lado: 1200, qualidade: 82 },
];

/**
 * Converte o arquivo enviado para WebP em dois tamanhos e devolve o nome base.
 * O nome base e o que vai para produtos.foto_path.
 */
export async function salvarFoto(buffer) {
  const base = `${Date.now().toString(36)}-${crypto.randomBytes(6).toString('hex')}`;

  for (const { sufixo, lado, qualidade } of TAMANHOS) {
    await sharp(buffer)
      // rotate() sem argumento aplica a orientacao do EXIF. Sem isso a foto
      // tirada em pe pelo celular chega deitada.
      .rotate()
      .resize(lado, lado, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: qualidade })
      .toFile(path.join(config.uploadsDir, `${base}-${sufixo}.webp`));
  }

  return base;
}

export async function removerFoto(base) {
  if (!base) return;
  await Promise.all(
    TAMANHOS.map(({ sufixo }) =>
      fs.rm(path.join(config.uploadsDir, `${base}-${sufixo}.webp`), { force: true }),
    ),
  );
}

export function urlsDaFoto(base) {
  if (!base) return null;
  return {
    pequena: `/uploads/${base}-400.webp`,
    grande: `/uploads/${base}-1200.webp`,
  };
}
