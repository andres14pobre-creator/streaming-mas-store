import type { IconType } from "react-icons";
import {
  LuBadgeCheck, LuBellRing, LuCheck, LuChevronRight, LuClapperboard, LuCloudUpload, LuCopy, LuCreditCard, LuFlame, LuHeart, LuHouse,
  LuImageOff, LuLayoutGrid, LuLoaderCircle, LuLock, LuMessageCircle, LuMinus, LuMonitorPlay, LuPhone, LuPlus, LuPopcorn, LuRefreshCw,
  LuSearch, LuSettings, LuShieldCheck, LuShoppingCart, LuSmartphone, LuSparkles, LuStar, LuTag, LuTrash2, LuTriangleAlert, LuTrophy,
  LuUnplug, LuUpload, LuX, LuZap,
} from "react-icons/lu";

type IconoProps = { className?: string };
const icono = (Dibujo: IconType) => function Icono({ className }: IconoProps) {
  return <Dibujo size={24} aria-hidden="true" {...(className ? { className } : {})} />;
};

export const AlertTriangle = icono(LuTriangleAlert);
export const BadgeCheck = icono(LuBadgeCheck);
export const BellRing = icono(LuBellRing);
export const Check = icono(LuCheck);
export const ChevronRight = icono(LuChevronRight);
export const Clapperboard = icono(LuClapperboard);
export const CloudUpload = icono(LuCloudUpload);
export const Copy = icono(LuCopy);
export const CreditCard = icono(LuCreditCard);
export const Flame = icono(LuFlame);
export const Heart = icono(LuHeart);
export const Home = icono(LuHouse);
export const ImageOff = icono(LuImageOff);
export const LayoutGrid = icono(LuLayoutGrid);
export const LoaderCircle = icono(LuLoaderCircle);
export const Lock = icono(LuLock);
export const MessageCircle = icono(LuMessageCircle);
export const Minus = icono(LuMinus);
export const MonitorPlay = icono(LuMonitorPlay);
export const Phone = icono(LuPhone);
export const Plus = icono(LuPlus);
export const Popcorn = icono(LuPopcorn);
export const RefreshCw = icono(LuRefreshCw);
export const Search = icono(LuSearch);
export const Settings = icono(LuSettings);
export const ShieldCheck = icono(LuShieldCheck);
export const ShoppingCart = icono(LuShoppingCart);
export const Smartphone = icono(LuSmartphone);
export const Sparkles = icono(LuSparkles);
export const Star = icono(LuStar);
export const Tag = icono(LuTag);
export const Trash2 = icono(LuTrash2);
export const Trophy = icono(LuTrophy);
export const Unplug = icono(LuUnplug);
export const Upload = icono(LuUpload);
export const X = icono(LuX);
export const Zap = icono(LuZap);
