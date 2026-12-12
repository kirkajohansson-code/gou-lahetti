/**
 * Free PRH YTJ Open Data API v3 client for browser-side company autofill.
 * Docs: https://avoindata.prh.fi/opendata-ytj-api/v3/companies
 */

export interface PrhCompanyResult {
  businessId: string;
  legalName: string;
  street: string;
  postalCode: string;
  city: string;
  website: string;
}

const BUSINESS_ID_RE = /^\d{7}-\d$/;

export async function searchPrhCompanies(query: string): Promise<PrhCompanyResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  const apiBase =
    process.env.NEXT_PUBLIC_API_URL ||
    (typeof window !== "undefined" && window.location.hostname === "localhost"
      ? "http://127.0.0.1:5001"
      : "");

  const url = apiBase
    ? `${apiBase.replace(/\/$/, "")}/api/venues/prh?q=${encodeURIComponent(q)}`
    : `https://avoindata.prh.fi/opendata-ytj-api/v3/companies?${
        BUSINESS_ID_RE.test(q)
          ? `businessId=${encodeURIComponent(q)}`
          : `name=${encodeURIComponent(q)}`
      }`;

  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) return [];

  const data = await res.json();
  const companies = Array.isArray(data?.companies) ? data.companies : [];

  return companies.slice(0, 8).map((c: Record<string, unknown>) => {
    const bidObj = (c.businessId as Record<string, string>) || {};
    const names = Array.isArray(c.names) ? (c.names as Record<string, string>[]) : [];
    const addresses = Array.isArray(c.addresses)
      ? (c.addresses as Record<string, unknown>[])
      : [];
    const addr = addresses[0] || {};
    const postOffices = Array.isArray(addr.postOffices)
      ? (addr.postOffices as Record<string, string>[])
      : [];
    const street = [addr.street, addr.buildingNumber].filter(Boolean).join(" ").trim();
    const city = postOffices[0]?.city || "";
    const websiteObj = (c.website as Record<string, string>) || {};

    return {
      businessId: bidObj.value || "",
      legalName: names[0]?.name || "",
      street,
      postalCode: String(addr.postCode || ""),
      city: city ? city.charAt(0).toUpperCase() + city.slice(1).toLowerCase() : "",
      website: websiteObj.url || "",
    };
  });
}
