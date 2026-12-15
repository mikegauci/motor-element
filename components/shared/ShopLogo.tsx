import Image from "next/image";
import logo from "@/public/motor-element.png";

export function ShopLogo() {
  return (
    <Image
      src={logo}
      alt="Motor Element"
      className="h-auto w-40 sm:w-48"
      sizes="(min-width: 640px) 192px, 160px"
    />
  );
}
