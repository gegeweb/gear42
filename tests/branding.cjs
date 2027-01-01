const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("branding SVGs are self-contained and keep the icon orange", () => {
  for (const file of [
    "resources/branding/gear42.svg",
    "resources/branding/gear42-icon.svg",
    "resources/branding/favicon.svg",
  ]) {
    const svg = read(file);
    assert.doesNotMatch(svg, /<(?:script|image|font)\b|@import/i, file);
    assert.doesNotMatch(svg, /url\((?!#)/i, file);
  }
  for (const file of [
    "resources/branding/gear42-icon.svg",
    "resources/branding/favicon.svg",
  ]) {
    assert.match(read(file), /<path\s+fill="#F67B29"/i, file);
  }
  const icon = fs.readFileSync(
    path.join(root, "resources/branding/gear42-icon.png"),
  );
  assert.equal(icon.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
});

test("derived Electron icon preserves transparency and the orange reference", async () => {
  const { createCanvas, loadImage } = require("@napi-rs/canvas");
  const image = await loadImage(
    fs.readFileSync(path.join(root, "resources/branding/gear42-icon.png")),
  );
  assert.equal(image.width, 512);
  assert.equal(image.height, 512);
  const context = createCanvas(512, 512).getContext("2d");
  context.drawImage(image, 0, 0);
  assert.equal(context.getImageData(0, 0, 1, 1).data[3], 0);
  assert.deepEqual(
    Array.from(context.getImageData(256, 40, 1, 1).data),
    [246, 123, 41, 255],
  );
});

test("renderer and README point to the validated SVG assets", () => {
  assert.match(read("ui/Gear42Logo.tsx"), /branding\/gear42\.svg\?raw/);
  assert.match(read("index.html"), /branding\/favicon\.svg/);
  assert.match(read("README.md"), /resources\/branding\/gear42\.svg/);
});
