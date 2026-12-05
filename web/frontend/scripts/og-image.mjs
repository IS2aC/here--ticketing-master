// Image de partage du site (aperçu des liens sur WhatsApp, Facebook) : src/app/opengraph-image.jpg (JPEG : WhatsApp ignore les aperçus de plus de 300 Ko).
// À relancer si la signature ou les billets de la vitrine changent : node scripts/og-image.mjs
import { Canvas, FontLibrary, loadImage } from "skia-canvas";

const root = new URL("..", import.meta.url).pathname;
const fonts = `${root}src/styles/brand/fonts/`;
// eslint-disable-next-line react-hooks/rules-of-hooks -- FontLibrary.use de skia-canvas, pas un hook React
FontLibrary.use("Poppins", [`${fonts}Poppins-ExtraBold.ttf`, `${fonts}Poppins-Medium.ttf`]);

const W = 1200;
const H = 630;
const canvas = new Canvas(W, H);
const ctx = canvas.getContext("2d");

ctx.fillStyle = "#0B0B0B";
ctx.fillRect(0, 0, W, H);

const logo = await loadImage(`${root}public/brand/logo-negatif.svg`);
ctx.drawImage(logo, 72, 64, 150, (150 * 236) / 551);

ctx.textBaseline = "alphabetic";
ctx.font = "800 74px Poppins";
const lines = [
  ["Vous invitez.", "#FFFFFF"],
  ["Here! s'occupe", "#FFFFFF"],
  ["du reste.", "#FF4D3D"],
];
lines.forEach(([text, color], i) => {
  ctx.fillStyle = color;
  ctx.fillText(text, 72, 270 + i * 84);
});

ctx.font = "500 26px Poppins";
ctx.fillStyle = "#B5B5B5";
ctx.fillText("Cartes d'invitation, relances WhatsApp,", 72, 510);
ctx.fillText("accueil des invités au QR code.", 72, 548);

// Deux billets générés, en éventail, à droite.
async function card(file, x, y, angle) {
  const img = await loadImage(`${root}public/images/billets/${file}`);
  const w = 300;
  const h = 375;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((angle * Math.PI) / 180);
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 18;
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
}
await card("dot-aicha-yao-billet.webp", 880, 320, -7);
await card("mariage-bordeaux.webp", 1010, 340, 6);

await canvas.toFile(`${root}src/app/opengraph-image.jpg`, { quality: 0.88 });
console.log("src/app/opengraph-image.jpg");
