import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { API_BASE_URL } from "@/lib/api-url";
import { TrendingUp, Loader2 } from "lucide-react";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

type LoginValues = z.infer<typeof loginSchema>;

export default function Login() {
  const [, setLocation] = useLocation();
  const { setAuth } = useAuth();
  const { toast } = useToast();
  const [isPending, setIsPending] = useState(false);
  const [restrictionNotice, setRestrictionNotice] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    const notice = localStorage.getItem("bp_restriction_notice");
    if (notice) localStorage.removeItem("bp_restriction_notice");
    // Normalize older cached restriction copy so all restricted accounts see
    // the same current, M-PESA P2P disconnection notice instead of stale account-specific text.
    return notice?.startsWith("Access to Tradollar is restricted")
      ? "Access to Tradollar is restricted because you have not disconnected your withdrawal M-PESA P2P number from the portfolio used to make your first deposit. Please disconnect that number from the portfolio and contact support for assistance."
      : notice;
  });

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (values: LoginValues) => {
    setIsPending(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/auth/login`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(values),
          signal: AbortSignal.timeout(20000),
        }
      );

      // Read the response safely so proxy/HTML errors are not mislabeled as
      // generic network failures when the server did respond.
      const responseText = await res.text();
      let data: any = {};
      if (responseText) {
        try {
          data = JSON.parse(responseText);
        } catch {
          throw new Error(`The server returned an unexpected response (${res.status}). Please try again.`);
        }
      }

      if (!res.ok) {
        if (res.status === 403 && (data.error?.includes("Access to Tradollar is restricted") || data.error?.includes("temporarily suspended"))) {
          setRestrictionNotice(data.error);
          return;
        }
        if (data.requiresVerification) {
          toast({
            title: "Email not verified",
            description: data.devOtp
              ? "Use the verification code shown on the next screen."
              : "A new code has been sent to your email.",
          });

          setLocation(
            `/verify-otp?userId=${data.userId}&email=${encodeURIComponent(values.email)}&devOtp=${data.devOtp || ""}`
          );
          return;
        }
        toast({ title: "Login failed", description: data.error || "Check your credentials.", variant: "destructive" });
        return;
      }

      setAuth(data.token, data.user);
      if (data.adminSimulation) {
        toast({
          title: `Admin simulation #${data.adminSimulation.loginNumber}`,
          description: `${Number(data.adminSimulation.balance).toLocaleString()} simulated balance. This amount is not withdrawable.`,
        });
      }
      setLocation("/welcome-back");
    } catch (error) {
      const description = error instanceof DOMException && error.name === "TimeoutError"
        ? "The Tradollar server did not respond within 20 seconds. Please try again."
        : error instanceof TypeError
          ? "Unable to reach the Tradollar server. Check your connection and try again."
          : error instanceof Error
            ? error.message
            : "Please try again.";
      toast({ title: "Unable to log in", description, variant: "destructive" });
    } finally {
      setIsPending(false);
    }
  };

  if (restrictionNotice?.toLowerCase().includes("suspended")) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#080d18] px-5 py-10">
        <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-red-500/40 bg-[#111a2b] shadow-2xl">
          <div className="bg-red-600 px-6 py-3 text-center text-xs font-bold uppercase tracking-[0.28em] text-white">
            Tradollar • Account notice
          </div>
          <div className="px-7 py-10 text-center sm:px-12">
            <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full border border-red-400/40 bg-red-500/10 text-4xl text-red-400">!</div>
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.3em] text-red-400">Access suspended</p>
            <h1 className="mb-5 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">ACCOUNT FROZEN</h1>
            <p className="mx-auto max-w-md text-base leading-7 text-slate-300">
              Your Tradollar account has been temporarily suspended pending review.
            </p>
            <div className="my-7 rounded-xl border border-red-400/20 bg-red-500/10 p-5 text-left">
              <p className="mb-2 text-xs font-bold uppercase tracking-widest text-red-300">Reason for suspension</p>
              <p className="text-sm leading-6 text-slate-200">Non-cooperation with the Tradollar team.</p>
            </div>
            <p className="text-sm leading-6 text-slate-400">
              Please contact Tradollar support to discuss this suspension and request a review.
            </p>
            <div className="mt-8 border-t border-white/10 pt-5 text-xs text-slate-500">
              Your account records remain preserved • Tradollar Support
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-background">
      <div className="hidden lg:flex lg:w-1/2 bg-card border-r border-border flex-col justify-between p-12">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded bg-primary flex items-center justify-center">
            <TrendingUp className="w-4 h-4 text-white" />
          </div>
          <span className="text-lg font-bold tracking-tight">Tradollar</span>
        </div>
        <div className="space-y-4">
          <h2 className="text-4xl font-bold tracking-tight leading-tight">
            Your professional<br />
            <span className="text-primary">trading terminal.</span>
          </h2>
          <p className="text-muted-foreground leading-relaxed max-w-sm">
            Trade XAUUSD, EURUSD, and BTCUSD in real-time. Deposit via M-PESA and explore copy trading.
          </p>
        </div>
        <p className="text-xs text-muted-foreground">Professional trading platform. Not financial advice.</p>
      </div>

      <div className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm space-y-8">
          <div className="lg:hidden flex items-center gap-2 mb-2">
            <div className="w-7 h-7 rounded bg-primary flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold tracking-tight">Tradollar</span>
          </div>

          <div>
            <h1 className="text-2xl font-bold tracking-tight">Welcome back</h1>
            <p className="text-muted-foreground text-sm mt-1.5">Log in to your trading account</p>
            {restrictionNotice && (
              <div role="alert" className="mt-4 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                <p className="font-semibold mb-1">Account restricted</p>
                <p>{restrictionNotice}</p>
              </div>
            )}
          </div>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <Label className="text-sm font-medium">Email address</Label>
                    <FormControl>
                      <Input placeholder="you@example.com" {...field} className="h-11 bg-card border-border" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <Label className="text-sm font-medium">Password</Label>
                    <FormControl>
                      <Input type="password" placeholder="••••••••" autoComplete="current-password" {...field} className="h-11 bg-card border-border" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="-mt-2 flex justify-end">
                <Link href="/forgot-password" className="text-sm text-primary hover:underline font-medium">
                  Forgot password?
                </Link>
              </div>
              <Button type="submit" className="w-full h-11 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold" disabled={isPending}>
                {isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Logging in...</> : "Log In"}
              </Button>
            </form>
          </Form>

          <p className="text-center text-sm text-muted-foreground">
            Don't have an account?{" "}
            <Link href="/register" className="text-primary hover:underline font-medium">Sign up free</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
