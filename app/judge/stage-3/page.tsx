import { redirect } from "next/navigation";

// Stage 3 is now scored on /judge together with Stage 2; old links land there.
export default function Stage3() {
  redirect("/judge");
}
