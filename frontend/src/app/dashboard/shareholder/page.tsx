"use client";
import { useState } from "react";
import { useApi } from "@/components/useApi";
import { ActivateModal, type ActivateTarget } from "@/components/ActivateModal";
import { Alert, PageHeader, SecNo, Spinner } from "@/components/ui";
import { fmtDate, money } from "@/lib/api";
import { api } from "@/lib/api";

type Package = { id: string; slug: string; name: string; amount: string; monthlyRate: string; monthlyReward: string; durationMonths: number };
type Holding = { id: string; amount: string; monthlyRate: string; monthlyReward: string; durationMonths: number; monthsPaid: number; totalPaid: string; nextPayoutAt: string; status: string; claimEligible: boolean; createdAt: string; package: { name: string }; activation: { receiptNo: string; status: string }; payouts: { monthIndex: number; reward: string; paidAt: string }[] };
type Shareholder = { balance: string; packages: Package[]; holdings: Holding[]; claimWindowOpen: boolean; rules: { affiliate: string; level: string } };

const levels = [
  ["Level 1 · direct referrals", "1.00%"],
  ["Levels 2–5", "0.50% each level"],
  ["Levels 6–10", "0.25% each level"],
  ["Levels 11–15", "0.10% each level"],
];

export default function ShareholderPage() {
  const { data, error, loading, reload } = useApi<Shareholder>("/member/shareholder");
  const [target, setTarget] = useState<ActivateTarget | null>(null);
  if (loading && !data) return <Spinner />;
  if (error || !data) return <Alert>{error}</Alert>;

  return <>
    <PageHeader title="Shareholder Package" subtitle="A separate limited-time package with a published monthly reward schedule." action={<span className="chip border-gold-400/40 text-gold-200">Limited-Time Offer</span>} />
    <div className="mt-5 grid gap-4 sm:grid-cols-2">
      <div className="lux-card p-5"><div className="text-xs uppercase tracking-widest text-white/40">Available USD Package Credit</div><div className="mt-2 font-serif text-3xl text-gold-grad">{money(data.balance, "USD")}</div><p className="mt-1 text-xs text-white/40">Credit can activate packages and cannot be withdrawn.</p></div>
      <div className="lux-card p-5"><div className="text-xs uppercase tracking-widest text-white/40">Affiliate rewards</div><p className="mt-2 text-sm text-white/70">{data.rules.affiliate}</p></div>
    </div>
    <div className="mt-10"><SecNo n={1}>Available packages</SecNo></div>
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {data.packages.map((p) => <article key={p.id} className="lux-card lux-hover p-5">
        <div className="flex items-start justify-between gap-2"><div><span className="chip">{p.monthlyRate}% monthly</span><h2 className="mt-3 font-serif text-2xl text-white">{p.name}</h2></div><span className="text-right font-serif text-2xl text-gold-grad">{money(p.amount, "USD")}</span></div>
        <div className="mt-5 rounded-xl border border-white/[0.07] bg-white/[0.025] p-4 text-sm">
          <div className="flex justify-between py-1.5 text-white/55"><span>Published monthly reward</span><span className="text-white">{money(p.monthlyReward, "USD")}</span></div>
          <div className="flex justify-between py-1.5 text-white/55"><span>Published duration</span><span className="text-white">{p.durationMonths} months</span></div>
        </div>
        <button className="btn-lux mt-5 w-full" onClick={() => setTarget({ kind: "SHAREHOLDER", id: p.id, name: p.name })}>Activate with USD credit</button>
      </article>)}
    </div>
    <div className="mt-10"><SecNo n={2}>Shareholder reward level income</SecNo></div>
    <div className="lux-card p-5">
      <p className="mb-4 text-sm text-white/65">{data.rules.level} Level 1 is a direct referral; each next level is one generation deeper in the referral tree. Payments are limited to levels unlocked by qualifying status.</p>
      <div className="grid gap-2 sm:grid-cols-2">{levels.map(([label, rate]) => <div key={label} className="flex justify-between rounded-xl bg-white/[0.035] px-4 py-3 text-sm"><span className="text-white/65">{label}</span><span className="text-gold-200">{rate}</span></div>)}</div>
      <div className="mt-3 flex justify-between border-t border-white/10 pt-3 text-sm font-semibold"><span>Total stated in the update brief</span><span className="text-gold-200">5.50%</span></div>
      <p className="mt-2 text-xs text-white/40">The listed per-level rates add to 4.75%; the brief states 5.50%. Rates are shown as supplied, pending clarification of this calculation.</p>
      <div className="mt-4 grid gap-2 text-xs text-white/55 sm:grid-cols-2">
        <div className="rounded-xl bg-white/[0.035] p-3">Free / open access <span className="float-right text-white">Up to Level 3</span></div>
        <div className="rounded-xl bg-white/[0.035] p-3">Explorer rank <span className="float-right text-white">Up to Level 5</span></div>
        <div className="rounded-xl bg-white/[0.035] p-3">Pathfinder rank <span className="float-right text-white">Up to Level 10</span></div>
        <div className="rounded-xl bg-white/[0.035] p-3">Navigator rank <span className="float-right text-white">Up to Level 15</span></div>
      </div>
      <p className="mt-3 text-xs text-white/40">Example: 1% of an eligible $6 monthly reward is $0.06 for that month. Tourism and Academy rewards do not qualify for level income.</p>
    </div>
    <div className="mt-10"><SecNo n={3}>My shareholder packages</SecNo></div>
    <p className="mb-4 text-sm text-white/50">Monthly rewards can be claimed from the 1st through the 3rd of each month (UAE time) and are added to your withdrawable Income Wallet.</p>
    {data.holdings.length ? <div className="space-y-4">{data.holdings.map((h) => <article key={h.id} className="lux-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="font-serif text-xl text-white">{h.package.name} · {money(h.amount, "USD")}</div><div className="mt-1 text-xs text-white/40">Receipt {h.activation.receiptNo} · Started {fmtDate(h.createdAt)}</div></div><span className="chip">{h.status}</span></div>
      <div className="mt-4 grid gap-3 text-sm sm:grid-cols-4"><div><div className="text-xs text-white/40">Monthly schedule</div><div className="text-white">{money(h.monthlyReward, "USD")} · {h.monthlyRate}%</div></div><div><div className="text-xs text-white/40">Reward months paid</div><div className="text-white">{h.monthsPaid} / {h.durationMonths}</div></div><div><div className="text-xs text-white/40">Total paid</div><div className="text-white">{money(h.totalPaid, "USD")}</div></div><div><div className="text-xs text-white/40">Next scheduled date</div><div className="text-white">{h.status === "ACTIVE" ? fmtDate(h.nextPayoutAt) : "—"}</div></div></div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gold-grad" style={{ width: Math.min(100, (h.monthsPaid / h.durationMonths) * 100) + "%" }} /></div>
      {h.payouts.length > 0 && <p className="mt-3 text-xs text-white/40">Recent reward entries: {h.payouts.map((p) => "Month " + p.monthIndex + " · " + money(p.reward, "USD")).join("; ")}</p>}
      {h.status === "ACTIVE" && h.monthsPaid < h.durationMonths && <div className="mt-4 flex flex-wrap items-center gap-3">
        <button className="btn-lux disabled:cursor-not-allowed disabled:opacity-40" disabled={!h.claimEligible} onClick={async (e) => { const button = e.currentTarget; button.disabled = true; try { await api(`/member/shareholder/holdings/${h.id}/claim`, { method: "POST", json: {} }); await reload(); } catch (err) { window.alert((err as Error).message); button.disabled = false; } }}>Claim {money(h.monthlyReward, "USD")}</button>
        {!h.claimEligible && <span className="text-xs text-white/45">{data.claimWindowOpen ? "This month's reward is not due yet." : "Claim opens on the 1st–3rd of each month (UAE time)."}</span>}
      </div>}
    </article>)}</div> : <div className="lux-card p-6 text-sm text-white/45">No shareholder packages activated yet.</div>}
    <ActivateModal target={target} onClose={() => setTarget(null)} onDone={reload} />
  </>;
}
