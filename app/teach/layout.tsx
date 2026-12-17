import { cookies } from "next/headers";
import { readViewAs, VIEW_AS_COOKIE } from "@/lib/view-as";
import { createServerClient } from "@/lib/supabase/server";
import { getSections, requireStaff } from "@/lib/auth";
import { AppHeader } from "@/components/AppHeader";
import { page } from "@/components/ui";
import { Tour } from "@/components/Tour";
import { tourFor } from "@/lib/guide";

export default async function TeachLayout({ children }: { children: React.ReactNode }) {
  const me = await requireStaff();
  const sections = await getSections();
  const { data: unread } = await (await createServerClient()).rpc("sync_my_notifications");
  const viewing = readViewAs((await cookies()).get(VIEW_AS_COOKIE)?.value, me.id);
  const tour = tourFor(me, sections);
  return (
    <>
      <AppHeader showTeach role={me.role} sections={sections} menu={me.menu_tabs} teachMenu={me.teach_menu_tabs} unread={(unread as number | null) ?? 0} viewing={viewing} />
      {tour && <Tour key={tour.kind} kind={tour.kind} steps={tour.steps} />}
      <main className={page}>{children}</main>
    </>
  );
}
