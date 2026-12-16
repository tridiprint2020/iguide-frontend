import type { ImgHTMLAttributes } from "react";
import logoDark from "../assets/branding/logo-dark-bg.png";
import logoLight from "../assets/branding/logo-light-bg.png";
import { useSkin } from "../styles/skin";

export default function BrandLogo(props: Omit<ImgHTMLAttributes<HTMLImageElement>, "src">) {
  const [skin] = useSkin();
  return <img {...props} src={skin === "claro" ? logoLight : logoDark} />;
}
