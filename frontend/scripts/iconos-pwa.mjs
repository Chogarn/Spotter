// Genera todos los íconos de Spotter desde un solo dibujo: una barra cargada con discos rojos
// sobre tinta (decisión 166; antes, el disco rojo del logo solo).
// - App instalable (PWA): el fondo llega a los bordes, sin esquinas redondeadas, porque Android y
//   el iPhone recortan el ícono con su propia forma. La barra queda dentro del círculo central del
//   80 %, que Android nunca recorta ("maskable").
// - Pestaña del navegador (icon.svg y favicon.ico): con las esquinas redondeadas.
// Uso (dentro del contenedor del frontend): node scripts/iconos-pwa.mjs
import { writeFile } from "node:fs/promises";
import sharp from "sharp";

const dibujo = (radio) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="${radio}" fill="#172033"/>
  <rect x="8" y="29.5" width="48" height="5" rx="2" fill="#E9ECEE"/>
  <rect x="19" y="15" width="8" height="34" rx="3" fill="#D7263D"/>
  <rect x="37" y="15" width="8" height="34" rx="3" fill="#D7263D"/>
  <rect x="11.5" y="21" width="6" height="22" rx="2.5" fill="#D7263D"/>
  <rect x="46.5" y="21" width="6" height="22" rx="2.5" fill="#D7263D"/>
</svg>
`;

const png = (svg, lado) =>
  sharp(Buffer.from(svg), { density: 72 * (lado / 64) * 2 }).resize(lado, lado).png();

const app = dibujo(0);
for (const [archivo, lado] of [
  ["public/icon-barra-192.png", 192],
  ["public/icon-barra-512.png", 512],
  ["src/app/apple-icon.png", 180],
]) {
  await png(app, lado).toFile(archivo);
  console.log(`${archivo} (${lado} px)`);
}

const pestana = dibujo(14);
await writeFile("src/app/icon.svg", pestana);
console.log("src/app/icon.svg");

// favicon.ico: una cabecera, una entrada de 16 bytes por tamaño y después los PNG.
const lados = [16, 32, 48];
const imagenes = await Promise.all(lados.map((lado) => png(pestana, lado).ensureAlpha().toBuffer()));
const cabecera = Buffer.alloc(6 + 16 * lados.length);
cabecera.writeUInt16LE(1, 2);
cabecera.writeUInt16LE(lados.length, 4);
let inicio = cabecera.length;
imagenes.forEach((imagen, i) => {
  const entrada = 6 + 16 * i;
  cabecera.writeUInt8(lados[i], entrada);
  cabecera.writeUInt8(lados[i], entrada + 1);
  cabecera.writeUInt16LE(1, entrada + 4);
  cabecera.writeUInt16LE(32, entrada + 6);
  cabecera.writeUInt32LE(imagen.length, entrada + 8);
  cabecera.writeUInt32LE(inicio, entrada + 12);
  inicio += imagen.length;
});
await writeFile("src/app/favicon.ico", Buffer.concat([cabecera, ...imagenes]));
console.log(`src/app/favicon.ico (${lados.join(", ")} px)`);
