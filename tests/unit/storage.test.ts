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

  it("strips DTD/ENTITY, nested scripts, dangerous elements, external URLs, and unsafe styles", () => {
    const dirty = Buffer.from(
      `<?xml version="1.0"?>
      <?xml-stylesheet type="text/xsl" href="evil.xsl"?>
      <!DOCTYPE svg [ <!ENTITY xxe SYSTEM "file:///etc/passwd"> ]>
      <svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
        <!-- hidden comment -->
        <scr<script>ipt>alert(1)</script>
        <svg:script>alert(2)</svg:script>
        <foreignObject><div>html</div></foreignObject>
        <iframe src="https://evil.example"></iframe>
        <feImage href="https://evil.example/a.png"/>
        <animate attributeName="href" values="javascript:alert(3)"/>
        <style>@import url("https://evil.example/x.css"); rect { fill: red; background: url(https://evil.example/bg.png); }</style>
        <a href="javascript:alert(4)"><text>bad</text></a>
        <image xlink:href="https://evil.example/track.png" width="10" height="10"/>
        <use href="#safe-shape"/>
        <rect id="safe-shape" style="fill: url(https://evil.example/p.svg); stroke: #000;" width="20" height="20"/>
      </svg>`,
      "utf8"
    );
    const clean = sanitizeSvgBuffer(dirty).toString("utf8");
    expect(clean).not.toMatch(/<!DOCTYPE|<!ENTITY/i);
    expect(clean).not.toMatch(/xml-stylesheet/i);
    expect(clean).not.toMatch(/<!--/);
    expect(clean).not.toMatch(/<(svg:)?script/i);
    expect(clean).not.toMatch(/foreignObject|iframe|feImage|animate/i);
    expect(clean).not.toMatch(/javascript:|@import|evil\.example/i);
    expect(clean).toContain('href="#safe-shape"');
    expect(clean).toContain("<rect");
  });
});
