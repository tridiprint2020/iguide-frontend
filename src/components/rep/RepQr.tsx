import { useMemo } from "react";
import qrcode from "qrcode-generator";

export default function RepQr({ link, alt }: { link: string; alt: string }) {
  const src = useMemo(() => { const q = qrcode(0, "M"); q.addData(link); q.make(); return q.createDataURL(8, 32); }, [link]);
  return <img className="rep-qr" src={src} alt={alt} />;
}
