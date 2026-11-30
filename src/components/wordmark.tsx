import Image from "next/image";
import dark from "@/assets/wordmark-dark.png";
import light from "@/assets/wordmark-light.png";

// REMSTUDIO as a picture: the Nothing 5x7 licence allows images of the font, not serving it as a web font.
// "dark" ink for the light app; "light" ink for the dark sign-in hero.
export function Wordmark({
  tone = "dark",
  className = "h-4",
}: {
  tone?: "dark" | "light";
  className?: string;
}) {
  return (
    <Image
      src={tone === "light" ? light : dark}
      alt="REMSTUDIO"
      className={`w-auto ${className}`}
    />
  );
}
