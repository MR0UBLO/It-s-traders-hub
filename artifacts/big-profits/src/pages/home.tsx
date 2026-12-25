import { Link } from "wouter";
import { motion, useInView } from "framer-motion";
import { useRef, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { useGetMarketPrices, getGetMarketPricesQueryKey } from "@workspace/api-client-react";
import {
  TrendingUp, BarChart2, Users, Shield, Zap, Globe,
  ChevronDown, Bot, ArrowRight, Star, ArrowUp, ArrowDown,
} from "lucide-react";

/* ---------- animated counter ---------- */
function Counter({ to, prefix = "", suffix = "" }: { to: number; prefix?: string; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (!inView) return;
    let start = 0;
    const step = to / 60;
    const id = setInterval(() => {
      start += step;
      if (start >= to) { setVal(to); clearInterval(id); }
      else setVal(Math.floor(start));
    }, 16);
    return () => clearInterval(id);
  }, [inView, to]);
  return <span ref={ref}>{prefix}{val.toLocaleString()}{suffix}</span>;
}

/* ---------- animated chart SVG ---------- */
function AnimatedChart({ color, delay = 0 }: { color: string; delay?: number }) {
  return (
    <motion.svg viewBox="0 0 200 60" className="w-full h-12 opacity-60" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 2, delay, ease: "easeOut" }}>
      <motion.path
        d="M0,50 L25,40 L50,45 L75,25 L100,30 L125,15 L150,20 L175,10 L200,5"
        fill="none" stroke={color} strokeWidth="2" strokeLinecap="round"
        initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
        transition={{ duration: 2.5, delay, ease: "easeOut" }}
      />
    </motion.svg>
  );
}

/* ---------- floating market card ---------- */
function MarketCard({ symbol, price, change, color, delay }: { symbol: string; price: string; change: string; color: string; positive: boolean; delay: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.6 }}
      className="glass-card rounded-2xl p-3 sm:p-4 min-w-0"
    >
      <div className="flex items-center gap-2 mb-2">
        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
        <span className="text-xs font-bold text-muted-foreground">{symbol}</span>
      </div>
      <p className="text-xl font-bold font-mono">{price}</p>
      <AnimatedChart color={color} delay={delay + 0.3} />
      <span className="text-xs font-semibold text-green-500">{change}</span>
    </motion.div>
  );
}

/* ---------- FAQ item ---------- */
function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-border last:border-0">
      <button onClick={() => setOpen(!open)} className="w-full flex items-center justify-between py-4 text-left gap-4 group">
        <span className="font-medium group-hover:text-primary transition-colors">{q}</span>
        <motion.div animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.2 }}>
          <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" />
        </motion.div>
      </button>
      <motion.div
        initial={false}
        animate={{ height: open ? "auto" : 0, opacity: open ? 1 : 0 }}
        transition={{ duration: 0.25 }}
        className="overflow-hidden"
      >
        <p className="text-muted-foreground text-sm pb-4 leading-relaxed">{a}</p>
      </motion.div>
    </div>
  );
}

const FAQS = [
  { q: "Is Tradollar free to use?", a: "Yes. Creating an account is completely free. You deposit real funds via M-PESA and start trading instantly." },
  { q: "How does profit and loss work?", a: "When you open a position, your entry price is locked in at the live market rate. P/L is calculated in real time as the market moves. When you close, the net result is applied to your balance." },
  { q: "How do I deposit funds?", a: "Go to the Deposit page, enter your M-PESA phone and amount. You'll receive an STK push on your phone. Funds credit instantly." },
  { q: "What is copy trading?", a: "Copy trading automatically mirrors the trades of top-ranked traders. Navigate to Copy Trading, find a trader, and click Follow." },
  { q: "Is my money safe?", a: "Your wallet balance is stored securely and only modified server-side. All accounts are OTP-verified. Withdrawals are processed within 24 hours." },
];

