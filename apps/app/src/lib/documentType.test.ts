import { describe, expect, it } from "vitest";
import { documentType } from "./api";

const text = (value: string) => new TextEncoder().encode(value);

describe("documentType", () => {
  it("knows the three types the API stores", () => {
    expect(documentType(text("%PDF-1.7\n"))).toBe("application/pdf");
    expect(documentType(Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0))).toBe("image/png");
    expect(documentType(Uint8Array.of(0xff, 0xd8, 0xff, 0xe0))).toBe("image/jpeg");
  });

  it.each([
    ["html", text("<!doctype html><script>1</script>")],
    ["zip (also docx, xlsx)", Uint8Array.of(0x50, 0x4b, 0x03, 0x04)],
    ["mp3", text("ID3\u0003")],
    ["mp4", Uint8Array.of(0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70)],
    ["svg", text("<svg xmlns='http://www.w3.org/2000/svg'/>")],
    ["empty", new Uint8Array()],
  ])("refuses %s, whatever its name says", (_name, bytes) => {
    expect(documentType(bytes)).toBeUndefined();
  });
});
