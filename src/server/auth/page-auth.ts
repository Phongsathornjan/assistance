import { redirect } from "next/navigation";
import { getSessionUser } from "@/server/auth/session";
import type { User } from "@/types";

export async function requirePageUser(): Promise<User> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}
