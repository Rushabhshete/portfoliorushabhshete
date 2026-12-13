// Run with `node scripts/gen-mask.mjs` to regenerate the offline 720x360 mask.
// The coarse polygon outlines are intentionally self-contained and network-free.

import { writeFile } from "node:fs/promises";
import { deflateSync } from "node:zlib";

const width = 720;
const height = 360;
const output = new URL("../public/earth-mask.png", import.meta.url);

const landPolygons = [
  [[-168, 70], [-150, 72], [-132, 66], [-124, 56], [-128, 48], [-124, 40], [-117, 32], [-108, 24], [-97, 17], [-88, 16], [-82, 25], [-80, 31], [-73, 42], [-65, 48], [-60, 55], [-76, 62], [-96, 69], [-120, 73], [-145, 72]],
  [[-52, 60], [-44, 60], [-20, 72], [-30, 82], [-48, 84], [-62, 76]],
  [[-81, 12], [-70, 10], [-61, 6], [-52, -2], [-46, -8], [-40, -18], [-48, -29], [-54, -39], [-66, -55], [-72, -45], [-76, -25], [-80, -5]],
  [[-11, 36], [-8, 44], [-2, 50], [8, 55], [22, 61], [37, 69], [55, 72], [75, 75], [98, 76], [120, 72], [142, 67], [160, 61], [174, 53], [160, 47], [146, 44], [137, 36], [128, 33], [122, 24], [116, 19], [110, 10], [104, 3], [97, 7], [91, 20], [84, 23], [79, 9], [73, 7], [69, 18], [63, 24], [56, 27], [49, 30], [43, 37], [34, 41], [28, 37], [20, 34], [12, 36], [4, 43], [-2, 43]],
  [[-17, 36], [-4, 37], [10, 34], [25, 32], [34, 21], [43, 11], [50, 1], [43, -12], [39, -21], [30, -34], [18, -35], [11, -26], [3, -17], [-4, -5], [-10, 6], [-16, 20]],
  [[112, -11], [130, -11], [146, -17], [153, -27], [150, -39], [138, -43], [125, -39], [115, -31], [113, -22]],
  [[47, -13], [50, -16], [49, -25], [45, -24]],
  [[130, 33], [136, 34], [141, 40], [145, 44], [141, 46], [137, 42]],
  [[95, 5], [108, 5], [116, -2], [113, -8], [105, -7], [99, -3]],
];

const isInsidePolygon = (longitude, latitude, polygon) => {
  let inside = false;
  for (let index = 0, previous = polygon.length - 1; index < polygon.length; previous = index, index += 1) {
    const [x1, y1] = polygon[index];
    const [x2, y2] = polygon[previous];
    const crosses = (y1 > latitude) !== (y2 > latitude);
    if (crosses && longitude < ((x2 - x1) * (latitude - y1)) / (y2 - y1) + x1) {
      inside = !inside;
    }
  }
  return inside;
};

const pixels = Buffer.alloc(width * height * 4);
for (let y = 0; y < height; y += 1) {
  const latitude = 90 - ((y + 0.5) / height) * 180;
  for (let x = 0; x < width; x += 1) {
    const longitude = -180 + ((x + 0.5) / width) * 360;
    let land = false;
    for (const polygon of landPolygons) {
      if (isInsidePolygon(longitude, latitude, polygon)) {
        land = true;
        break;
      }
    }
    const offset = (y * width + x) * 4;
    pixels[offset] = land ? 255 : 0;
    pixels[offset + 1] = land ? 255 : 0;
    pixels[offset + 2] = land ? 255 : 0;
    pixels[offset + 3] = 255;
  }
}

const crcTable = new Uint32Array(256);
for (let index = 0; index < crcTable.length; index += 1) {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  crcTable[index] = value >>> 0;
}

const crc32 = (buffer) => {
  let value = 0xffffffff;
  for (const byte of buffer) value = crcTable[(value ^ byte) & 0xff] ^ (value >>> 8);
  return (value ^ 0xffffffff) >>> 0;
};

const chunk = (type, data) => {
  const name = Buffer.from(type, "ascii");
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, checksum]);
};

const header = Buffer.alloc(13);
header.writeUInt32BE(width, 0);
header.writeUInt32BE(height, 4);
header[8] = 8;
header[9] = 6;

const scanlines = Buffer.alloc(height * (width * 4 + 1));
for (let y = 0; y < height; y += 1) {
  const rowOffset = y * (width * 4 + 1);
  scanlines[rowOffset] = 0;
  pixels.copy(scanlines, rowOffset + 1, y * width * 4, (y + 1) * width * 4);
}

const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", header),
  chunk("IDAT", deflateSync(scanlines)),
  chunk("IEND", Buffer.alloc(0)),
]);

await writeFile(output, png);
console.log(`Generated ${width}x${height} offline equirectangular land mask: ${output.pathname}`);
