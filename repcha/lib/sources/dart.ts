import type { SourceItem } from "./types";

const DART_BASE = "https://opendart.fss.or.kr/api";

function apiKey(): string {
  const key = process.env.DART_API_KEY;
  if (!key) throw new Error("DART_API_KEY가 설정되지 않았습니다.");
  return key;
}

function filingUrl(rceptNo: string): string {
  return `https://dart.fss.or.kr/dsaf001/main.do?rcpNo=${rceptNo}`;
}

function formatDate(yyyymmdd: string): string {
  return `${yyyymmdd.slice(0, 4)}-${yyyymmdd.slice(4, 6)}-${yyyymmdd.slice(6, 8)}`;
}

type DartListItem = {
  report_nm: string;
  rcept_no: string;
  rcept_dt: string;
  flr_nm: string;
};

/** 공시 목록. bgnDe/endDe는 YYYYMMDD 형식. */
export async function getFilings(
  corpCode: string,
  opts: { bgnDe: string; endDe: string },
): Promise<SourceItem[]> {
  const params = new URLSearchParams({
    crtfc_key: apiKey(),
    corp_code: corpCode,
    bgn_de: opts.bgnDe,
    end_de: opts.endDe,
    page_count: "20",
  });

  const res = await fetch(`${DART_BASE}/list.json?${params}`);
  const data = await res.json();

  if (data.status === "013") return []; // 조회된 데이터 없음
  if (data.status !== "000") {
    throw new Error(`DART list.json 오류: ${data.status} ${data.message}`);
  }

  return ((data.list ?? []) as DartListItem[]).map((item) => ({
    title: item.report_nm,
    url: filingUrl(item.rcept_no),
    sourceLabel: "DART",
    publishedAt: formatDate(item.rcept_dt),
    snippet: `${item.flr_nm} 제출`,
  }));
}

export type FinancialFact = {
  accountName: string;
  thisTermAmount: string | null;
  priorTermAmount: string | null;
  rceptNo: string;
  fsDiv: string | null;
};

type DartFinancialItem = {
  account_nm: string;
  thstrm_amount: string;
  frmtrm_amount: string;
  rcept_no: string;
  fs_div?: string;
};

/**
 * 주요계정 재무. reprtCode: 11013(1분기) 11012(반기) 11014(3분기) 11011(사업보고서).
 * 상장법인 + 2015년 이후만 지원됨 (DART 제약).
 */
export async function getFinancials(
  corpCode: string,
  bsnsYear: string,
  reprtCode: string,
): Promise<FinancialFact[]> {
  const params = new URLSearchParams({
    crtfc_key: apiKey(),
    corp_code: corpCode,
    bsns_year: bsnsYear,
    reprt_code: reprtCode,
  });

  const res = await fetch(`${DART_BASE}/fnlttSinglAcnt.json?${params}`);
  const data = await res.json();

  if (data.status === "013") return [];
  if (data.status !== "000") {
    throw new Error(`DART fnlttSinglAcnt.json 오류: ${data.status} ${data.message}`);
  }

  return ((data.list ?? []) as DartFinancialItem[]).map((item) => ({
    accountName: item.account_nm,
    thisTermAmount: item.thstrm_amount ?? null,
    priorTermAmount: item.frmtrm_amount ?? null,
    rceptNo: item.rcept_no,
    fsDiv: item.fs_div ?? null,
  }));
}
