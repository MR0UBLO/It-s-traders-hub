import { useGetDeposits, getGetDepositsQueryKey } from "@workspace/api-client-react";
import { useAccountStore } from "@/store/account-store";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect, useRef } from "react";
import { format } from "date-fns";
import { Loader2, CheckCircle2, XCircle, Clock, Smartphone, RefreshCw, Search, Download, Filter, ChevronDown, Info } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { motion, AnimatePresence } from "framer-motion";

/* ─── PAYMENT METHODS ────────────────────────────────────────────── */
type PayMethod = {
  id: string; label: string; logo: string; color: string; min: number; max: number;
  fee: string; time: string; currency: string; type: "mobile"|"card"|"bank"|"crypto";
  sim?: boolean;
};

const USD_RATE = Number(import.meta.env.VITE_MPESA_USD_RATE || 130); // Must match backend MPESA_USD_RATE
const MPESA_AGENT_NAME = "Stephen Meja Muhoro";
const MPESA_AGENT_ONLINE = String(import.meta.env.VITE_MPESA_AGENT_ONLINE || "false").toLowerCase() === "true";

const METHODS: PayMethod[] = [
  { id: "mpesa",    label: "M-PESA P2P",     logo: "M",  color: "#00a651", min: 5,  max: 1000, fee: "Free",  time: "Instant",    currency: "USD", type: "mobile" },
  { id: "visa",     label: "Visa",           logo: "V",  color: "#1a1f71", min: 10,  max: 5000, fee: "1.5%",  time: "Instant",    currency: "USD", type: "card"   },
  { id: "master",   label: "Mastercard",     logo: "MC", color: "#eb001b", min: 10,  max: 5000, fee: "1.5%",  time: "Instant",    currency: "USD", type: "card"   },
  { id: "bank",     label: "Bank Transfer",  logo: "B",  color: "#2563eb", min: 10,  max: 9999, fee: "Free",  time: "1-2 days",   currency: "USD", type: "bank"   },
  { id: "paypal",   label: "PayPal",         logo: "PP", color: "#003087", min: 10,  max: 1000, fee: "2%",    time: "Instant",    currency: "USD", type: "card"   },
  { id: "skrill",   label: "Skrill",         logo: "SK", color: "#862165", min: 10,  max: 1000, fee: "1%",    time: "Instant",    currency: "USD", type: "card"   },
  { id: "neteller", label: "Neteller",       logo: "NE", color: "#c89e1a", min: 10,  max: 1000, fee: "Free",  time: "Instant",    currency: "USD", type: "card"   },
  { id: "pm",       label: "Perfect Money",  logo: "PM", color: "#004f9f", min: 10,  max: 500,  fee: "0.5%",  time: "Instant",    currency: "USD", type: "card"   },
  { id: "btc",      label: "Bitcoin (BTC)",  logo: "₿",  color: "#f7931a", min: 10,  max: 9999, fee: "Free",  time: "10-60min",   currency: "USD", type: "crypto" },
  { id: "eth",      label: "Ethereum (ETH)", logo: "Ξ",  color: "#627eea", min: 10,  max: 9999, fee: "Free",  time: "5-15min",    currency: "USD", type: "crypto" },
  { id: "usdttrc",  label: "USDT (TRC20)",   logo: "T",  color: "#26a17b", min: 10,  max: 9999, fee: "Free",  time: "2-5min",     currency: "USD", type: "crypto" },
  { id: "usdterc",  label: "USDT (ERC20)",   logo: "T",  color: "#26a17b", min: 10,  max: 9999, fee: "Free",  time: "5-15min",    currency: "USD", type: "crypto" },
  { id: "usdc",     label: "USDC",           logo: "U",  color: "#2775ca", min: 10,  max: 9999, fee: "Free",  time: "2-5min",     currency: "USD", type: "crypto" },
  { id: "ltc",      label: "Litecoin (LTC)", logo: "Ł",  color: "#a6a9aa", min: 10,  max: 9999, fee: "Free",  time: "5-10min",    currency: "USD", type: "crypto" },
  { id: "sol",      label: "Solana (SOL)",   logo: "◎",  color: "#9945ff", min: 10,  max: 9999, fee: "Free",  time: "Under 1min", currency: "USD", type: "crypto" },
];

const QUICK_AMOUNTS = [5, 10, 25, 50, 100, 250, 500, 1000, 10000];

type DepositState = "idle"|"pending"|"completed"|"failed";

function passesLuhn(value: string): boolean {
  let sum = 0;
  let doubleDigit = false;
  for (let i = value.length - 1; i >= 0; i--) {
    let digit = Number(value[i]);
    if (doubleDigit) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    doubleDigit = !doubleDigit;
  }
  return sum % 10 === 0;
}

function isValidVisa(value: string): boolean {
  return /^4(?:\d{12}|\d{15}|\d{18})$/.test(value) && passesLuhn(value);
}

function isValidMastercard(value: string): boolean {
  if (!/^\d{16}$/.test(value)) return false;
  const prefix2 = Number(value.slice(0, 2));
  const prefix4 = Number(value.slice(0, 4));
  return ((prefix2 >= 51 && prefix2 <= 55) || (prefix4 >= 2221 && prefix4 <= 2720)) && passesLuhn(value);
}

function isValidCardExpiry(value: string): boolean {
  const match = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(value);
  if (!match) return false;
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  const now = new Date();
  return year > now.getFullYear() || (year === now.getFullYear() && month >= now.getMonth() + 1);
}

/* ─── METHOD CARD ────────────────────────────────────────────────── */
function MethodCard({ m, selected, onClick }: { m: PayMethod; selected: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className={`flex flex-col gap-1 p-3 rounded-xl border text-left transition-all ${selected ? "border-primary bg-primary/5 shadow-sm" : "border-border bg-card hover:border-primary/40"}`}>
      <div className="flex items-center gap-2">
        <div
          className={m.id === "mpesa"
            ? "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-300/20 bg-gradient-to-br from-emerald-400 to-emerald-700 text-xl font-black text-white shadow-[0_4px_18px_rgba(16,185,129,0.2)]"
            : "w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs text-white flex-shrink-0"}
          style={m.id === "mpesa" ? undefined : { backgroundColor: m.color }}
        >
          {m.id === "mpesa" ? <span className="drop-shadow-md">M</span> : m.logo}
        </div>
        <p className="text-xs font-semibold leading-tight">{m.label}</p>
      </div>
      <div className="text-[9px] text-muted-foreground space-y-0.5 pl-0.5">
        <p>Fee: {m.fee} · {m.time}</p>
        {m.id !== "mpesa" && <p>Min: {m.min} {m.currency}</p>}
      </div>
    </button>
  );
}

