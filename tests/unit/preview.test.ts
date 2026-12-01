import { expect, test } from "vitest";
import { previewKind } from "@/lib/preview";

test("images and PDFs preview, everything else does not", () => {
  expect(previewKind("image/png")).toBe("image");
  expect(previewKind("IMAGE/JPEG")).toBe("image");
  expect(previewKind("application/pdf")).toBe("pdf");
  expect(previewKind("image/svg+xml")).toBeNull();
  expect(previewKind("text/html")).toBeNull();
  expect(previewKind("")).toBeNull();
});
