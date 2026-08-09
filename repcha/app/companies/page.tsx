import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { CompanySearch } from "./company-search";

export default async function CompaniesPage() {
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) redirect("/");

  return (
    <main className="w-full px-6 py-6 sm:px-10 sm:py-8">
      <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
        <div className="border-b border-line px-6 py-5">
          <h1 className="text-lg font-semibold text-ink">기업 검색</h1>
          <p className="mt-1 text-xs text-ink-faint">분석할 기업을 검색해서 리포트를 시작하세요.</p>
        </div>
        <div className="p-6">
          <div className="mx-auto max-w-md">
            <CompanySearch />
          </div>
        </div>
      </div>
    </main>
  );
}
