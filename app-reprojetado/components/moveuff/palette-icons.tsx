import Image from "next/image";

const base = "h-auto w-7 shrink-0";

export function YellowBikeIcon() {
  return <Image src="/bikeMoveUFFYellow.png" alt="" width={28} height={18} unoptimized className={base} />;
}
export function PurpleBikeIcon() {
  return <Image src="/bikeMoveUFFPurpleDark.png" alt="" width={28} height={18} unoptimized className={base} />;
}
export function RechargeStationIcon() {
  return <Image src="/rechargeableStation.svg" alt="" width={24} height={24} unoptimized className="size-6 shrink-0" />;
}
export function LockStationIcon() {
  return <Image src="/lockStation1.svg" alt="" width={24} height={24} unoptimized className="size-6 shrink-0" />;
}
