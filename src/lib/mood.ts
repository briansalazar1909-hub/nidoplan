import type { Pet } from "./types";

/** Mascotas oficiales NidoCare. */
export const PET_LIST: Pet[] = ["mochi", "bunny", "dango", "tofu"];
export const PET_NAME: Record<Pet, string> = {
  mochi: "Mochi",
  bunny: "Bunny",
  dango: "Dango",
  tofu: "Tofu",
};

export type Pose =
  | "feliz" | "calendario" | "celebrando" | "durmiendo" | "asomado"
  | "reloj" | "libro" | "corazon";

/** Sticker transparente `/mascots/{pet}-{pose}.png` (generado por scripts/slice_nidocare_mascots.py). */
export const petImg = (pet: Pet, pose: Pose = "feliz") => `/mascots/${pet}-${pose}.png`;
/** Los cuatro juntos (selección "Tribu"). */
export const TRIBU_IMG = "/mascots/tribu-group.png";

/** Pose "asomado" para el aviso tipo Dynamic Island (Tofu se asoma tras su cartel). */
export const PET_PEEK: Record<Pet, Pose> = { mochi: "asomado", bunny: "asomado", dango: "asomado", tofu: "libro" };
export const petPeek = (pet: Pet) => petImg(pet, PET_PEEK[pet]);

/** Tinte pastel de cada mascota (fondo de avatares). */
export const PET_TINT: Record<Pet, string> = {
  mochi: "#DDE4F8",
  bunny: "#E6EECB",
  dango: "#FBE1CF",
  tofu: "#F4EAD6",
};
/** Punto focal de la cara en el recorte circular. */
export const PET_FACE: Record<Pet, string> = {
  mochi: "50% 62%",
  bunny: "50% 48%",
  dango: "50% 58%",
  tofu: "50% 62%",
};
