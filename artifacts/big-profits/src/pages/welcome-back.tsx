import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { ArrowRight, Check } from "lucide-react";
import { motion } from "framer-motion";

export default function WelcomeBack() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const name = user?.name?.trim() || "Trader";

  return (
    <div className="relative flex min-h-[calc(100dvh-3.5rem)] items-center justify-center overflow-hidden px-4 py-8 sm:px-6">
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/[0.07] blur-3xl" />

      <motion.section
        initial={{ opacity: 0, y: 14, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
        className="relative w-full max-w-[27rem] overflow-hidden rounded-2xl border border-border bg-card text-center shadow-xl shadow-black/20"
      >
        <div className="h-1 w-full bg-gradient-to-r from-primary/40 via-primary to-primary/40" />

        <div className="px-6 py-8 sm:px-9 sm:py-9">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 text-primary shadow-[0_0_32px_rgba(239,68,68,0.12)]">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <Check className="h-5 w-5" strokeWidth={3} />
            </div>
          </div>

          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Logged in successfully
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-[1.7rem]">
              Welcome back, <span className="text-primary">{name}</span>
            </h1>
            <p className="mx-auto max-w-sm text-sm leading-6 text-muted-foreground">
              You’re signed in and ready to pick up where you left off.
            </p>
          </div>

          <Button
            className="mt-7 h-12 w-full font-semibold shadow-lg shadow-primary/15 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-primary/25"
            onClick={() => setLocation("/dashboard")}
          >
            Continue to Dashboard
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>

          <p className="mt-5 text-[11px] font-medium tracking-wide text-muted-foreground/70">
            Welcome to Tradollar
          </p>
        </div>
      </motion.section>
    </div>
  );
}
