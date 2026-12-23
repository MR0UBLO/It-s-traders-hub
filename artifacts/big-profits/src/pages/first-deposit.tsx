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
    <main className="relative flex min-h-[calc(100dvh-7.5rem)] items-center justify-center overflow-hidden px-3 py-2 sm:min-h-[calc(100dvh-3.5rem)] sm:px-4 sm:py-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/5 blur-3xl"
      />

      <section className="relative w-full max-w-md overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[0_16px_50px_-26px_rgba(0,0,0,0.55)] sm:rounded-3xl">
        <div className="h-1 w-full bg-gradient-to-r from-primary/40 via-primary to-primary/40" />

        <div className="space-y-3 p-3 text-center sm:space-y-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 text-left">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary">
                <Wallet className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold tracking-[0.13em] text-foreground sm:text-xs">
                  ACCOUNT ACTIVATION
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground sm:text-xs">
                  Your trading journey starts here
                </p>
              </div>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2 py-1 text-[10px] font-semibold tracking-wide text-emerald-500">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              READY
            </span>
          </div>

          <div className="h-px bg-border/80" />

          <div className="space-y-1.5">
            <div className="relative mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-primary/20 bg-gradient-to-br from-primary/15 via-primary/10 to-transparent text-primary shadow-[0_0_30px_-16px_hsl(var(--primary)/0.65)] sm:h-16 sm:w-16">
              <Wallet className="h-6 w-6" strokeWidth={1.7} />
              <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border-[3px] border-card bg-emerald-500 text-white">
                <Check className="h-2.5 w-2.5" strokeWidth={3} />
              </span>
            </div>

            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-primary sm:text-xs">
                <Sparkles className="h-3 w-3" />
                Welcome to Tradollar
              </div>
              <h1 className="text-lg font-bold tracking-tight sm:text-2xl">
                You're Almost Ready!
              </h1>
              <p className="mx-auto max-w-sm text-xs leading-[1.15rem] text-muted-foreground sm:text-sm sm:leading-6">
                Your account has been created successfully. Fund your real
                wallet to take the next step in your live trading journey.
              </p>
            </div>
          </div>

          <div className="space-y-1.5 rounded-xl border border-border/80 bg-muted/30 p-2.5 text-left">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold tracking-[0.12em] text-muted-foreground sm:text-[11px]">
                ACCOUNT STATUS
              </span>
              <span className="text-[10px] font-semibold text-emerald-500 sm:text-xs">
                Registration complete
              </span>
            </div>
            <div
              className="flex items-center gap-2"
              aria-label="Registration complete, first deposit pending"
            >
              <div className="h-1.5 flex-1 rounded-full bg-primary" />
              <div className="h-1.5 flex-1 rounded-full bg-border" />
            </div>
            <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                <Check className="h-3.5 w-3.5 text-emerald-500" />
                Registration
              </span>
              <span className="text-muted-foreground">First deposit pending</span>
            </div>
          </div>

          <div className="space-y-2">
            <Button
              className="h-10 w-full rounded-xl text-sm font-bold shadow-md shadow-primary/20 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-primary/25"
              onClick={() => setLocation("/deposits")}
            >
              Make Your First Deposit
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              className="h-10 w-full rounded-xl border-border/80 bg-transparent text-sm font-semibold transition-colors hover:bg-muted/60"
              onClick={() => setLocation("/dashboard")}
            >
              <LayoutDashboard className="mr-2 h-4 w-4" />
              Continue to Dashboard
            </Button>
          </div>

          <div className="flex items-center justify-center gap-1.5 text-[10px] text-muted-foreground sm:text-xs">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
            Secure account activation
          </div>
        </div>
      </section>
    </main>
  );
}
