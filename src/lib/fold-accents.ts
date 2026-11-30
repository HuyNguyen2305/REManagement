// Accent-insensitive: "nguyen" finds "Nguyễn", "den" finds "đèn". NFD splits accents off their letters; đ has no decomposition.
export const foldAccents = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
