"use client";
import { Fragment, useState } from "react";
import { useApi } from "@/components/useApi";
import { Alert, Badge, Empty, PageHeader, Spinner, StatCard } from "@/components/ui";
import { fmtDate, money } from "@/lib/api";

type Holding = {
  id: string; amount: string; monthlyRate: string; monthlyReward: string; durationMonths: number; monthsPaid: number; totalPaid: string;
  startedAt: string; nextPayoutAt: string; status: "ACTIVE" | "COMPLETED" | "CANCELLED"; completedAt: string | null; cancelledAt: string | null; cancelReason: string | null; createdAt: string;
  user: { memberId: string; fullName: string; email: string };
  package: { name: string };
  activation: { receiptNo: string; status: string; total: string; createdAt: string; reviewedAt: string | null; cancelReason: string | null };
  payouts: { id: string; monthIndex: number; reward: string; paidAt: string }[];
};
type Totals = Record<string, { count: number; amount: string; paid: string }>;

export default function AdminShareholderHistory() {
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (search) params.set("q", search);
  const { data, error, loading } = useApi<{ holdings: Holding[]; totals: Totals }>(`/admin/shareholder/holdings?${params}`);
  const t = data?.totals ?? {};

  return (
    <>
      <PageHeader title="Shareholder Activation History" subtitle="Every shareholder package activation, its status and monthly claim history." />
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        {(["ACTIVE", "COMPLETED", "CANCELLED"] as const).map((s) => (
          <StatCard key={s} label={s.charAt(0) + s.slice(1).toLowerCase()} value={t[s]?.count ?? 0} hint={`${money(t[s]?.amount ?? 0, "USD")} activated · ${money(t[s]?.paid ?? 0, "USD")} claimed`} />
        ))}
      </div>
      <form className="card mb-5 flex flex-wrap items-end gap-3 p-4" onSubmit={(e) => { e.preventDefault(); setSearch(q.trim()); }}>
        <input className="input max-w-xs" placeholder="Member ID, package or receipt no" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
        <select className="input max-w-[190px]" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="COMPLETED">Completed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
        <button className="btn-navy">Search</button>
      </form>

      {error && <div className="mb-4"><Alert>{error}</Alert></div>}
      {loading && !data ? <Spinner /> : !data?.holdings.length ? <Empty>No shareholder activations match.</Empty> : (
        <div className="card overflow-x-auto">
          <table className="table-x">
            <thead><tr><th>Receipt</th><th>Member</th><th>Package</th><th>Monthly</th><th>Months claimed</th><th>Total claimed</th><th>Next due</th><th>Status</th><th /></tr></thead>
            <tbody>
              {data.holdings.map((h) => (
                <Fragment key={h.id}>
                  <tr>
                    <td className="font-mono text-xs text-white">{h.activation.receiptNo}<div className="text-white/45">{fmtDate(h.createdAt, true)}</div></td>
                    <td>{h.user.fullName}<div className="text-xs text-white/50"><span className="font-mono text-gold-300">{h.user.memberId}</span> · {h.user.email}</div></td>
                    <td className="whitespace-nowrap">{h.package.name}<div className="text-xs text-white/45">{money(h.amount, "USD")}</div></td>
                    <td className="whitespace-nowrap">{money(h.monthlyReward, "USD")}<div className="text-xs text-white/45">{h.monthlyRate}%</div></td>
                    <td>{h.monthsPaid} / {h.durationMonths}</td>
                    <td className="whitespace-nowrap">{money(h.totalPaid, "USD")}</td>
                    <td className="whitespace-nowrap">{h.status === "ACTIVE" ? fmtDate(h.nextPayoutAt) : "—"}</td>
                    <td><Badge value={h.status} /></td>
                    <td><button type="button" className="btn-outline btn-sm" onClick={() => setOpen(open === h.id ? null : h.id)}>{open === h.id ? "Hide" : "History"}</button></td>
                  </tr>
                  {open === h.id && (
                    <tr>
                      <td colSpan={9} className="bg-white/[0.02]">
                        <div className="grid gap-4 py-2 text-sm md:grid-cols-2">
                          <div className="space-y-1 text-white/65">
                            <div><span className="text-white/40">Activated:</span> {fmtDate(h.activation.createdAt, true)} · {money(h.activation.total, "USD")} · activation {h.activation.status}</div>
                            <div><span className="text-white/40">Started:</span> {fmtDate(h.startedAt, true)}</div>
                            {h.completedAt && <div><span className="text-white/40">Completed:</span> {fmtDate(h.completedAt, true)}</div>}
                            {h.cancelledAt && <div className="text-red-300/80"><span className="text-white/40">Cancelled:</span> {fmtDate(h.cancelledAt, true)}{h.cancelReason ? ` · ${h.cancelReason}` : ""}</div>}
                          </div>
                          <div>
                            <div className="mb-1 text-xs uppercase tracking-[0.16em] text-white/40">Monthly claims</div>
                            {h.payouts.length ? (
                              <ul className="space-y-1">{h.payouts.map((p) => <li key={p.id} className="flex justify-between gap-4 text-white/70"><span>Month {p.monthIndex}</span><span>{money(p.reward, "USD")}</span><span className="text-white/45">{fmtDate(p.paidAt, true)}</span></li>)}</ul>
                            ) : <div className="text-white/40">No claims yet.</div>}
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
