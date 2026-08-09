"use server";

import { SECTION_KINDS } from "@/lib/sections";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export async function createReport(companyId: string, companyName: string) {
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) redirect("/");

  const { data: report, error: reportError } = await supabase
    .from("reports")
    .insert({
      user_id: userData.user.id,
      company_id: companyId,
      title: `${companyName} 분석`,
    })
    .select("id")
    .single();

  if (reportError || !report) {
    throw new Error(reportError?.message ?? "리포트 생성 실패");
  }

  const sections = SECTION_KINDS.map((kind, position) => ({
    report_id: report.id,
    kind,
    position,
  }));

  const { error: sectionsError } = await supabase
    .from("report_sections")
    .insert(sections);

  if (sectionsError) {
    throw new Error(sectionsError.message);
  }

  redirect(`/reports/${report.id}`);
}
