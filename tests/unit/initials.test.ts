import { expect, test } from "vitest";
import { initials } from "@/lib/initials";

test("first and last word, accents kept", () => {
  expect(initials("Nguyễn Văn An")).toBe("NA");
  expect(initials("Aleksandra Wiśniewska-Kowalczyk")).toBe("AW");
});

test("one word, one letter", () => {
  expect(initials("Jo")).toBe("J");
  expect(initials("testerdummy317")).toBe("T");
});

test("suffixes are skipped", () => {
  expect(initials("Robert Montgomery III")).toBe("RM");
});

test("emoji-first and empty names don't break", () => {
  expect(initials("👩‍💻 Dev")).toBe("👩‍💻D");
  expect(initials("   ")).toBe("?");
});

test("decomposed accents give the same letters", () => {
  expect(initials("Ế Bê".normalize("NFD"))).toBe(initials("Ế Bê"));
});