/* ─── CRYPTO ADDRESS DISPLAY ─────────────────────────────────────── */
const CRYPTO_ADDRESSES: Record<string, string> = {
  btc:     "1A1zP1eP5QGefi2DMPTfTL5SLmv7Divf8N",
  eth:     "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
  usdttrc: "TAi4xZEbbKmwbBZdEpvcJWn5UZ6qPr7kjQ",
  usdterc: "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
  usdc:    "0x742d35Cc6634C0532925a3b844Bc454e4438f44e",
  ltc:     "LQ3Kng1eLGMmLuSTqRmhwKMqHcSmMXSGX8",
  sol:     "9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin",
};

function UsdtTrc20Deposit({ address, toast }: { address: string; toast: ReturnType<typeof useToast>["toast"] }) {
  const [step, setStep] = useState<1 | 2>(1);
  const [amount, setAmount] = useState("");
  const [checking, setChecking] = useState(false);
  const [paymentDetected, setPaymentDetected] = useState(false);
  const [lastChecked, setLastChecked] = useState<Date | null>(null);
  const startedAt = useRef<number>(Date.now());
  const amountInSun = Math.round(Number(amount) * 1_000_000);
  const usdtAmount = Number(amount).toFixed(2);
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=280x280&margin=12&data=${encodeURIComponent(address)}`;

  const copyValue = async (value: string, description: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast({ title: "Copied", description });
    } catch {
      toast({ title: "Copy unavailable", description: "Please select and copy the value manually.", variant: "destructive" });
    }
  };

  const checkPayment = async () => {
    if (checking || paymentDetected || !Number.isFinite(amountInSun) || amountInSun <= 0) return;
    setChecking(true);
    try {
      const params = new URLSearchParams({
        only_confirmed: "true",
        limit: "50",
        order_by: "block_timestamp,desc",
        min_timestamp: String(startedAt.current),
        contract_address: "TXLAQ63Xg1NAzckPwKHvzw7CSEmLMEqcdj",
      });
      const response = await fetch(`https://api.trongrid.io/v1/accounts/${encodeURIComponent(address)}/transactions/trc20?${params.toString()}`);
      if (!response.ok) throw new Error("Blockchain status service unavailable");
      const result = await response.json();
      const match = (result.data || []).some((tx: any) =>
        String(tx.to || "").toLowerCase() === address.toLowerCase() &&
        String(tx.token_info?.address || "").toLowerCase() === "txlaq63xg1nazckpwkhvzw7csemlmeqcdj" &&
        String(tx.value) === String(amountInSun) &&
        tx.type === "Transfer"
      );
      // Do not mark a payment as confirmed unless a matching confirmed on-chain transfer is returned.
      if (match) {
        setPaymentDetected(true);
        toast({ title: "Payment detected on TRON", description: "A matching confirmed transfer was found. Account crediting is not automated by this screen." });
      }
      setLastChecked(new Date());
    } catch {
      setLastChecked(new Date());
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    if (step !== 2 || paymentDetected) return;
    void checkPayment();
    const timer = setInterval(() => { void checkPayment(); }, 2000);
    return () => clearInterval(timer);
  }, [step, paymentDetected, amountInSun, address]);

  const continueToPayment = () => {
    const value = Number(amount);
    if (!Number.isFinite(value) || value < 10) {
      toast({ title: "Invalid amount", description: "Minimum deposit is $10 USD.", variant: "destructive" });
      return;
    }
    startedAt.current = Date.now();
    setPaymentDetected(false);
    setLastChecked(null);
    setStep(2);
  };

  if (step === 1) {
    return (
      <div className="relative isolate overflow-hidden rounded-[28px] border border-white/10 bg-[#080d19] p-4 shadow-[0_24px_80px_rgba(0,0,0,0.45)] sm:p-6">
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-28 -z-10 h-72 w-72 rounded-full bg-emerald-500/15 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 -left-20 -z-10 h-64 w-64 rounded-full bg-blue-600/10 blur-3xl" />
        <div className="space-y-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-300 via-emerald-500 to-emerald-700 text-2xl font-black text-white shadow-[0_8px_28px_rgba(16,185,129,0.28)] ring-1 ring-white/20">₮</div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-emerald-300/90">Crypto deposit</p>
                <h2 className="mt-1 text-xl font-bold tracking-tight text-white sm:text-2xl">Deposit with USDT</h2>
                <p className="mt-1 text-xs text-slate-400">Fast, secure wallet funding</p>
              </div>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1.5 text-[10px] font-semibold tracking-wide text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" /> TRC20
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/[0.07] bg-white/[0.035] px-3.5 py-3">
              <p className="text-[10px] font-medium uppercase tracking-wider text-slate-500">Minimum deposit</p>
              <p className="mt-1 text-base font-bold text-white">$10.00 <span className="text-xs font-medium text-slate-400">USD</span></p>
            </div>
            <div className="rounded-2xl border border-white/[0.07] bg-white/[0.035] px-3.5 py-3">
              <p className="text-[10px] font-medium uppercase tracking-wider text-slate-500">Network fee</p>
              <p className="mt-1 text-base font-bold text-emerald-300">Free</p>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="trc20-deposit-amount" className="text-sm font-semibold text-slate-100">Deposit amount</Label>
              <span className="text-[11px] text-slate-500">Enter amount in USD</span>
            </div>
            <div className="flex h-[68px] items-center rounded-2xl border border-white/10 bg-[#050916] px-4 transition-all focus-within:border-emerald-400/60 focus-within:ring-4 focus-within:ring-emerald-400/10">
              <span className="mr-3 text-2xl font-semibold text-slate-500">$</span>
              <Input id="trc20-deposit-amount" type="number" min="10" step="0.01" inputMode="decimal" placeholder="0.00" value={amount} onChange={e => setAmount(e.target.value)} className="h-full border-0 bg-transparent p-0 text-2xl font-bold tracking-tight text-white shadow-none placeholder:text-slate-700 focus-visible:ring-0" />
              <span className="ml-3 rounded-lg bg-white/[0.06] px-2.5 py-1.5 text-xs font-bold text-slate-300">USD</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {[10, 25, 50, 100, 250, 500].map(value => (
                <button key={value} type="button" onClick={() => setAmount(String(value))} className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all ${amount === String(value) ? "border-emerald-400/50 bg-emerald-400/15 text-emerald-300" : "border-white/10 bg-white/[0.035] text-slate-400 hover:border-emerald-400/30 hover:text-white"}`}>${value}</button>
              ))}
            </div>
            {amount.trim() !== "" && Number(amount) > 0 && (
              <p className="text-xs text-slate-400">You will send <span className="font-semibold text-white">{Number(amount).toFixed(2)} USDT</span> to the deposit address.</p>
            )}
            {(amount.trim() !== "" && (!Number.isFinite(Number(amount)) || Number(amount) < 10)) && (
              <p className="text-xs text-amber-300">Minimum deposit is $10.00 USD.</p>
            )}
          </div>

          <div className="space-y-2.5">
            <Label className="text-sm font-semibold text-slate-100">Select network</Label>
            <div className="relative flex items-center gap-3 rounded-2xl border border-emerald-400/25 bg-gradient-to-r from-emerald-400/[0.10] to-blue-500/[0.06] p-4 ring-1 ring-emerald-400/10">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#26a17b] text-lg font-black text-white shadow-lg shadow-emerald-900/30">T</div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-white">TRON</span>
                  <span className="rounded-md bg-emerald-400/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">TRC20</span>
                </div>
                <p className="mt-1 text-xs text-slate-400">Asset: USDT · Network: TRON</p>
              </div>
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-400 text-xs font-black text-[#06251c]">✓</span>
            </div>
            <p className="flex items-center gap-2 px-1 text-[11px] text-slate-500"><span className="text-emerald-400">●</span> Only USDT on the TRON (TRC20) network is supported.</p>
          </div>

          <div className="space-y-3 pt-1">
            <Button type="button" onClick={continueToPayment} disabled={!amount || !Number.isFinite(Number(amount)) || Number(amount) < 10} className="group h-14 w-full rounded-2xl bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 text-sm font-bold text-[#17130a] shadow-[0_10px_28px_rgba(245,158,11,0.2)] transition-all hover:-translate-y-0.5 hover:shadow-[0_14px_34px_rgba(245,158,11,0.3)] disabled:cursor-not-allowed disabled:opacity-40">
              Continue to payment <span className="ml-2 text-lg transition-transform group-hover:translate-x-1">→</span>
            </Button>
            <button type="button" onClick={() => setAmount("")} className="w-full py-2 text-xs font-medium text-slate-500 transition-colors hover:text-slate-200">Clear amount</button>
          </div>
          <div className="flex items-center justify-center gap-2 border-t border-white/[0.07] pt-4 text-[10px] text-slate-500">
            <span className="text-emerald-400">◆</span> Verify the network and address before sending funds.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#02050b]/90 p-0 backdrop-blur-md sm:p-4">
      <div className="relative h-[100dvh] max-h-[100dvh] w-full max-w-xl overflow-y-auto border border-white/10 bg-[#080d18] px-3 pb-4 pt-3 text-white shadow-[0_28px_100px_rgba(0,0,0,0.7)] sm:h-auto sm:max-h-[94vh] sm:rounded-[28px] sm:px-6 sm:py-5">
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-28 h-64 w-64 rounded-full bg-emerald-500/10 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-cyan-500/[0.07] blur-3xl" />
        <button type="button" onClick={() => setStep(1)} aria-label="Close deposit details" className="absolute right-3 top-3 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-xl text-slate-300 transition hover:bg-white/10 hover:text-white">×</button>
        <div className="relative space-y-3">
          <div className="flex items-center justify-center gap-2 pt-1">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-300 to-emerald-600 text-lg font-black text-white shadow-lg shadow-emerald-500/20">₮</span>
            <div className="text-center">
              <p className="text-[9px] font-bold uppercase tracking-[0.24em] text-emerald-300">Secure crypto transfer</p>
              <h2 className="text-lg font-bold tracking-tight sm:text-2xl">USDT deposit</h2>
            </div>
          </div>
          <div className="mx-auto flex w-fit items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/[0.08] px-3 py-1">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
            <span className="text-[10px] font-semibold tracking-wide text-emerald-200">TRON NETWORK · TRC20</span>
          </div>
          <div className="mx-auto w-fit rounded-2xl border border-white/10 bg-white p-2 shadow-[0_10px_40px_rgba(0,0,0,0.3)] ring-4 ring-emerald-400/[0.04]">
            <img src={qrUrl} alt="QR code for the USDT TRC20 deposit address" className="block h-[clamp(104px,16vh,148px)] w-[clamp(104px,16vh,148px)] max-w-full" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.045] px-3 py-2">
              <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-slate-500">Amount to send</p>
              <div className="mt-1 flex items-center justify-between gap-1">
                <p className="min-w-0 break-all text-base font-bold tracking-tight text-white sm:text-lg">{usdtAmount} <span className="text-xs text-emerald-300">USDT</span></p>
                <button type="button" onClick={() => copyValue(usdtAmount, "USDT amount copied.")} aria-label="Copy amount" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.06] text-sm text-slate-300 transition hover:border-emerald-400/30 hover:text-emerald-300">▢</button>
              </div>
              <p className="mt-0.5 text-[10px] text-slate-500">≈ ${usdtAmount} USD</p>
            </div>
            <div className="rounded-2xl border border-white/[0.08] bg-white/[0.045] px-3 py-2">
              <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-slate-500">Network fee</p>
              <p className="mt-1 text-base font-bold text-emerald-300 sm:text-lg">Free</p>
              <p className="mt-0.5 text-[10px] text-slate-500">Platform deposit fee</p>
            </div>
          </div>
          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.045] p-3">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-slate-500">Your deposit address</p>
              <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[9px] font-medium text-slate-400">USDT · TRC20</span>
            </div>
            <div className="flex items-center gap-2">
              <p className="min-w-0 flex-1 break-all font-mono text-xs leading-relaxed text-slate-200 sm:text-sm">{address}</p>
              <button type="button" onClick={() => copyValue(address, "USDT TRC20 deposit address copied.")} aria-label="Copy deposit address" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-400/20 bg-emerald-400/[0.08] text-base text-emerald-300 transition hover:bg-emerald-400/[0.15]">▢</button>
            </div>
          </div>
          <div className="flex gap-2 rounded-2xl border border-amber-400/15 bg-amber-400/[0.07] px-3 py-2.5">
            <span className="mt-0.5 text-base text-amber-300">⚠</span>
            <p className="text-[10px] leading-relaxed text-amber-100/90 sm:text-xs">Send only <strong>USDT using TRON (TRC20)</strong>. Sending through another network may result in permanent loss of funds.</p>
          </div>
          <div className="rounded-2xl border border-white/[0.08] bg-[#0c1423] p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-white">{paymentDetected ? "Payment detected" : "Waiting for payment"}</p>
                <p className="mt-0.5 text-[9px] text-slate-500">{paymentDetected ? "Matching confirmed transfer found" : "Monitoring the TRON network"}</p>
              </div>
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[9px] font-semibold ${paymentDetected ? "bg-emerald-400/10 text-emerald-300" : "bg-amber-400/10 text-amber-200"}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${paymentDetected ? "bg-emerald-400" : "animate-pulse bg-amber-300"}`} />
                {paymentDetected ? "CONFIRMED" : "PENDING"}
              </span>
            </div>
            <Button type="button" variant="outline" onClick={() => void checkPayment()} disabled={checking || paymentDetected} className="h-10 w-full rounded-xl border-emerald-400/20 bg-emerald-400/[0.07] text-xs font-semibold text-emerald-100 transition hover:bg-emerald-400/[0.13] sm:h-11 sm:text-sm">
              <RefreshCw className={`mr-2 h-4 w-4 ${checking ? "animate-spin" : ""}`} /> Check payment status
            </Button>
            <p className="mt-1.5 text-center text-[9px] text-slate-500">{paymentDetected ? "A matching confirmed transfer was detected. Wallet crediting is not automated here." : "Automatic status checks every 2 seconds"}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── MAIN ─────────────────────────────────────────────────────────── */
export default function Deposits() {
  const { mode } = useAccountStore();
  const { data: deposits, isLoading, refetch: refetchDeposits } = useGetDeposits({ account: mode }, { query: { queryKey: getGetDepositsQueryKey({ account: mode }) } });
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { token } = useAuth();

  const [method, setMethod]       = useState<PayMethod>(METHODS[0]);
  const [gatewayOpen, setGatewayOpen] = useState(false);
  const [mpesaStep, setMpesaStep] = useState<1 | 2>(1);
  const [phone, setPhone]         = useState("");
  const [agentNameAcknowledged, setAgentNameAcknowledged] = useState(false);
  const [amount, setAmount]       = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [depositState, setDepositState] = useState<DepositState>("idle");
  const [checkoutRequestId, setCheckoutRequestId] = useState<string | null>(null);
  const [pendingAmount, setPendingAmount] = useState(0);
  const [receipt, setReceipt]     = useState<string | null>(null);
  const [search, setSearch]       = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("mobile");
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = () => { if (pollingRef.current) { clearInterval(pollingRef.current); pollingRef.current = null; } };
  useEffect(() => () => stopPolling(), []);

  const startPolling = (cid: string) => {
    stopPolling();
    pollingRef.current = setInterval(async () => {
      try {
        const apiBase = String(import.meta.env.VITE_API_URL || "/api").replace(/\/+$/, "");
        const res = await fetch(
          `${apiBase}/mpesa/status/${encodeURIComponent(cid)}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );
        if (!res.ok) return;
        const data = await res.json();
        if (data.status === "completed") {
          stopPolling(); setDepositState("completed"); setReceipt(data.mpesaReceiptNumber || null);
          queryClient.invalidateQueries({ queryKey: getGetDepositsQueryKey({ account: mode }) }); refetchDeposits();
          toast({ title: "Payment confirmed!", description: `$${(Number(data.amount) / USD_RATE).toFixed(2)} USD added to your wallet.` });
        } else if (data.status === "failed") {
          stopPolling(); setDepositState("failed");
          toast({ title: "Payment failed", description: "The M-PESA transaction was cancelled or failed.", variant: "destructive" });
        }
      } catch {}
    }, 3000);
  };

  const handlePhoneChange = (val: string) => {
    // Keep the number in the format the user types (07... or 254...).
    // The API normalizes both formats to 254... before sending the STK Push.
    setPhone(val.replace(/\D/g, "").slice(0, 12));
  };

  const handleMpesaDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Number(amount);
    if (isNaN(numAmount) || numAmount < 5) { toast({ title: "Invalid amount", description: `Minimum deposit is $5 USD (KES ${(5 * USD_RATE).toLocaleString()})`, variant: "destructive" }); return; }
    const normalizedPhone = phone.startsWith("0") ? "254" + phone.slice(1) : phone.startsWith("254") ? phone : "254" + phone;
    if (!/^254(?:7|1)\d{8}$/.test(normalizedPhone)) { toast({ title: "Invalid phone", description: "Enter a valid Kenyan mobile number starting with 07… or 254…", variant: "destructive" }); return; }
    if (!agentNameAcknowledged) { toast({ title: "Confirm recipient first", description: "Confirm that you will only approve the M-PESA prompt if it names Stephen Meja Muhoro and shows the correct amount.", variant: "destructive" }); return; }
    setIsSending(true);
    try {
      const kesAmount = Math.round(numAmount * USD_RATE);
      const apiBase = String(import.meta.env.VITE_API_URL || "/api").replace(/\/+$/, "");
      const res = await fetch(`${apiBase}/mpesa/stkpush`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ phone, amount: kesAmount }) });
      const data = await res.json();
      if (!res.ok) { toast({ title: "Deposit failed", description: data.error || "Please try again.", variant: "destructive" }); return; }
      setPendingAmount(numAmount); setCheckoutRequestId(data.checkoutRequestId);
      setDepositState("pending"); startPolling(data.checkoutRequestId);
      toast({ title: "Check your phone!", description: data.message });
      setAmount("");
    } catch { toast({ title: "Network error", description: "Please check your connection and try again.", variant: "destructive" }); }
    finally { setIsSending(false); }
  };

  const handleSimDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    const isVisaOrMastercard = method.id === "visa" || method.id === "master";
    const cardDigits = cardNumber.replace(/\D/g, "");
    const validCardNumber = method.id === "visa" ? isValidVisa(cardDigits) : method.id === "master" ? isValidMastercard(cardDigits) : true;
    if (isVisaOrMastercard && (!validCardNumber || !isValidCardExpiry(cardExpiry) || !/^\d{3}$/.test(cardCvv))) {
      toast({ title: "Invalid card details", description: "Check the card number, future expiry date and 3-digit CVV.", variant: "destructive" });
      return;
    }
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount < method.min) { toast({ title: "Invalid amount", description: `Minimum deposit is ${method.min} USD.`, variant: "destructive" }); return; }
    setIsSending(true);
    await new Promise(r => setTimeout(r, 1500));
    setPendingAmount(numAmount); setDepositState("completed");
    toast({ title: "Request received!", description: "Your $" + numAmount + " USD deposit request has been submitted." });
    setAmount("");
    if (isVisaOrMastercard) { setCardNumber(""); setCardExpiry(""); setCardCvv(""); }
    setIsSending(false);
  };

  const handleReset = () => { stopPolling(); setDepositState("idle"); setCheckoutRequestId(null); setReceipt(null); setAgentNameAcknowledged(false); };

  const isCrypto = method.type === "crypto";
  const cryptoAddr = CRYPTO_ADDRESSES[method.id];

  const filteredDeposits = deposits?.filter(d => {
    if (!search) return true;
    return d.mpesaReceiptNumber?.includes(search) || String(d.amount).includes(search);
  });

  return (
    <div className="p-3 pb-24 space-y-3 sm:p-6 sm:pb-32 sm:space-y-6 max-w-6xl mx-auto min-h-screen">
      <div>
        {gatewayOpen ? (
          <div className="flex flex-col items-start gap-3 sm:gap-4">
            <Button type="button" variant="outline" size="sm" onClick={() => setGatewayOpen(false)} className="group inline-flex h-11 items-center gap-3 rounded-2xl border border-emerald-400/20 bg-gradient-to-r from-[#111b1c] to-[#101419] px-3.5 text-xs font-semibold text-slate-200 shadow-[0_4px_18px_rgba(0,0,0,0.22)] transition-all duration-200 hover:border-emerald-400/45 hover:bg-emerald-400/[0.07] hover:text-white hover:shadow-[0_0_18px_rgba(16,185,129,0.13)] active:scale-[0.98] sm:h-12 sm:px-4 sm:text-sm">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-400/20 bg-emerald-400/10 text-emerald-300 transition-all group-hover:border-emerald-300/40 group-hover:bg-emerald-400/20 group-hover:shadow-[0_0_12px_rgba(16,185,129,0.25)]">←</span>
              <span className="flex flex-col items-start gap-0.5">
                <span className="leading-none">Back to payment methods</span>
                <span className="text-[9px] font-medium uppercase tracking-[0.12em] text-slate-500 group-hover:text-emerald-300/80">Return</span>
              </span>
            </Button>
            <div className="min-w-0">
              {method.id === "mpesa" && mpesaStep === 1 && <>
                <h1 className="text-xl font-bold leading-tight tracking-tight text-white sm:text-2xl">Confirm your M-PESA recipient</h1>
                <p className="mt-1 text-xs text-slate-400 sm:text-sm">Check the verified details before continuing.</p>
              </>}
            </div>
          </div>
        ) : (
          <>
            <h1 className="text-3xl font-bold tracking-tight">Deposit</h1>
            <p className="text-muted-foreground mt-1 text-sm">Fund your wallet using your preferred payment method.</p>
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-3 sm:gap-6">
        {/* Left: method picker + form */}
        <div className="lg:col-span-2 space-y-3 sm:space-y-4">
          {!gatewayOpen && <>
          {/* Method type filter */}
          <div className="flex gap-1 bg-muted/30 rounded-xl p-1">
            {[["mobile","Mobile"],["card","Card/E-wallet"],["crypto","Crypto"]].map(([v, l]) => (
              <button key={v} onClick={() => setTypeFilter(v)} className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold transition-all ${typeFilter === v ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}>{l}</button>
            ))}
          </div>

          {/* Method grid */}
          <div className="grid grid-cols-2 gap-2">
            {METHODS.filter(m => ["mpesa","visa","master","usdttrc"].includes(m.id) && (typeFilter === "mobile" ? m.id === "mpesa" : typeFilter === "card" ? ["visa","master"].includes(m.id) : m.id === "usdttrc")).map(m => (
              <MethodCard key={m.id} m={m} selected={false} onClick={() => { setMethod(m); setDepositState("idle"); setAmount(""); setReceipt(null); setCheckoutRequestId(null); setAgentNameAcknowledged(false); setMpesaStep(1); setGatewayOpen(true); }} />
            ))}
          </div>

          </>}

          {gatewayOpen && method.sim && (
            <div className="flex items-start gap-2 text-xs text-muted-foreground bg-muted/30 border border-border rounded-xl p-3">
              <Info className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
              <span>{method.label} deposits are processed manually. Contact support after submitting.</span>
            </div>
          )}

          {/* Dedicated payment gateway view */}
          {gatewayOpen && <Card className={method.id === "mpesa" ? "mt-3 h-auto self-start flex flex-col overflow-hidden rounded-2xl border border-emerald-400/20 bg-gradient-to-b from-[#111c1b] via-card to-card shadow-[0_12px_40px_rgba(0,0,0,0.24)] sm:mt-4" : "border-border"}>
            <CardHeader className="border-b border-white/[0.06] px-4 pb-3 pt-4 sm:px-5 sm:pb-4 sm:pt-5">
              <div className="flex items-center gap-3">
                <div
                  className={method.id === "mpesa"
                    ? "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-300/20 bg-gradient-to-br from-emerald-400 to-emerald-700 text-xl font-black text-white shadow-[0_4px_18px_rgba(16,185,129,0.2)]"
                    : "w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs text-white"}
                  style={method.id === "mpesa" ? undefined : { backgroundColor: method.color }}
                >
                  {method.id === "mpesa" ? <span className="drop-shadow-md">M</span> : method.logo}
                </div>
                <div className="min-w-0">
                  <CardTitle className="text-base font-bold leading-tight">{method.id === "mpesa" ? "M-PESA P2P" : `${method.label} Deposit`}</CardTitle>
                  {method.id !== "mpesa" && <CardDescription className="text-xs">Minimum: ${method.min} USD · Fee: ${method.fee}</CardDescription>}
                </div>
              </div>
            </CardHeader>
            <CardContent className="flex flex-col px-3 pb-3 pt-3 sm:px-5 sm:pb-5 sm:pt-4">
              {depositState === "idle" && (
                <>
                  {/* M-PESA P2P */}
                  {method.id === "mpesa" && (
                    <form onSubmit={handleMpesaDeposit} className="flex flex-col gap-3 sm:gap-4">
                      {mpesaStep === 1 && <>
                      <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#0c1417]/90 p-3.5 sm:p-4">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <motion.div animate={{ scale: [1, 1.045, 1], boxShadow: ["0 0 5px rgba(16,185,129,0.16), 0 0 12px rgba(16,185,129,0.08)", "0 0 14px rgba(16,185,129,0.48), 0 0 30px rgba(16,185,129,0.24)", "0 0 5px rgba(16,185,129,0.16), 0 0 12px rgba(16,185,129,0.08)"] }} transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }} className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-400/15 text-emerald-300 ring-1 ring-emerald-400/20"><CheckCircle2 className="h-5 w-5 drop-shadow-[0_0_7px_rgba(52,211,153,0.95)]" /></motion.div>
                            <div className="min-w-0"><p className="text-sm font-semibold text-white">Tradollar P2P agent</p><p className="text-xs text-slate-400">Official payment recipient</p></div>
                          </div>
                          <motion.span animate={{ boxShadow: ["0 0 4px rgba(16,185,129,0.12), 0 0 10px rgba(16,185,129,0.06)", "0 0 12px rgba(16,185,129,0.38), 0 0 24px rgba(16,185,129,0.18)", "0 0 4px rgba(16,185,129,0.12), 0 0 10px rgba(16,185,129,0.06)"], borderColor: ["rgba(110,231,183,0.28)", "rgba(110,231,183,0.72)", "rgba(110,231,183,0.28)"] }} transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut", delay: 0.25 }} className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-300/40 bg-emerald-400/[0.13] px-2.5 py-1.5 text-[10px] font-semibold text-emerald-200"><CheckCircle2 className="h-3.5 w-3.5 drop-shadow-[0_0_6px_rgba(52,211,153,0.95)]" /> VERIFIED</motion.span>
                        </div>
                        <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] px-3.5 py-3">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">Recipient name</p>
                          <p className="mt-1 text-lg font-bold tracking-tight text-white sm:text-xl">{MPESA_AGENT_NAME}</p>
                        </div>
                        <div className="flex items-start gap-2.5 rounded-xl border border-amber-400/15 bg-amber-400/[0.055] px-3 py-3">
                          <span className="mt-0.5 text-amber-400"><Info className="h-4 w-4" /></span>
                          <div><p className="text-xs font-semibold text-amber-300">Before entering your PIN</p><p className="mt-1 text-xs leading-relaxed text-slate-400">When the STK prompt arrives, confirm the recipient name and amount on your M-PESA screen. Cancel if either detail differs.</p></div>
                        </div>
                        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/[0.08] bg-[#080e12] p-3.5 text-xs leading-relaxed text-slate-300 transition-colors hover:border-emerald-400/25 sm:p-4">
                          <input type="checkbox" checked={agentNameAcknowledged} onChange={e => setAgentNameAcknowledged(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-500" />
                          <span>I confirm the recipient must be <strong className="text-white">{MPESA_AGENT_NAME}</strong> and will only authorize payment if the name and amount on the M-PESA prompt match.</span>
                        </label>
                      </div>
                      <Button type="button" className="mt-1 h-12 w-full rounded-xl bg-gradient-to-r from-emerald-500 to-green-600 text-sm font-bold text-white shadow-[0_6px_18px_rgba(16,185,129,0.18)] transition-all hover:from-emerald-400 hover:to-green-500 sm:h-12 sm:text-base" onClick={() => setMpesaStep(2)}>Next</Button>
                      </>}
                      {mpesaStep === 2 && <>
                      <div className="space-y-2 rounded-2xl border border-white/[0.07] bg-[#0c1417]/75 p-3.5 sm:p-4">
                        <div className="flex items-center justify-between gap-2">
                          <Label className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-300">M-PESA phone number</Label>
                          <span className="text-[10px] font-medium text-emerald-300/80">STK recipient</span>
                        </div>
                        <Input placeholder="07XX XXX XXX or 2547XXXXXXXX" value={phone} onChange={e => handlePhoneChange(e.target.value)} maxLength={12} inputMode="numeric" className="h-12 rounded-xl border-white/[0.09] bg-[#080e12] px-4 font-mono text-base tracking-wide text-white placeholder:text-slate-600 focus-visible:border-emerald-400/50 focus-visible:ring-2 focus-visible:ring-emerald-400/15" />
                        <p className="flex items-center gap-2 text-[11px] text-slate-500"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]" />Enter the number that should receive the STK Push.</p>
                      </div>
                      <div className="space-y-2 rounded-2xl border border-white/[0.07] bg-[#0c1417]/75 p-3.5 sm:p-4">
                        <div className="flex items-center justify-between gap-2">
                          <Label className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-300">Amount to deposit</Label>
                          <span className="rounded-full border border-emerald-400/15 bg-emerald-400/[0.07] px-2 py-1 text-[10px] font-semibold text-emerald-300">USD</span>
                        </div>
                        <div className="relative">
                          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg font-semibold text-slate-500">$</span>
                          <Input type="number" value={amount} onChange={e => setAmount(e.target.value)} min={5} step="0.01" placeholder="0.00" className="h-14 rounded-xl border-white/[0.09] bg-[#080e12] pl-9 pr-4 font-mono text-xl font-semibold tracking-wide text-white placeholder:text-slate-600 focus-visible:border-emerald-400/50 focus-visible:ring-2 focus-visible:ring-emerald-400/15" />
                        </div>
                        {amount && Number(amount) > 0 && (
                          <div className="rounded-xl border border-emerald-400/15 bg-gradient-to-r from-emerald-400/[0.08] to-transparent p-3">
                            <div className="flex items-center justify-between gap-2"><span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">Estimated M-PESA amount</span><span className="text-[10px] text-slate-500">Live conversion</span></div>
                            <p className="mt-1 text-xl font-bold tracking-tight text-emerald-300">KES {(Number(amount) * USD_RATE).toLocaleString()}</p>
                            <div className="mt-2 flex flex-wrap items-center justify-between gap-1 border-t border-white/[0.06] pt-2 text-[10px] text-slate-500"><span>Deposit: ${(Number(amount)||0).toFixed(2)} USD</span><span>Rate: $1 = {USD_RATE} KES · Fee: $0.00</span></div>
                          </div>
                        )}
                        {(amount.trim() !== "" && Number(amount) > 0 && Number(amount) < 5) && (
                          <div role="status" className="flex items-center gap-3 rounded-xl border border-amber-400/25 bg-gradient-to-r from-amber-400/[0.12] via-amber-400/[0.07] to-transparent px-3.5 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_0_18px_rgba(245,158,11,0.07)]">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-300/25 bg-amber-400/10 text-amber-300"><Info className="h-4 w-4" /></span>
                            <div className="min-w-0 flex-1">
                              <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-amber-300/80">Minimum deposit required</p>
                              <p className="mt-0.5 text-sm font-extrabold tracking-tight text-amber-200">$5 USD <span className="px-1 text-amber-400/60">·</span> KES {(5 * USD_RATE).toLocaleString()}</p>
                            </div>
                            <span className="shrink-0 rounded-full border border-amber-300/20 bg-amber-300/10 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-amber-200">Required</span>
                          </div>
                        )}
                        <div className="space-y-2 pt-1">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">Quick select</p>
                          <div className="grid grid-cols-3 gap-2">
                            {QUICK_AMOUNTS.map(q => (
                              <button key={q} type="button" onClick={() => setAmount(String(q))} className={`min-h-11 rounded-xl border px-2 py-2 text-xs font-semibold transition-all duration-150 active:scale-[0.97] ${amount === String(q) ? "border-emerald-400/60 bg-emerald-400/[0.13] text-emerald-200 shadow-[0_0_14px_rgba(16,185,129,0.14)] ring-1 ring-emerald-400/20" : "border-white/[0.07] bg-[#080e12] text-slate-400 hover:border-emerald-400/30 hover:bg-emerald-400/[0.04] hover:text-slate-200"}`}>${q}</button>
                            ))}
                          </div>
                        </div>
                      </div>
                      <Button type="submit" className="h-12 w-full rounded-xl bg-gradient-to-r from-emerald-500 to-green-600 text-sm font-bold text-white shadow-[0_8px_22px_rgba(16,185,129,0.2)] transition-all hover:from-emerald-400 hover:to-green-500 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 sm:h-13 sm:text-base" disabled={isSending || !amount || Number(amount) < 5 || !agentNameAcknowledged}>
                        {isSending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Sending…</> : "Continue to M-PESA prompt"}
                      </Button>
                      </>}
                    </form>
                  )}

                  {/* Crypto */}
                  {method.id === "usdttrc" ? (
                    <UsdtTrc20Deposit address={cryptoAddr} toast={toast} />
                  ) : isCrypto && (
                    <div className="space-y-4">
                      <div className="bg-muted/30 rounded-xl p-4 text-center space-y-3">
                        <p className="text-xs text-muted-foreground">Send {method.currency} to this address</p>
                        <div className="w-24 h-24 bg-white rounded-xl mx-auto flex items-center justify-center text-4xl font-bold" style={{ color: method.color }}>{method.logo}</div>
                        <div className="bg-background border border-border rounded-lg p-2">
                          <p className="font-mono text-[10px] break-all text-foreground">{cryptoAddr}</p>
                        </div>
                        <button onClick={() => { navigator.clipboard.writeText(cryptoAddr); toast({ title: "Address copied!" }); }} className="text-xs text-primary hover:underline">Copy Address</button>
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-sm">Amount ({method.currency})</Label>
                        <Input type="number" placeholder={`Min ${method.min}`} value={amount} onChange={e => setAmount(e.target.value)} className="h-11 bg-card font-mono" />
                      </div>
                      <Button onClick={handleSimDeposit as any} className="w-full h-11 font-semibold" style={{ backgroundColor: method.color }} disabled={isSending}>
                        {isSending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Processing…</> : `Confirm ${method.label} Deposit`}
                      </Button>
                      <p className="text-[10px] text-muted-foreground text-center flex items-center justify-center gap-1"><Info className="w-3 h-3" />Processing: {method.time}</p>
                    </div>
                  )}

                  {/* All other methods */}
                  {!isCrypto && method.id !== "mpesa" && (
                    <form onSubmit={handleSimDeposit} className="space-y-4">
                      {(method.type === "card" || method.id === "paypal" || method.id === "skrill" || method.id === "neteller" || method.id === "pm") && (
                        <div className="space-y-3">
                          {(method.id === "visa" || method.id === "master") && <>
                            <div className="space-y-1.5">
                              <Label className="text-sm">Card Number</Label>
                              <Input placeholder="1234 5678 9012 3456" value={cardNumber}
                                onChange={e => setCardNumber(e.target.value.replace(/\D/g, "").slice(0, 19).replace(/(.{4})/g, "$1 ").trim())}
                                inputMode="numeric" autoComplete="cc-number" maxLength={23}
                                aria-invalid={cardNumber.length > 0 && !(method.id === "visa" ? isValidVisa(cardNumber.replace(/\D/g, "")) : isValidMastercard(cardNumber.replace(/\D/g, "")))}
                                className="h-11 bg-card font-mono" />
                              {cardNumber.length > 0 && !(method.id === "visa" ? isValidVisa(cardNumber.replace(/\D/g, "")) : isValidMastercard(cardNumber.replace(/\D/g, ""))) && (
                                <p className="text-xs text-red-500">{method.id === "visa" ? "Enter a valid Visa number." : "Enter a valid Mastercard number."}</p>
                              )}
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                              <div className="space-y-1.5">
                                <Label className="text-sm">Expiry</Label>
                                <Input placeholder="MM/YY" value={cardExpiry}
                                  onChange={e => {
                                    const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
                                    setCardExpiry(digits.length > 2 ? digits.slice(0, 2) + "/" + digits.slice(2) : digits);
                                  }}
                                  inputMode="numeric" autoComplete="cc-exp" maxLength={5}
                                  aria-invalid={cardExpiry.length > 0 && !isValidCardExpiry(cardExpiry)}
                                  className="h-11 bg-card font-mono" />
                                {cardExpiry.length > 0 && !isValidCardExpiry(cardExpiry) && (
                                  <p className="text-xs text-red-500">Enter a valid, unexpired MM/YY date.</p>
                                )}
                              </div>
                              <div className="space-y-1.5">
                                <Label className="text-sm">CVV</Label>
                                <Input placeholder="123" value={cardCvv}
                                  onChange={e => setCardCvv(e.target.value.replace(/\D/g, "").slice(0, 3))}
                                  inputMode="numeric" autoComplete="cc-csc" maxLength={3}
                                  aria-invalid={cardCvv.length > 0 && !/^\d{3}$/.test(cardCvv)}
                                  className="h-11 bg-card font-mono" />
                                {cardCvv.length > 0 && !/^\d{3}$/.test(cardCvv) && (
                                  <p className="text-xs text-red-500">CVV must contain exactly 3 digits.</p>
                                )}
                              </div>
                            </div>
                          </>}
                          {["paypal","skrill","neteller","pm","airtel"].includes(method.id) && (
                            <div className="space-y-1.5">
                              <Label className="text-sm">{method.id === "airtel" ? "Airtel Phone" : "Account Email/ID"}</Label>
                              <Input placeholder={method.id === "airtel" ? "0730XXXXXX" : "account@email.com"} className="h-11 bg-card font-mono" />
                            </div>
                          )}
                        </div>
                      )}
                      {method.id === "bank" && (
                        <div className="bg-muted/30 rounded-xl p-4 space-y-2 text-sm">
                          <p className="font-semibold">Bank Transfer Details</p>
                          {[["Bank","Equity Bank Kenya"],["Account Name","Tradollar Limited"],["Account No.","0123456789"],["Branch","Westlands"],["Swift Code","EQBLKENA"]].map(([l,v]) => (
                            <div key={l} className="flex justify-between text-xs"><span className="text-muted-foreground">{l}</span><span className="font-semibold">{v}</span>
                          </div>))}
                        </div>
                      )}
                      <div className="space-y-1.5">
                        <Label className="text-sm">Deposit Amount (USD)</Label>
                        <Input type="number" placeholder={`Min $${method.min}`} value={amount} onChange={e => setAmount(e.target.value)} className="h-11 bg-card font-mono text-lg" />
                        {(method.id === "airtel") && amount && Number(amount) > 0 && (
                          <div className="bg-primary/5 border border-primary/20 rounded-lg px-3 py-2 space-y-0.5">
                            <p className="text-xs text-muted-foreground">Equivalent: <span className="font-bold text-foreground">KES {(Number(amount) * USD_RATE).toLocaleString()}</span></p>
                            <p className="text-[10px] text-muted-foreground">Exchange Rate: 1 USD = {USD_RATE} KES</p>
                          </div>
                        )}
                        {(method.id === "airtel") && (!amount || Number(amount) < 10) && (
                          <p className="text-[10px] text-yellow-400">Minimum Deposit: $10 USD (KES {(10 * USD_RATE).toLocaleString()})</p>
                        )}
                      </div>
                      <Button type="submit" className="w-full h-11 font-semibold text-white" style={{ backgroundColor: method.color }} disabled={isSending || !amount || !Number.isFinite(Number(amount)) || Number(amount) < method.min || ((method.id === "visa" || method.id === "master") && (!(method.id === "visa" ? isValidVisa(cardNumber.replace(/\D/g, "")) : isValidMastercard(cardNumber.replace(/\D/g, ""))) || !isValidCardExpiry(cardExpiry) || !/^\d{3}$/.test(cardCvv)))}>
                        {isSending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Processing…</> : `Deposit via ${method.label}`}
                      </Button>
                    </form>
                  )}
                </>
              )}

              {/* M-PESA pending */}
              {depositState === "pending" && (
                <div className="text-center space-y-5 py-4">
                  <div className="w-16 h-16 rounded-full bg-yellow-500/10 border-2 border-yellow-500/30 flex items-center justify-center mx-auto"><Smartphone className="w-7 h-7 text-yellow-500 animate-pulse" /></div>
                  <div><p className="font-semibold">Verify before entering your PIN</p><p className="text-muted-foreground text-sm mt-1">STK Push sent to <span className="font-mono font-medium">{phone}</span>.</p><p className="mt-2 text-sm font-semibold">Expected recipient: {MPESA_AGENT_NAME}</p><p className="mt-1 text-xs text-amber-600">On your phone, confirm the recipient name is exactly the expected name and the KES amount is correct. Cancel the prompt if anything differs. Never share your M-PESA PIN.</p></div>
                  <div className="bg-card border border-border rounded-lg p-4 space-y-1"><p className="text-xs text-muted-foreground">Amount</p><p className="text-2xl font-bold font-mono">${pendingAmount.toLocaleString()} USD</p><p className="text-xs text-muted-foreground">≈ KES {(pendingAmount * USD_RATE).toLocaleString()}</p></div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground justify-center"><Loader2 className="w-3.5 h-3.5 animate-spin" />Waiting for confirmation…</div>
                  <button onClick={handleReset} className="text-xs text-muted-foreground hover:text-foreground underline">Cancel</button>
                </div>
              )}

              {/* Completed */}
              {depositState === "completed" && (
                <div className="text-center space-y-5 py-4">
                  <div className="w-16 h-16 rounded-full bg-green-500/10 border-2 border-green-500/30 flex items-center justify-center mx-auto"><CheckCircle2 className="w-8 h-8 text-green-500" /></div>
                  <div><p className="font-semibold text-green-500">Payment Confirmed!</p><p className="text-muted-foreground text-sm mt-1"><span className="font-bold text-foreground">{pendingAmount} {method.currency}</span> added to your wallet.</p></div>
                  {receipt && <div className="bg-card border border-border rounded-lg p-3"><p className="text-xs text-muted-foreground">Receipt</p><p className="font-mono font-bold text-sm">{receipt}</p></div>}
                  <Button onClick={handleReset} variant="outline" className="w-full">Make another deposit</Button>
                </div>
              )}

              {/* Failed */}
              {depositState === "failed" && (
                <div className="text-center space-y-5 py-4">
                  <div className="w-16 h-16 rounded-full bg-red-500/10 border-2 border-red-500/30 flex items-center justify-center mx-auto"><XCircle className="w-8 h-8 text-red-500" /></div>
                  <div><p className="font-semibold text-red-500">Payment Failed</p><p className="text-muted-foreground text-sm mt-1">Transaction was cancelled or timed out.</p></div>
                  <Button onClick={handleReset} variant="outline" className="w-full">Try again</Button>
                </div>
              )}
            </CardContent>
          </Card>}
        </div>

        {/* Right: History stays on the method-selection page */}
        {!gatewayOpen && <div className="lg:col-span-3 space-y-4">
          {/* Summary */}
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: "Total Deposits", value: deposits ? deposits.filter(d => d.status === "completed").length : 0, sub: "Completed" },
              { label: "Total Amount", value: deposits ? `$${(deposits.filter(d => d.status === "completed").reduce((a, d) => a + Number(d.amount), 0) / USD_RATE).toFixed(2)} USD` : "—", sub: "Deposited" },
              { label: "Pending", value: deposits ? deposits.filter(d => d.status === "pending").length : 0, sub: "In progress" },
            ].map(({ label, value, sub }) => (
              <div key={label} className="glass-card rounded-2xl p-4 text-center">
                <p className="text-xl font-bold">{value}</p>
                <p className="text-xs font-medium text-foreground">{label}</p>
                <p className="text-[10px] text-muted-foreground">{sub}</p>
              </div>
            ))}
          </div>

          <Card className="border-border">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <CardTitle className="text-base">Transaction History</CardTitle>
                <div className="flex gap-2">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                    <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search…" className="pl-8 pr-3 py-1.5 h-8 text-xs bg-background border border-border rounded-lg outline-none focus:border-primary/50 w-36" />
                  </div>
                  <button onClick={() => refetchDeposits()} className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent transition-colors" title="Refresh"><RefreshCw className="w-3.5 h-3.5" /></button>
                  <button onClick={() => toast({ title: "Receipt download coming soon" })} className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent transition-colors" title="Download"><Download className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="w-full overflow-x-auto">
                <Table className="min-w-[620px]">
                  <TableHeader>
                    <TableRow className="border-border">
                      <TableHead className="pl-6 text-xs whitespace-nowrap">Date</TableHead>
                      <TableHead className="text-xs whitespace-nowrap">Amount</TableHead>
                      <TableHead className="text-xs whitespace-nowrap">Method</TableHead>
                      <TableHead className="text-xs whitespace-nowrap">Status</TableHead>
                      <TableHead className="pr-6 text-xs whitespace-nowrap">Reference</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading ? (
                      <TableRow><TableCell colSpan={5} className="text-center py-8"><Loader2 className="w-4 h-4 animate-spin mx-auto" /></TableCell></TableRow>
                    ) : filteredDeposits && filteredDeposits.length > 0 ? (
                      filteredDeposits.map(dep => (
                        <TableRow key={dep.id} className="border-border hover:bg-muted/20 transition-colors">
                          <TableCell className="pl-6 text-muted-foreground text-xs whitespace-nowrap">{format(new Date(dep.createdAt), "MMM d, yy HH:mm")}</TableCell>
                          <TableCell className="font-mono font-bold text-sm whitespace-nowrap">${(Number(dep.amount) / USD_RATE).toFixed(2)} <span className="text-muted-foreground font-normal text-xs">USD</span></TableCell>
                          <TableCell className="text-xs text-muted-foreground whitespace-nowrap">M-PESA</TableCell>
                          <TableCell className="whitespace-nowrap">
                            <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${dep.status === "completed" ? "bg-green-500/10 text-green-500" : dep.status === "failed" ? "bg-red-500/10 text-red-500" : "bg-yellow-500/10 text-yellow-500"}`}>
                              {dep.status === "completed" && <CheckCircle2 className="w-3 h-3" />}
                              {dep.status === "failed" && <XCircle className="w-3 h-3" />}
                              {dep.status === "pending" && <Clock className="w-3 h-3" />}
                              {dep.status}
                            </span>
                          </TableCell>
                          <TableCell className="pr-6 font-mono text-xs text-muted-foreground whitespace-nowrap">{dep.mpesaReceiptNumber || "—"}</TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow><TableCell colSpan={5} className="text-center py-12 text-muted-foreground text-sm">No deposit history yet.</TableCell></TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>}
      </div>
    </div>
  );
}