import { expect, test } from "vitest";
import { orderEntries } from "@/lib/files-order";

const at = (n: number) => new Date(2026, 11, n);
const files = [
  { name: "c.pdf", createdAt: at(3) },
  { name: "a.pdf", createdAt: at(1) },
];
const links = [{ title: "Bảng giá", createdAt: at(2) }];
const names = (e: { name: string }[]) => e.map((x) => x.name);

test("oldest first is the default order: files and links mixed by the day they were added", () => {
  expect(names(orderEntries(files, links, "oldest"))).toEqual([
    "a.pdf",
    "Bảng giá",
    "c.pdf",
  ]);
});

test("newest first and by name (Vietnamese letters sort with their base letter)", () => {
  expect(names(orderEntries(files, links, "newest"))).toEqual([
    "c.pdf",
    "Bảng giá",
    "a.pdf",
  ]);
  expect(names(orderEntries(files, links, "name"))).toEqual([
    "a.pdf",
    "Bảng giá",
    "c.pdf",
  ]);
});

test("a card that keeps N keeps the newest N, then shows them oldest first", () => {
  const out = orderEntries(files, links, "oldest", 2);
  expect(names(out)).toEqual(["Bảng giá", "c.pdf"]);
});

test("keeping 0 (nine folders fill the card) leaves nothing; keeping more than there are changes nothing", () => {
  expect(orderEntries(files, links, "oldest", 0)).toEqual([]);
  expect(orderEntries(files, links, "oldest", 9)).toHaveLength(3);
});

test("added at the same moment: files stay before links, in the order given", () => {
  const same = orderEntries(
    [{ name: "f", createdAt: at(5) }],
    [{ title: "l", createdAt: at(5) }],
    "oldest",
  );
  expect(names(same)).toEqual(["f", "l"]);
});

test("each entry is a file or a link, never both", () => {
  const [first, second] = orderEntries(files.slice(1), links, "oldest");
  expect(first.file?.name).toBe("a.pdf");
  expect(first.link).toBeNull();
  expect(second.file).toBeNull();
  expect(second.link?.title).toBe("Bảng giá");
});
