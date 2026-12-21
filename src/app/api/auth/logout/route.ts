import { logoutUser } from "@/lib/auth/actions";
import { redirect } from "next/navigation";

export async function POST() {
  await logoutUser();
  redirect("/");
}

export async function GET() {
  await logoutUser();
  redirect("/");
}
