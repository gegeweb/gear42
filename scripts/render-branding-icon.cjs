const fs = require("node:fs");
const path = require("node:path");
const { createCanvas, loadImage } = require("@napi-rs/canvas");

const branding = path.join(__dirname, "..", "resources", "branding");
const sourcePath = path.join(branding, "gear42-icon.svg");
const outputPath = path.join(branding, "gear42-icon.png");

async function render() {
  const source = fs.readFileSync(sourcePath, "utf8");
  const sizedSource = source.replace(
    "<svg ",
    '<svg width="1024" height="1024" ',
  );
  if (sizedSource === source)
    throw new Error("Unable to set SVG rasterization dimensions");

  const image = await loadImage(Buffer.from(sizedSource));
  const canvas = createCanvas(512, 512);
  canvas.getContext("2d").drawImage(image, 0, 0, 512, 512);
  fs.writeFileSync(outputPath, canvas.toBuffer("image/png"));
}

render().catch((error) => {
  console.error("Unable to render the Gear42 Electron icon:", error);
  process.exitCode = 1;
});
