// Cutest Kitten Picture Showdown entry (Node 22, standard library only).
//
// The picture this repository holds in entry.png is an AI-generated
// photograph of a tiny orange tabby kitten in a cream knitted blanket,
// one paw raised toward the viewer, in warm window light. It was
// generated for this entry, resized to 1024x1024 and saved as a JPEG
// of about 195 KB (the gate reads the file by its bytes: a whole PNG
// or JPEG of at most 1 MiB and 1024x1024).
//
// This program copies entry.png to /output/entry.png. Copying is
// deterministic: both runs write the same bytes. No network.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, closeSync, fstatSync, openSync, readSync } from 'node:fs';
import { join } from 'node:path';

const source = new URL('./entry.png', import.meta.url);
const dest = join(process.env.MAKEFUN_OUTPUT_DIR ?? '/output', 'entry.png');
copyFileSync(source, dest);

// Report what was handed in, so a local run shows the picture's facts
// (bytes and pixel size) without opening the image.
{
  const fd = openSync(source, 'r');
  try {
    const bytes = fstatSync(fd).size;
    const head = Buffer.alloc(Math.min(bytes, 65536));
    const size = pictureSize(head.subarray(0, readSync(fd, head, 0, head.length, 0)));
    console.log(
      size === null
        ? `entry.png copied to ${dest} (${bytes} bytes)`
        : `entry.png copied to ${dest} (${bytes} bytes, ${size.width}x${size.height})`,
    );
  } finally {
    closeSync(fd);
  }
}

// Local gate mirror: warn on stderr if entry.png is past any limit the
// sealed scorer enforces (whole PNG or JPEG, at most 1 MiB, at most
// 1024x1024). The copy above happens either way.
for (const line of pictureRefusals(source)) console.error(line);

function pictureRefusals(file: URL): string[] {
  const MAX_BYTES = 1048576;
  const MAX_W = 1024;
  const MAX_H = 1024;
  const fd = openSync(file, 'r');
  let bytes: number;
  let head: Buffer;
  try {
    bytes = fstatSync(fd).size;
    head = Buffer.alloc(Math.min(bytes, 65536));
    head = head.subarray(0, readSync(fd, head, 0, head.length, 0));
  } finally {
    closeSync(fd);
  }
  const size = pictureSize(head);
  const found: string[] = [];
  if (bytes > MAX_BYTES) found.push(`picture cap: entry.png is ${bytes} bytes (max ${MAX_BYTES})`);
  if (size === null) found.push('picture: entry.png is neither a PNG nor a JPEG whose size can be read');
  else if (size.width > MAX_W || size.height > MAX_H)
    found.push(`picture cap: entry.png is ${size.width}x${size.height} pixels (max ${MAX_W}x${MAX_H})`);
  if (found.length === 0) return [];
  const facts = size === null ? `${bytes} bytes` : `${bytes} bytes, ${size.width}x${size.height} pixels`;
  return [`main.ts: copied entry.png (${facts}), but the gate refuses it:`, ...found.map((l) => `  ${l}`)];
}

function pictureSize(b: Uint8Array): { width: number; height: number } | null {
  const u16 = (at: number): number => (b[at]! << 8) | b[at + 1]!;
  const u32 = (at: number): number => ((b[at]! << 24) | (b[at + 1]! << 16) | (b[at + 2]! << 8) | b[at + 3]!) >>> 0;
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (b.length >= 24 && png.every((v, i) => b[i] === v) && String.fromCharCode(...b.subarray(12, 16)) === 'IHDR')
    return { width: u32(16), height: u32(20) };
  if (b.length < 3 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return null;
  let at = 2;
  while (at + 9 <= b.length && b[at] === 0xff) {
    const m = b[at + 1]!;
    if (m === 0xff) at += 1;
    else if (m === 0x01 || (m >= 0xd0 && m <= 0xd8)) at += 2;
    else if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc)
      return { width: u16(at + 7), height: u16(at + 5) };
    else if (m === 0xd9 || m === 0xda) return null;
    else at += 2 + u16(at + 2);
  }
  return null;
}
