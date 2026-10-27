/** Types only, safe to import from client components. Place at: lib/domain-types.ts */

/** paused = the workspace's plan no longer includes custom domains (the record is kept). */
export type DomainStatus = "pending" | "verifying" | "active" | "failed" | "paused";

export type DnsRecord = { type: "CNAME" | "TXT"; name: string; value: string };

export type DomainItem = {
  host: string;
  status: DomainStatus;
  /** The DNS records the customer must add at their domain provider. */
  records: DnsRecord[];
  /** What to tell the person right now. */
  message: string;
  createdAt: string;
};

export type DomainsInfo = {
  /** false on plans without custom domains (the page shows the upgrade prompt). */
  allowed: boolean;
  limit: number;
  used: number;
  domains: DomainItem[];
};

/** The shape the Domains screen uses. */
export type DomainView = {
  id: string;
  hostname: string;
  status: DomainStatus;
  dnsRecords: DnsRecord[];
  /** What to tell the person right now */
  error?: string;
};

export function toDomain(d: DomainItem): DomainView {
  return {
    id: d.host,
    hostname: d.host,
    status: d.status,
    dnsRecords: d.records,
    error: d.status === "failed" || d.status === "paused" ? d.message : undefined,
  };
}