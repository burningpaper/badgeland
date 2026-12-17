import { redirect } from "next/navigation";

export default function AdminHome() {
  redirect("/parent/admin/badges");
}
