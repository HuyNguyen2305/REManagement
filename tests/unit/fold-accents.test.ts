import { expect, test } from "vitest";
import { foldAccents } from "@/lib/fold-accents";

test("Vietnamese accents are ignored, including đ", () => {
  expect(foldAccents("Nguyễn Thị Đèn")).toBe("nguyen thi den");
  expect(foldAccents("Phòng khách — ánh sáng")).toBe("phong khach — anh sang");
});

test("composed and decomposed accents fold the same", () => {
  expect(foldAccents("ế")).toBe(foldAccents("ế"));
  expect(foldAccents("ế")).toBe("e");
});

test("plain text only changes case", () => {
  expect(foldAccents("Hotel Lobby 2")).toBe("hotel lobby 2");
});
