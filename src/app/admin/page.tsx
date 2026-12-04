import { redirect } from "next/navigation";

/** /admin → redirect to /admin/orders */
export default function AdminIndexPage() {
  redirect("/admin/orders");
}
