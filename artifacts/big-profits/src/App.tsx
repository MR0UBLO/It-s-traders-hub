import Wallet from "@/pages/wallet";
import { Switch, Route, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";

import Home from "@/pages/home";
import Login from "@/pages/login";
import ForgotPassword from "@/pages/forgot-password";
import Register from "@/pages/register";
import VerifyOtp from "@/pages/verify-otp";
import Dashboard from "@/pages/dashboard";
import Trade from "@/pages/trade";
import Markets from "@/pages/markets";
import AiSignals from "@/pages/ai-signals";
import CopyTrading from "@/pages/copy-trading";
import AutoTrading from "@/pages/auto-trading";
import EATerminal from "@/pages/ea-terminal";
import Deposits from "@/pages/deposits";
import FirstDeposit from "@/pages/first-deposit";
import WelcomeBack from "@/pages/welcome-back";

import Withdraw from "@/pages/withdraw";
import Portfolio from "@/pages/portfolio";
import Admin from "@/pages/admin";
import SettingsPage from "@/pages/settings";
import Support from "@/pages/support";
import About from "@/pages/about";
import NotFound from "@/pages/not-found";

import { AppLayout } from "@/components/layout";
import { useAuth } from "@/hooks/use-auth";
import { useEffect, useState } from "react";
import { getSocket } from "@/lib/socket";
import { toast } from "@/hooks/use-toast";
import { API_BASE_URL } from "@/lib/api-url";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } },
});

function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  const { token, user, setAuth, logout, isAuthenticated } = useAuth();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const verifySession = async () => {
      if (!token) {
        if (!cancelled) setChecking(false);
        return;
      }

      try {
        const response = await fetch(`${API_BASE_URL}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (response.status === 401 || response.status === 403) {
          if (!cancelled) {
            if (response.status === 403) {
              const authError = await response.json().catch(() => ({}));
              if (authError.error) localStorage.setItem("bp_restriction_notice", authError.error);
            }
            localStorage.removeItem("bp_token");
            localStorage.removeItem("bp_user");
            logout();
          }
          return;
        }

        // Do not destroy a valid local session because of a temporary API/network failure.
        if (!response.ok) return;

        const verifiedUser = await response.json();
        if (!cancelled && verifiedUser) setAuth(token, verifiedUser);
      } catch {
        // Keep the existing session on transient connectivity failures.
      } finally {
        if (!cancelled) setChecking(false);
      }
    };

    verifySession();
    const sessionCheckInterval = window.setInterval(verifySession, 30_000);
    const handleFocus = () => { if (document.visibilityState === "visible") verifySession(); };
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleFocus);
    return () => {
      cancelled = true;
      window.clearInterval(sessionCheckInterval);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleFocus);
    };
  }, [token, setAuth]);

  if (checking) return null;

  if (!isAuthenticated || !user) {
    window.location.href = "/login";
    return null;
  }

  return <AppLayout><Component /></AppLayout>;
}

function LegacyRouteRedirect({ to }: { to: string }) {
  const [, setLocation] = useLocation();
  useEffect(() => {
    setLocation(to + window.location.search + window.location.hash);
  }, [to, setLocation]);
  return null;
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/login" component={Login} />
      <Route path="/forgot-password" component={ForgotPassword} />
      <Route path="/register" component={Register} />
      <Route path="/verify-otp" component={VerifyOtp} />

      <Route path="/first-deposit"><ProtectedRoute component={FirstDeposit} /></Route>
      <Route path="/welcome-back"><ProtectedRoute component={WelcomeBack} /></Route>
      <Route path="/dashboard"><ProtectedRoute component={Dashboard} /></Route>
      <Route path="/trade"><ProtectedRoute component={Trade} /></Route>
      <Route path="/markets"><ProtectedRoute component={Markets} /></Route>
      <Route path="/ai-signals"><ProtectedRoute component={AiSignals} /></Route>
      <Route path="/copy-ai"><ProtectedRoute component={CopyTrading} /></Route>
      <Route path="/ai-trading"><ProtectedRoute component={AutoTrading} /></Route>
      <Route path="/copy-trading"><LegacyRouteRedirect to="/copy-ai" /></Route>
      <Route path="/auto-trading"><LegacyRouteRedirect to="/ai-trading" /></Route>
      <Route path="/ea-terminal"><ProtectedRoute component={EATerminal} /></Route>
<Route path="/wallet">
  <ProtectedRoute component={Wallet} />
</Route>
      <Route path="/deposits"><ProtectedRoute component={Deposits} /></Route>
      <Route path="/withdraw"><ProtectedRoute component={Withdraw} /></Route>
      <Route path="/portfolio"><ProtectedRoute component={Portfolio} /></Route>
      <Route path="/admin"><ProtectedRoute component={Admin} /></Route>
      <Route path="/settings"><ProtectedRoute component={SettingsPage} /></Route>
      <Route path="/support"><ProtectedRoute component={Support} /></Route>
      <Route path="/about"><ProtectedRoute component={About} /></Route>

      <Route component={NotFound} />
    </Switch>
  );
}

export default function App() {
 useEffect(() => {
  const socket = getSocket();

  socket.on("notification", (data: any) => {
    toast({
      title: data.title,
      description: data.message,
    });
  });

  return () => {
    socket.off("notification");
  };
}, []); return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Router />
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}
