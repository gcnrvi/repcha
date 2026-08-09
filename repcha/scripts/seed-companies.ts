import { config } from "dotenv";
import path from "node:path";

config({ path: path.resolve(process.cwd(), ".env.local") });

import AdmZip from "adm-zip";
import { XMLParser } from "fast-xml-parser";
import { createAdminClient } from "../lib/supabase/admin";

const DART_CORP_CODE_URL = "https://opendart.fss.or.kr/api/corpCode.xml";
const BATCH_SIZE = 1000;

type CorpEntry = {
  corp_code: string;
  corp_name: string;
  stock_code: string | null;
};

async function fetchCorpCodeXml(): Promise<string> {
  const apiKey = process.env.DART_API_KEY;
  if (!apiKey) throw new Error("DART_API_KEY가 .env.local에 없습니다.");

  const res = await fetch(`${DART_CORP_CODE_URL}?crtfc_key=${apiKey}`);
  if (!res.ok) throw new Error(`DART 요청 실패: ${res.status}`);

  const buffer = Buffer.from(await res.arrayBuffer());

  // DART가 에러(잘못된 키 등)일 땐 zip이 아니라 XML 에러 메시지를 그대로 준다.
  if (buffer.subarray(0, 2).toString("hex") !== "504b") {
    throw new Error(`DART가 zip이 아닌 응답을 반환했습니다: ${buffer.toString("utf-8").slice(0, 300)}`);
  }

  const zip = new AdmZip(buffer);
  const entry = zip.getEntry("CORPCODE.xml");
  if (!entry) throw new Error("zip 안에 CORPCODE.xml이 없습니다.");

  return entry.getData().toString("utf-8");
}

function parseCorpEntries(xml: string): CorpEntry[] {
  const parser = new XMLParser({ parseTagValue: false });
  const parsed = parser.parse(xml);
  const rawList = parsed?.result?.list ?? [];
  const list = Array.isArray(rawList) ? rawList : [rawList];

  return list.map((item) => {
    const stockCode = String(item.stock_code ?? "").trim();
    return {
      corp_code: String(item.corp_code).trim(),
      corp_name: String(item.corp_name).trim(),
      stock_code: stockCode === "" ? null : stockCode,
    };
  });
}

async function upsertCompanies(entries: CorpEntry[]) {
  const supabase = createAdminClient();

  for (let i = 0; i < entries.length; i += BATCH_SIZE) {
    const batch = entries.slice(i, i + BATCH_SIZE);
    const { error } = await supabase
      .from("companies")
      .upsert(batch, { onConflict: "corp_code" });

    if (error) throw new Error(`upsert 실패 (batch ${i}): ${error.message}`);
    console.log(`  ${Math.min(i + BATCH_SIZE, entries.length)}/${entries.length}`);
  }
}

async function main() {
  console.log("DART corpCode.xml 다운로드 중...");
  const xml = await fetchCorpCodeXml();

  console.log("파싱 중...");
  const entries = parseCorpEntries(xml);
  console.log(`${entries.length}개 기업 발견`);

  console.log("companies 테이블에 upsert 중...");
  await upsertCompanies(entries);

  console.log("완료.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