export default function Home() {
  const { isAuthenticated } = useAuth();
  const {
    data: marketPrices,
    isLoading: marketsLoading,
    error: marketError,
  } = useGetMarketPrices({
    query: {
      queryKey: getGetMarketPricesQueryKey(),
      refetchInterval: 3000,
    },
  });
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col overflow-x-hidden">
      {/* ── NAV ── */}
      <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-xl">
        <div className="container mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-white" />
            </div>
            <span className="text-lg font-bold tracking-tight">Tradollar</span>
          </div>
          <nav className="hidden md:flex items-center gap-6 text-sm text-muted-foreground">
            {["Features", "Markets", "AI Signals", "FAQ"].map((item) => (
              <a key={item} href={`#${item.toLowerCase().replace(" ", "-")}`} className="hover:text-foreground transition-colors">{item}</a>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <Link href="/login"><Button variant="ghost" size="sm" className="text-muted-foreground">Log In</Button></Link>
            <Link href="/register"><Button size="sm" className="bg-primary hover:bg-primary/90 text-white font-semibold px-5">Get Started</Button></Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* ── HERO ── */}
        <section className="relative min-h-[auto] lg:min-h-[90vh] flex items-center overflow-hidden">
          {/* Background glow */}
          <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-primary/5 rounded-full blur-[120px] pointer-events-none" />
          <div className="absolute top-1/3 left-1/4 w-[300px] h-[300px] bg-blue-500/5 rounded-full blur-[80px] pointer-events-none" />

          <div className="container mx-auto px-5 sm:px-6 py-14 sm:py-20 relative z-10">
            <div className="grid lg:grid-cols-2 gap-12 items-center">
              <div className="space-y-7">
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
                  <div className="inline-flex items-center gap-2 bg-primary/10 border border-primary/20 text-primary text-xs font-semibold px-3 py-1.5 rounded-full mb-6">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                    AI-Powered Trading Signals — Live Now
                  </div>
                  <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight leading-[1.1]">
                    Trade like a<br />
                    <span className="text-primary">professional.</span>
                  </h1>
                </motion.div>
                <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, duration: 0.5 }} className="text-lg text-muted-foreground leading-relaxed max-w-lg">
                  A complete fintech ecosystem built for modern traders, combining advanced AI trading tools, real-time market intelligence, automated trading solutions, professional charting, copy trading, and seamless M-PESA payments — all in one powerful platform.
                </motion.p>
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25, duration: 0.5 }} className="flex flex-wrap gap-3">
                  <Link href="/register">
                    <Button size="lg" className="bg-primary hover:bg-primary/90 text-white font-semibold px-8 h-12 gap-2">
                      Start Trading Free <ArrowRight className="w-4 h-4" />
                    </Button>
                  </Link>
                  <Link href="/login">
                    <Button size="lg" variant="outline" className="px-8 h-12 border-border hover:bg-accent">
                      View Dashboard
                    </Button>
                  </Link>
                </motion.div>
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} className="flex items-center gap-1 text-xs text-muted-foreground">
                  {[...Array(5)].map((_, i) => <Star key={i} className="w-3.5 h-3.5 fill-yellow-500 text-yellow-500" />)}
                  <span className="ml-1.5">Trusted by 50,000+ traders</span>
                </motion.div>
              </div>

              {/* Premium market preview — isolated to the homepage hero panel. */}
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.25 }}
                className="relative max-w-xl mx-auto lg:max-w-none w-full"
              >
                <div className="absolute -inset-3 rounded-[2rem] bg-gradient-to-br from-primary/20 via-blue-500/10 to-emerald-500/10 blur-2xl pointer-events-none" />
                <div className="relative overflow-hidden rounded-3xl border border-blue-500/40 bg-[#030817] text-white shadow-2xl shadow-blue-950/40">
                  <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(37,99,235,0.22),transparent_58%)] pointer-events-none" />
                  <div className="relative px-5 pt-5 pb-4 border-b border-blue-400/15">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.24em] text-sky-300 font-bold">Tradollar Terminal</p>
                        <h2 className="text-xl sm:text-2xl font-bold mt-2 tracking-tight">Market Intelligence</h2>
                        <p className="mt-1 text-xs sm:text-sm text-slate-400">Live market prices and market insights</p>
                      </div>
                      <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-[10px] sm:text-xs font-bold text-emerald-300 whitespace-nowrap">
                        <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                        {marketsLoading ? "CONNECTING" : marketError ? "FEED OFFLINE" : marketPrices?.length ? "MARKET LIVE" : "WAITING FOR FEED"}
                      </div>
                    </div>
                  </div>

                  <div className="relative flex items-center justify-between gap-2 px-3 sm:px-4 py-3 border-b border-blue-400/15 overflow-x-auto">
                    {["Forex", "Crypto", "Indices", "Commodities", "Stocks"].map((category, index) => (
                      <span
                        key={category}
                        className={`shrink-0 rounded-lg px-2.5 sm:px-3 py-2 text-[10px] sm:text-xs font-semibold whitespace-nowrap ${index === 0 ? "bg-blue-600/25 text-sky-300 ring-1 ring-blue-400/30" : "text-slate-400"}`}
                      >
                        {category}
                      </span>
                    ))}
                  </div>

                  <div className="relative grid grid-cols-2 gap-3 p-3 sm:p-4">
                    {[
                      { symbol: "XAUUSD", name: "Gold / US Dollar", color: "#F5B942", accent: "from-amber-500/15" },
                      { symbol: "BTCUSD", name: "Bitcoin / US Dollar", color: "#F7931A", accent: "from-orange-500/15" },
                      { symbol: "EURUSD", name: "Euro / US Dollar", color: "#818CF8", accent: "from-blue-500/15" },
                    ].map((market) => {
                      const live = marketPrices?.find((item) => item.symbol === market.symbol);
                      const positive = (live?.changePercent24h ?? 0) >= 0;
                      const decimals = market.symbol === "EURUSD" ? 5 : 2;
                      return (
                        <motion.div
                          key={market.symbol}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.45 }}
                          className={`min-w-0 overflow-hidden rounded-2xl border border-blue-300/15 bg-gradient-to-br ${market.accent} to-slate-950/90 p-3 sm:p-4 hover:border-blue-300/35 transition-colors`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: market.color }} />
                              <span className="text-xs sm:text-sm font-bold tracking-wide">{market.symbol}</span>
                            </div>
                            {live && (
                              <span className={`text-[9px] font-bold rounded-md px-1.5 py-1 ${positive ? "text-emerald-300 bg-emerald-400/10" : "text-red-300 bg-red-400/10"}`}>
                                {positive ? "UP" : "DOWN"}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-[10px] text-slate-400 truncate">{market.name}</p>
                          <p className="mt-3 text-base sm:text-xl font-bold font-mono tracking-tight tabular-nums">
                            {live
                              ? live.bid.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
                              : marketsLoading ? "Loading…" : "Unavailable"}
                          </p>
                          <div className="mt-1 flex items-center gap-1.5">
                            {live ? (
                              <>
                                {positive ? <ArrowUp className="h-3 w-3 text-emerald-400" /> : <ArrowDown className="h-3 w-3 text-red-400" />}
                                <span className={`text-[11px] font-bold tabular-nums ${positive ? "text-emerald-400" : "text-red-400"}`}>
                                  {Math.abs(live.changePercent24h).toFixed(2)}% <span className="font-medium text-slate-500">24h</span>
                                </span>
                              </>
                            ) : (
                              <span className="text-[10px] text-slate-500">{marketError ? "Price feed unavailable" : "Waiting for live feed"}</span>
                            )}
                          </div>
                          <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2 text-[9px] sm:text-[10px] text-slate-400">
                            <span>Bid {live ? live.bid.toFixed(decimals) : "—"}</span>
                            <span>Ask {live ? live.ask.toFixed(decimals) : "—"}</span>
                          </div>
                        </motion.div>
                      );
                    })}

                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.45, delay: 0.15 }}
                      className="relative overflow-hidden rounded-2xl border border-fuchsia-500/35 bg-gradient-to-br from-violet-900/50 via-slate-950 to-blue-950/70 p-3 sm:p-4 flex flex-col justify-between min-w-0"
                    >
                      <div className="absolute -right-10 -bottom-10 h-36 w-36 rounded-full bg-violet-600/15 blur-2xl pointer-events-none" />
                      <div className="relative">
                        <div className="flex items-center justify-between gap-2">
                          <div className="h-9 w-9 rounded-xl bg-violet-500/20 border border-violet-400/30 flex items-center justify-center">
                            <Bot className="h-5 w-5 text-violet-300" />
                          </div>
                          <span className="text-[9px] font-bold uppercase tracking-wider text-violet-200 border border-violet-400/30 bg-violet-500/10 rounded-full px-2 py-1">AI Insight</span>
                        </div>
                        <p className="mt-3 text-sm sm:text-base font-bold">Market analysis</p>
                        <p className="mt-2 text-[11px] sm:text-xs text-slate-300 leading-relaxed">Explore market setups, analysis and AI-powered signals in your trading workspace.</p>
                      </div>
                      <div className="relative mt-4 rounded-xl border border-violet-400/20 bg-violet-500/10 px-3 py-2.5">
                        <p className="text-[9px] uppercase tracking-wider text-violet-200/80">Tradollar AI</p>
                        <p className="mt-1 text-xs font-bold text-white">Insights in your workspace</p>
                      </div>
                    </motion.div>
                  </div>

                  <div className="relative flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 border-t border-blue-400/15 bg-black/30">
                    <div className="flex items-center gap-2 text-[10px] sm:text-xs text-slate-400">
                      <Shield className="h-4 w-4 text-emerald-400" />
                      <span>Built for focused trading</span>
                    </div>
                    <Link href="/login" className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-white hover:text-sky-300 transition-colors">
                      Open dashboard <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </section>

        {/* ── STATS ── */}
        <section className="relative isolate overflow-hidden border-y border-white/[0.06] bg-[#080d18] py-10 sm:py-14">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_15%_50%,rgba(16,185,129,0.09),transparent_38%),radial-gradient(ellipse_at_85%_45%,rgba(59,130,246,0.09),transparent_40%)]" />
          <div className="container relative mx-auto max-w-6xl px-5 sm:px-6">
            <div className="mb-6 flex items-center justify-center gap-2">
              <span className="h-px w-7 bg-emerald-400/50" />
              <span className="text-[10px] font-bold uppercase tracking-[0.24em] text-slate-400">Tradollar at a glance</span>
              <span className="h-px w-7 bg-emerald-400/50" />
            </div>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {[
                { to: 50000, suffix: "+", label: "Active Traders", Icon: Users, tone: "text-emerald-300", glow: "from-emerald-400/15" },
                { to: 25000000, prefix: "$", suffix: "+", label: "Volume Traded", Icon: TrendingUp, tone: "text-sky-300", glow: "from-sky-400/15" },
                { to: 99, suffix: ".9%", label: "Uptime", Icon: Shield, tone: "text-violet-300", glow: "from-violet-400/15" },
                { to: 100, suffix: "+", label: "Supported Markets", Icon: Globe, tone: "text-amber-300", glow: "from-amber-400/15" },
              ].map(({ to, prefix, suffix, label, Icon, tone, glow }, index) => (
                <motion.div
                  key={label}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.35 }}
                  transition={{ duration: 0.45, delay: index * 0.07 }}
                  className={`group relative min-w-0 overflow-hidden rounded-2xl border border-white/[0.09] bg-gradient-to-br ${glow} via-white/[0.035] to-[#0b1220] p-4 shadow-[0_12px_36px_rgba(0,0,0,0.22)] transition-all duration-300 hover:-translate-y-1 hover:border-white/[0.18] hover:shadow-[0_18px_42px_rgba(0,0,0,0.32)] sm:rounded-3xl sm:p-5`}
                >
                  <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-white/[0.035] blur-2xl transition-opacity group-hover:opacity-100" />
                  <div className="relative flex items-center justify-between gap-2">
                    <div className={`flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-black/20 ${tone}`}>
                      <Icon className="h-4 w-4" strokeWidth={1.8} />
                    </div>
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400/80 shadow-[0_0_10px_rgba(52,211,153,0.7)]" />
                  </div>
                  <p className="relative mt-5 whitespace-nowrap text-[clamp(1.35rem,5vw,2.15rem)] font-bold leading-none tracking-[-0.045em] text-white tabular-nums">
                    <Counter to={to} prefix={prefix} suffix={suffix} />
                  </p>
                  <p className="relative mt-2 text-[11px] font-medium tracking-wide text-slate-400 sm:text-xs">{label}</p>
                  <div className={`pointer-events-none absolute bottom-0 left-4 right-4 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent opacity-50`} />
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* ── FEATURES ── */}
        <section id="features" className="py-24 px-6">
          <div className="container mx-auto max-w-6xl">
            <div className="text-center mb-14">
              <h2 className="text-3xl font-bold tracking-tight">Everything you need to trade</h2>
              <p className="text-muted-foreground mt-4 max-w-2xl mx-auto text-base sm:text-lg leading-relaxed">A complete fintech ecosystem built for modern traders, combining advanced AI trading tools, real-time market intelligence, automated trading solutions, professional charting, copy trading, and seamless M-PESA payments — all in one powerful platform.</p>
            </div>
            <div className="grid md:grid-cols-3 gap-5">
              {[
                { icon: BarChart2, title: "Real-time Charts", desc: "TradingView-powered charts with XAUUSD, EURUSD & BTCUSD live prices refreshing every 3 seconds.", color: "text-blue-400" },
                { icon: Bot, title: "AI Trading Signals", desc: "Machine-learning signals with confidence scores, entry, target and stop-loss levels.", color: "text-primary" },
                { icon: Users, title: "Copy Trading", desc: "Explore trader profiles and choose traders to copy.", color: "text-purple-400" },
                { icon: Globe, title: "M-PESA Deposits", desc: "Fund your account instantly via Safaricom M-PESA STK Push — no bank account needed.", color: "text-green-500" },
                { icon: Shield, title: "OTP Verified Accounts", desc: "Every account is email-verified with a 6-digit OTP. Your funds are always protected.", color: "text-yellow-500" },
                { icon: Zap, title: "Instant Execution", desc: "Zero-latency execution. Open and close positions in milliseconds.", color: "text-orange-400" },
              ].map(({ icon: Icon, title, desc, color }, i) => (
                <motion.div
                  key={title}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.07 }}
                  className="glass-card p-6 rounded-2xl group hover:border-primary/20 transition-all duration-300"
                >
                  <div className={`w-10 h-10 rounded-xl bg-current/10 flex items-center justify-center mb-4 ${color}`} style={{ backgroundColor: "rgba(255,255,255,0.04)" }}>
                    <Icon className={`w-5 h-5 ${color}`} />
                  </div>
                  <h3 className="font-semibold mb-2">{title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{desc}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* ── AI SECTION ── */}
        <section id="ai-signals" className="py-20 px-6 border-y border-border bg-card/20">
          <div className="container mx-auto max-w-5xl">
            <div className="grid md:grid-cols-2 gap-12 items-center">
              <div className="space-y-5">
                <div className="inline-flex items-center gap-2 bg-primary/10 border border-primary/20 text-primary text-xs font-semibold px-3 py-1.5 rounded-full">
                  <Bot className="w-3.5 h-3.5" /> Powered by Machine Learning
                </div>
                <h2 className="text-3xl font-bold tracking-tight">AI signals that give you the edge</h2>
                <p className="text-muted-foreground leading-relaxed">Our AI analyses price patterns, volume, and momentum across all markets to generate high-confidence buy/sell signals — updated in real time.</p>
                <ul className="space-y-3 text-sm">
                  {["Confidence score (0–100%) for each signal", "Entry, target & stop-loss levels included", "1H, 4H and 1D timeframe signals", "63% historical win rate over 30 days"].map((item) => (
                    <li key={item} className="flex items-center gap-2 text-muted-foreground">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                      {item}
                    </li>
                  ))}
                </ul>
                <Link href="/register">
                  <Button className="bg-primary hover:bg-primary/90 text-white gap-2">
                    Try AI Signals <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
              </div>
              <div className="glass-card rounded-2xl p-6 space-y-4">
                {[
                  { symbol: "XAUUSD", dir: "BUY", conf: 87, color: "text-green-500" },
                  { symbol: "BTCUSD", dir: "BUY", conf: 74, color: "text-green-500" },
                  { symbol: "EURUSD", dir: "SELL", conf: 68, color: "text-red-500" },
                ].map(({ symbol, dir, conf, color }) => (
                  <div key={symbol} className="flex items-center justify-between bg-background/40 rounded-xl p-4">
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-lg ${dir === "BUY" ? "bg-green-500/10" : "bg-red-500/10"} flex items-center justify-center`}>
                        <TrendingUp className={`w-4 h-4 ${color}`} />
                      </div>
                      <div>
                        <p className="font-bold text-sm">{symbol}</p>
                        <p className={`text-xs font-semibold ${color}`}>{dir}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-muted-foreground mb-1">Confidence</p>
                      <div className="flex items-center gap-2">
                        <div className="w-20 h-1.5 bg-muted rounded-full overflow-hidden">
                          <div className="h-full bg-primary rounded-full" style={{ width: `${conf}%` }} />
                        </div>
                        <span className="text-xs font-bold">{conf}%</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ── FAQ ── */}
        <section id="faq" className="py-24 px-6">
          <div className="container mx-auto max-w-2xl">
            <div className="text-center mb-12">
              <h2 className="text-3xl font-bold tracking-tight">Frequently Asked Questions</h2>
            </div>
            <div className="glass-card rounded-2xl p-6">
              {FAQS.map((faq) => <FaqItem key={faq.q} {...faq} />)}
            </div>
          </div>
        </section>

        {/* ── CTA ── */}
        <section className="py-20 px-6 border-t border-border relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-b from-primary/5 to-transparent pointer-events-none" />
          <div className="container mx-auto max-w-2xl text-center space-y-6 relative z-10">
            <h2 className="text-4xl font-bold tracking-tight">Ready to start trading?</h2>
            <p className="text-muted-foreground text-lg">Create your verified account in 60 seconds.</p>
            <Link href="/register">
              <Button size="lg" className="bg-primary hover:bg-primary/90 text-white font-semibold px-12 h-13 gap-2 text-base">
                Create Free Account <ArrowRight className="w-5 h-5" />
              </Button>
            </Link>
          </div>
        </section>
      </main>

      {/* ── FOOTER ── */}
      <footer className="border-t border-border bg-card/30 py-10 px-6">
        <div className="container mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-8">
            <div>
              <div className="flex items-center gap-2 mb-3">
                <div className="w-6 h-6 rounded bg-primary flex items-center justify-center">
                  <TrendingUp className="w-3 h-3 text-white" />
                </div>
                <span className="font-bold">Tradollar</span>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">Professional trading platform for serious traders.</p>
            </div>
            {[
              { title: "Platform", links: [
                  { label: "Dashboard", href: isAuthenticated ? "/dashboard" : "/login" },
                  { label: "Trade", href: isAuthenticated ? "/trade" : "/login" },
                  { label: "Markets", href: isAuthenticated ? "/markets" : "/login" },
                  { label: "AI Signals", href: isAuthenticated ? "/ai-signals" : "/login" },
                ] },
              { title: "Account", links: [
                  { label: "Register", href: "/register" },
                  { label: "Log In", href: "/login" },
                  { label: "Deposits", href: isAuthenticated ? "/deposits" : "/login" },
                  { label: "Withdraw", href: isAuthenticated ? "/withdraw" : "/login" },
                ] },
              { title: "Company", links: [
                  { label: "Support", href: isAuthenticated ? "/support" : "/login" },
                  { label: "Copy AI", href: isAuthenticated ? "/copy-ai" : "/login" },
                  { label: "Settings", href: isAuthenticated ? "/settings" : "/login" },
                ] },
            ].map(({ title, links }) => (
              <div key={title}>
                <p className="text-xs font-semibold uppercase tracking-widest mb-3 text-muted-foreground">{title}</p>
                <ul className="space-y-2">
                  {links.map(({ label, href }) => (
                    <li key={label}>
                      <Link href={href}>
                        <span className="text-sm text-muted-foreground hover:text-foreground transition-colors cursor-pointer">{label}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="border-t border-border pt-6 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
            <p>© 2026 Tradollar. All rights reserved.</p>
            <p>Trading involves substantial risk of loss. Not financial advice.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
