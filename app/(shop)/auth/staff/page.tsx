import { redirect } from "next/navigation";
import { identity } from "@/lib/auth/admin";
import { isAdminUser } from "@/lib/auth/roles";
import { staffDestination } from "@/lib/auth/staff";
import { Authenticator } from "./Authenticator";

export default async function StaffPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { user } = await identity();
  if (!isAdminUser(user)) redirect("/login?next=/admin");
  return <Authenticator next={staffDestination((await searchParams).next ?? null)} />;
}
