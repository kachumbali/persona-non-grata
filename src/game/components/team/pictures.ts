import town from "@/assets/port-hesperia.jpg";
import embassy from "@/assets/scenes/embassy-office.jpg";
import eu from "@/assets/scenes/eu-delegation.webp";
import ministry from "@/assets/scenes/foreign-ministry.webp";
import golf from "@/assets/scenes/golf-club.webp";
import press from "@/assets/scenes/press-club.webp";
import bar from "@/assets/scenes/quiet-amendment.webp";
import un from "@/assets/scenes/un-house.webp";
import type { PICTURES, Place } from "../../dispatch/types";

const FILES: Record<(typeof PICTURES)[number], string> = {
  town,
  embassy,
  ministry,
  un,
  eu,
  golf,
  press,
  bar,
};

export const pictureOf = (place: Place): string =>
  FILES[place.picture as keyof typeof FILES] ?? town;
