// Genera los íconos PNG de la app instalable (PWA): una barra cargada con discos rojos sobre
// tinta (decisión 166; antes, el disco rojo del logo solo). El fondo llega a los bordes, sin
// esquinas redondeadas: Android y el iPhone recortan el ícono con su propia forma. La barra
// queda dentro del círculo central del 80 %, que Android nunca recorta ("maskable").
// Uso (dentro del contenedor del frontend): node scripts/iconos-pwa.mjs
import sharp from "sharp";

const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" fill="#172033"/>
  <rect x="8" y="29.5" width="48" height="5" rx="2" fill="#E9ECEE"/>
  <rect x="19" y="15" width="8" height="34" rx="3" fill="#D7263D"/>
  <rect x="37" y="15" width="8" height="34" rx="3" fill="#D7263D"/>
  <rect x="11.5" y="21" width="6" height="22" rx="2.5" fill="#D7263D"/>
  <rect x="46.5" y="21" width="6" height="22" rx="2.5" fill="#D7263D"/>
</svg>`);

const salidas = [
  ["public/icon-192.png", 192],
  ["public/icon-512.png", 512],
  ["src/app/apple-icon.png", 180],
];

for (const [archivo, lado] of salidas) {
  await sharp(svg, { density: 72 * (lado / 64) * 2 }).resize(lado, lado).png().toFile(archivo);
  console.log(`${archivo} (${lado} px)`);
}
