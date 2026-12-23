import { useLocation } from "wouter";
import {
  Wallet,
  ArrowRight,
  LayoutDashboard,
  ShieldCheck,
  Check,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export default function FirstDeposit() {
  const [, setLocation] = useLocation();

  return (
    <main className="relative flex min-h-[70vh] items-center justify-center overflow-hidden px-4 py-10 sm:py-14">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/5 blur-3xl"
      />

      <section className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-border/80 bg-card shadow-[0_20px_70px_-28px_rgba(0,0,0,0.55)]">
        <div className="h-1 w-full bg-gradient-to-r from-primary/40 via-primary to-primary/40" />

        <div className="space-y-7 p-5 text-center sm:p-8">
          <div className="flex items-center justify-between gap-3 text-left">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                <Wallet className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold tracking-[0.16em] text-foreground">
                  ACCOUNT ACTIVATION
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Your trading journey starts here
                </p>
              </div>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-emerald-500">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              READY
            </span>
          </div>

          <div className="h-px bg-border/80" />

          <div className="space-y-4">
            <div className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-[1.7rem] border border-primary/20 bg-gradient-to-br from-primary/15 via-primary/10 to-transparent text-primary shadow-[0_0_38px_-16px_hsl(var(--primary)/0.65)]">
              <Wallet className="h-9 w-9" strokeWidth={1.7} />
              <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-4 border-card bg-emerald-500 text-white">
                <Check className="h-3.5 w-3.5" strokeWidth={3} />
              </span>
            </div>

            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                <Sparkles className="h-3.5 w-3.5" />
                Welcome to Tradollar
              </div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                You're Almost Ready!
              </h1>
              <p className="mx-auto max-w-sm text-sm leading-6 text-muted-foreground sm:text-[15px]">
                Your account has been created successfully. Fund your real
                wallet to take the next step in your live trading journey.
              </p>
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border border-border/80 bg-muted/30 p-4 text-left">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[11px] font-bold tracking-[0.14em] text-muted-foreground">
                ACCOUNT STATUS
              </span>
              <span className="text-xs font-semibold text-emerald-500">
                Registration complete
              </span>
            </div>
            <div className="flex items-center gap-2" aria-label="Registration complete, first deposit pending">
              <div className="h-1.5 flex-1 rounded-full bg-primary" />
              <div className="h-1.5 flex-1 rounded-full bg-border" />
            </div>
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                <Check className="h-3.5 w-3.5 text-emerald-500" />
                Registration
              </span>
              <span className="text-muted-foreground">First deposit pending</span>
            </div>
          </div>

          <div className="space-y-3">
            <Button
              className="h-12 w-full rounded-xl text-sm font-bold shadow-lg shadow-primary/20 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-primary/25"
              onClick={() => setLocation("/deposits")}
            >
              Make Your First Deposit
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              className="h-12 w-full rounded-xl border-border/80 bg-transparent font-semibold transition-colors hover:bg-muted/60"
              onClick={() => setLocation("/dashboard")}
            >
              <LayoutDashboard className="mr-2 h-4 w-4" />
              Continue to Dashboard
            </Button>
          </div>

          <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            Secure account activation
          </div>
        </div>
      </section>
    </main>
  );
}
