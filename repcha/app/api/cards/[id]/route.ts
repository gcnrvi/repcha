import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

const VALID_STATES = ["pending", "accepted"];

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const { state } = await request.json();

  if (!VALID_STATES.includes(state)) {
    return NextResponse.json({ error: "잘못된 state 값입니다." }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) {
    return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  // RLS가 소유권을 검사한다: 본인 리포트의 카드가 아니면 0행이 갱신되고 아래에서 404가 된다.
  const { data, error } = await supabase
    .from("evidence_cards")
    .update({ state })
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "근거를 찾을 수 없습니다." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) {
    return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  // RLS가 소유권을 검사한다: 본인 리포트의 근거가 아니면 0행이 삭제되고 아래에서 404가 된다.
  const { data, error } = await supabase
    .from("evidence_cards")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: "근거를 찾을 수 없습니다." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
