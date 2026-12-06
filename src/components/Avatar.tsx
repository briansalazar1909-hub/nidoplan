import Image from "next/image";
import { PET_FACE, PET_TINT, petImg, TRIBU_IMG } from "@/lib/mood";
import type { Member } from "@/lib/types";

/** Avatar circular: sticker `{pet}-feliz` recortado a la cara sobre un tinte pastel. */
export function Avatar({
  member, size = 44, ring = false,
}: { member: Pick<Member, "pet" | "name">; size?: number; ring?: boolean }) {
  const pet = member.pet ?? "mochi";
  return (
    <span
      className={`relative inline-block shrink-0 overflow-hidden rounded-full ${ring ? "ring-2 ring-violet" : "ring-1 ring-line"}`}
      style={{ width: size, height: size, background: PET_TINT[pet] }}
    >
      <Image
        src={petImg(pet, "feliz")} alt="" fill quality={75} sizes={`${size * 2}px`}
        className="scale-[1.45] object-cover"
        style={{ objectPosition: PET_FACE[pet], transformOrigin: PET_FACE[pet] }}
      />
    </span>
  );
}

/** Avatar de "Tribu": los cuatro juntos. */
export function TribuAvatar({ size = 44 }: { size?: number }) {
  return (
    <span
      className="relative inline-block shrink-0 overflow-hidden rounded-full bg-white ring-1 ring-line"
      style={{ width: size, height: size }}
    >
      <Image src={TRIBU_IMG} alt="" fill quality={75} sizes={`${size * 2}px`} className="scale-[1.15] object-contain" />
    </span>
  );
}
