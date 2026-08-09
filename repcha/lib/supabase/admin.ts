import { createClient as createSupabaseClient } from "@supabase/supabase-js";

// service role 클라이언트. RLS를 우회하므로 서버 코드(스크립트, 캐시 쓰기)에서만 사용한다.
export function createAdminClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}
