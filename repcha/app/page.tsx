import { HeroBanner } from "@/app/hero-banner";
import { NewsBanner } from "@/app/news-banner";
import { getHeadlines } from "@/lib/sources/serp";
import { createClient } from "@/lib/supabase/server";

export default async function Home() {
  const supabase = await createClient();
  const { data: userData } = await supabase.auth.getUser();
  const headlines = await getHeadlines().catch(() => []);

  let scrapedUrls: string[] = [];
  if (userData?.user) {
    const { data } = await supabase.from("scraps").select("url");
    scrapedUrls = (data ?? []).map((s) => s.url);
  }

  return (
    <main className="flex w-full flex-col gap-6 px-6 py-6 sm:px-10 sm:py-8">
      <HeroBanner />
      <NewsBanner
        items={headlines}
        isLoggedIn={!!userData?.user}
        scrapedUrls={scrapedUrls}
      />
    </main>
  );
}
