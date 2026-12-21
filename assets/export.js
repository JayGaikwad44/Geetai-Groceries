import sharp from "sharp";
import fs from "node:fs";
const dest = "frontend/public/";
for (let [name, cols, rows, base, start] of [
  ["hero", 1, 1, "hero", 0],
  ["other", 1, 2, "hero", 1],
  ["cat", 3, 2, "cat", 0],
  ["nuts", 4, 4, "p", 0],
  ["dal", 4, 4, "p", 16],
]) {
  const file = "assets/" + name + ".png";
  const m = await sharp(file).metadata();
  if (["nuts", "other"].includes(name))
    await sharp(file)
      .resize(420)
      .toFile("assets/" + name + ".jpg");
  let width = Math.floor(m.width / cols),
    height = Math.floor(m.height / rows);
  for (let i = 0; i < cols * rows; i++)
    await sharp(file)
      .extract({
        left: (i % cols) * width,
        top: Math.floor(i / cols) * height,
        width,
        height,
      })
      .webp({ quality: 90 })
      .toFile(dest + base + (i + start) + ".webp");
}
const logo = fs.readFileSync("assets/logo.jpeg");
console.log(
  await sharp(logo)
    .metadata()
    .then(({ width, height }) => [width, height]),
);
fs.writeFileSync(
  dest + "logo.svg",
  '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="64 2 548 594"><clipPath id="brand"><path d="M64 0H612V480H545V565H502V596H64Z"/></clipPath><image width="664" height="604" clip-path="url(#brand)" xlink:href="data:image/jpeg;base64,' +
    logo.toString("base64") +
    '"/></svg>',
);
