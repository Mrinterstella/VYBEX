import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  detectImageFormatFromMagicBytes,
  resolveSafePrivatePath,
  sanitizeSvgBuffer,
} from "@/lib/storage";

describe("private storage security & image inspection helpers", () => {
  it("prevents directory traversal in private storage path resolution", () => {
    const safe = resolveSafePrivatePath("uploads", "artwork-123.png");
    expect(safe.endsWith(path.join("uploads", "artwork-123.png"))).toBe(true);

    expect(() =>
      resolveSafePrivatePath("uploads", "../../etc/passwd")
    ).toThrow(/Path traversal/);
  });

  it("detects PNG, JPEG, WebP, and SVG magic bytes accurately", () => {
    const pngBuf = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0,
    ]);
    expect(detectImageFormatFromMagicBytes(pngBuf)).toBe("png");

    const jpgBuf = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(detectImageFormatFromMagicBytes(jpgBuf)).toBe("jpeg");

    const webpBuf = Buffer.concat([
      Buffer.from("RIFF", "ascii"),
      Buffer.from([0, 0, 0, 0]),
      Buffer.from("WEBP", "ascii"),
    ]);
    expect(detectImageFormatFromMagicBytes(webpBuf)).toBe("webp");

    const svgBuf = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>', "utf8");
    expect(detectImageFormatFromMagicBytes(svgBuf)).toBe("svg");

    const unknown = Buffer.from("not an image file at all", "utf8");
    expect(detectImageFormatFromMagicBytes(unknown)).toBeNull();
  });

  it("strips dangerous script tags and event handlers from uploaded SVGs", () => {
    const dirty = Buffer.from(
      '<svg onload="alert(1)"><script>fetch("evil")</script><rect onclick="x()" width="10" height="10"/></svg>',
      "utf8"
    );
    const clean = sanitizeSvgBuffer(dirty).toString("utf8");
    expect(clean).not.toContain("<script");
    expect(clean).not.toContain("onload=");
    expect(clean).not.toContain("onclick=");
    expect(clean).toContain("<rect");
  });
});
