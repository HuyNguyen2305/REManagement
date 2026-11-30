import Image from "next/image";
import dark from "@/assets/wordmark-dark.png";
import light from "@/assets/wordmark-light.png";

// REMSTUDIO as a picture: the Nothing 5x7 licence allows images of the font, not serving it as a web font.
// tone "auto" follows the OS theme; "light" is for dark backgrounds like the sign-in hero.
export function Wordmark({
  tone = "auto",
  className = "h-4",
}: {
  tone?: "auto" | "light";
  className?: string;
}) {
  const cls = `w-auto ${className}`;
  return tone === "light" ? (
    <Image src={light} alt="REMSTUDIO" className={cls} />
  ) : (
    <>
      <Image src={dark} alt="REMSTUDIO" className={`${cls} dark:hidden`} />
      <Image
        src={light}
        alt="REMSTUDIO"
        className={`${cls} hidden dark:block`}
      />
    </>
  );
}
