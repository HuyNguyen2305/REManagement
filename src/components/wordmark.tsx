import Image from "next/image";
import dark from "@/assets/wordmark-dark.png";
import light from "@/assets/wordmark-light.png";

// REMSTUDIO as a picture: the Nothing 5x7 licence allows images of the font, not serving it as a web font.
// "auto" follows the OS theme (dark ink on the light ground, light ink on the dark ground); "light" is for dark heroes like sign-in; "dark" for paper.
export function Wordmark({
  tone = "auto",
  className = "h-4",
}: {
  tone?: "auto" | "dark" | "light";
  className?: string;
}) {
  const cls = `w-auto ${className}`;
  if (tone === "light")
    return <Image src={light} alt="REMSTUDIO" className={cls} />;
  if (tone === "dark")
    return <Image src={dark} alt="REMSTUDIO" className={cls} />;
  return (
    <>
      <Image src={dark} alt="REMSTUDIO" className={`${cls} dark:hidden`} />
      <Image
        src={light}
        alt=""
        aria-hidden
        className={`${cls} hidden dark:block`}
      />
    </>
  );
}
