import FeedbackButton from "../pilot/FeedbackButton";
import { Link } from "react-router-dom";
import { ArrowLeft, House } from "lucide-react";
import { useAppBack } from "../../hooks/useAppBack";
import { tx } from "../../i18n";
import BrandLogo from "../BrandLogo";
import "./PageHeader.css";
export default function PageHeader({ contextual = false, inProfile = false }: { contextual?: boolean; inProfile?: boolean }) {
  const { goHome, goBack } = useAppBack();
  return <nav className="page-header" aria-label={tx("Navegación de página")}>
    <button type="button" onClick={contextual ? goBack : goHome}>
      {contextual ? <ArrowLeft size={16} /> : <House size={16} />}{tx(contextual ? "Volver" : "Inicio")}
    </button>
    {import.meta.env.MODE==="piloto" && <FeedbackButton/>}
    <div className="page-header__right">
      {inProfile && <Link to="/perfil">{tx("Perfil")}</Link>}
      {contextual && <button type="button" onClick={goHome}>{tx("Inicio")}</button>}
      <BrandLogo alt="I·GUIDE" />
    </div>
  </nav>;
}
