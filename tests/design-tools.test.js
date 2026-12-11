import test from "node:test";
import assert from "node:assert/strict";
import { createIco } from "../lib/favicon.js";
import { buildClipPath, buildGradientCss } from "../lib/css-generators.js";
import { crc32, createZip } from "../lib/zip.js";

test("favicon ICO includes each PNG image directory entry", () => {
  const ico = createIco([
    { size: 16, data: new Uint8Array([1, 2, 3]) },
    { size: 32, data: new Uint8Array([4, 5]) },
  ]);
  const view = new DataView(ico.buffer);

  assert.equal(view.getUint16(2, true), 1);
  assert.equal(view.getUint16(4, true), 2);
  assert.equal(view.getUint8(6), 16);
  assert.equal(view.getUint8(22), 32);
  assert.equal(view.getUint32(18, true), 38);
  assert.equal(view.getUint32(34, true), 41);
  assert.deepEqual([...ico.slice(41)], [4, 5]);
});

test("ZIP archive stores files with valid CRC and central directory records", () => {
  const encoder = new TextEncoder();
  const content = encoder.encode("hello");
  const archive = createZip([{ name: "app/icon.txt", data: content }]);
  const view = new DataView(archive.buffer);
  const nameLength = view.getUint16(26, true);
  const contentOffset = 30 + nameLength;
  const centralOffset = contentOffset + content.length;

  assert.equal(crc32(encoder.encode("123456789")), 0xcbf43926);
  assert.equal(view.getUint32(0, true), 0x04034b50);
  assert.equal(view.getUint32(14, true), crc32(content));
  assert.equal(view.getUint32(centralOffset, true), 0x02014b50);
  assert.equal(view.getUint32(archive.length - 22, true), 0x06054b50);
});

test("gradient builder creates supported syntax and rejects invalid colors", () => {
  const stops = [
    { color: "#123", position: 0 },
    { color: "#abcdef", position: 100 },
  ];
  assert.equal(
    buildGradientCss({ type: "linear", angle: 90, stops }),
    "linear-gradient(90deg, #123 0%, #abcdef 100%)",
  );
  assert.equal(
    buildGradientCss({ type: "radial", radialPosition: "top", stops }),
    "radial-gradient(circle at top, #123 0%, #abcdef 100%)",
  );
  assert.throws(
    () => buildGradientCss({ type: "linear", angle: 0, stops: [{ color: "#12345", position: 0 }, stops[1]] }),
    /hexadecimal colors/,
  );
});

test("clip-path builder clamps coordinates and supports preset shapes", () => {
  assert.equal(buildClipPath({ shape: "circle", size: 45 }), "circle(45% at 50% 50%)");
  assert.equal(
    buildClipPath({ shape: "ellipse", size: 40 }),
    "ellipse(40% 26% at 50% 50%)",
  );
  assert.equal(
    buildClipPath({
      shape: "polygon",
      points: [{ x: -5, y: 0 }, { x: 100, y: 50 }, { x: 50, y: 120 }],
    }),
    "polygon(0% 0%, 100% 50%, 50% 100%)",
  );
});
