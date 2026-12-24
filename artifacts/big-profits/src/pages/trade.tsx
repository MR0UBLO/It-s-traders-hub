import { useState, useMemo, useRef, useEffect, useCallback } from "react";
import {
  useGetMarketPrices,
  useGetOpenTrades,
  useCreateTrade,
  useCloseTrade,
  useGetTrades,
  getGetOpenTradesQueryKey,
  getGetDashboardSummaryQueryKey,
  getGetTradesQueryKey,
  getGetMarketPricesQueryKey,
  useGetWallet,
  getGetWalletQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowUp, ArrowDown, X, History, Layers, TrendingUp, TrendingDown,
  Maximize2, ChevronDown, BarChart3, Trophy, AlertTriangle, Clock,
  MousePointer2, Pencil, Minus, Square, Trash2, Search,
} from "lucide-react";
import {
  createChart, IChartApi, ISeriesApi, ColorType,
  CandlestickSeries, HistogramSeries, LineSeries, AreaSeries, Time,
} from "lightweight-charts";
import { format } from "date-fns";
import { useAccountStore } from "@/store/account-store";

/* ─── Symbol config ──────────────────────────────────────────────────── */
const SYMBOL_COLORS: Record<string, string> = {
  BTCUSD: "#F97316", XAUUSD: "#F59E0B", EURUSD: "#6366F1",
  GBPUSD: "#10B981", USDJPY: "#3B82F6", ETHUSD: "#8B5CF6",
};

const FOREX_SYMBOLS = [
  "USDCHF",
  "AUDUSD",
  "USDCAD",
  "NZDUSD",
  "EURGBP",
  "EURJPY",
  "EURCHF",
  "EURCAD",
  "EURNZD",
  "EURAUD",
  "GBPJPY",
  "GBPCHF",
  "GBPCAD",
  "GBPAUD",
  "GBPNZD",
  "AUDJPY",
  "AUDCAD",
  "AUDCHF",
  "AUDNZD",
  "CADJPY",
  "CADCHF",
  "CHFJPY",
  "NZDJPY",
  "NZDCAD",
  "NZDCHF",
  "USDSGD",
  "USDHKD",
  "USDZAR",
  "USDMXN",
  "USDTRY",
  "USDSEK",
  "USDNOK",
  "USDDKK",
  "USDPLN",
  "USDHUF",
  "USDCZK",
  "USDILS",
  "USDTHB",
  "USDCNH",
  "USDINR",
  "USDKRW",
  "EURSEK",
  "EURNOK",
  "EURDKK",
  "EURPLN",
  "EURHUF",
  "EURCZK",
  "GBPSEK",
  "GBPNOK",
  "AUDSGD",
];

const SYMBOL_GROUPS: Record<string, string[]> = {
  Crypto: ["BTCUSD", "ETHUSD"],
  Commodities: ["XAUUSD"],
  Forex: ["EURUSD", "GBPUSD", "USDJPY", ...FOREX_SYMBOLS],
};

const ALL_SYMBOLS = ["BTCUSD", "XAUUSD", "EURUSD", "GBPUSD", "USDJPY", "ETHUSD", ...FOREX_SYMBOLS];

const TIMEFRAMES = [
  { label: "5s",  value: "S5"  },
  { label: "15s", value: "S15" },
  { label: "30s", value: "S30" },
  { label: "1m",  value: "M1"  },
  { label: "3m",  value: "M3"  },
  { label: "5m",  value: "M5"  },
  { label: "15m", value: "M15" },
  { label: "30m", value: "M30" },
  { label: "45m", value: "M45" },
  { label: "1H",  value: "H1"  },
  { label: "2H",  value: "H2"  },
  { label: "4H",  value: "H4"  },
  { label: "D",   value: "D1"  },
  { label: "W",   value: "W1"  },
  { label: "M",   value: "MN"  },
];

/* ─── Helpers ────────────────────────────────────────────────────────── */
const isForexSymbol = (s: string) =>
  s.length === 6 && /^[A-Z]{6}$/.test(s) && !["BTCUSD", "ETHUSD", "XAUUSD"].includes(s);

const dp = (s: string) => {
  if (isForexSymbol(s)) return s.endsWith("JPY") ? 3 : 5;
  return 2;
};

// Instrument-specific quote precision and minimum chart movement.
// The chart uses the same precision as the Markets page so its price scale,
// OHLC values, and live price marker cannot display a different pip/point size.
const priceMinMove = (s: string) => {
  if (isForexSymbol(s)) return s.endsWith("JPY") ? 0.001 : 0.00001;
  return 0.01;
};


const n = (v: unknown): number => { const x = Number(v); return isNaN(x) ? 0 : x; };
const fmt = (v: unknown, d: number) => n(v).toFixed(d);
const formatChartTime = (time: Time) => {
  const timestamp =
    typeof time === "number"
      ? time
      : typeof time === "string"
        ? Math.floor(new Date(`${time}T00:00:00Z`).getTime() / 1000)
        : Math.floor(Date.UTC(time.year, time.month - 1, time.day) / 1000);

  return new Intl.DateTimeFormat("en-KE", {
    timeZone: "Africa/Nairobi",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(new Date(timestamp * 1000));
};

const fmtKes = (v: unknown) =>
  "$" + n(v).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

/* ─── Indicator calculations ─────────────────────────────────────────── */
function calcEMA(data: number[], period: number): (number | null)[] {
  const k = 2 / (period + 1);
  const out: (number | null)[] = Array(data.length).fill(null);
  let ema: number | null = null;
  for (let i = 0; i < data.length; i++) {
    if (ema === null) {
      if (i >= period - 1) {
        ema = data.slice(0, period).reduce((a, b) => a + b, 0) / period;
        out[i] = ema;
      }
    } else {
      ema = data[i] * k + ema * (1 - k);
      out[i] = ema;
    }
  }
  return out;
}

function calcSMA(data: number[], period: number): (number | null)[] {
  return data.map((_, i) =>
    i >= period - 1
      ? data.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0) / period
      : null,
  );
}

/* ─── Types ──────────────────────────────────────────────────────────── */
interface RawCandle { time: number; open: number; high: number; low: number; close: number; volume: number; }
type IndicatorKey = "ema9" | "ema21" | "sma50" | "sma200" | "volume";

/* ─── Candlestick Chart Component ────────────────────────────────────── */
interface TvChartProps {
  symbol: string;
  timeframe: string;
  indicators: Record<IndicatorKey, boolean>;
  isFullscreen: boolean;
  activeTrades: any[];
}

function TvChart({ symbol, timeframe, indicators, isFullscreen, activeTrades }: TvChartProps) {
  const containerRef    = useRef<HTMLDivElement>(null);
  const volContainerRef = useRef<HTMLDivElement>(null);

  const chartRef         = useRef<IChartApi | null>(null);
  const volChartRef      = useRef<IChartApi | null>(null);
  const candleSeriesRef  = useRef<ISeriesApi<"Candlestick", Time> | null>(null);
  const volSeriesRef     = useRef<ISeriesApi<"Histogram",   Time> | null>(null);
  const ema9Ref          = useRef<ISeriesApi<"Line",        Time> | null>(null);
  const ema21Ref         = useRef<ISeriesApi<"Line",        Time> | null>(null);
  const sma50Ref         = useRef<ISeriesApi<"Line",        Time> | null>(null);
  const sma200Ref        = useRef<ISeriesApi<"Line",        Time> | null>(null);
  const tradeEntryLinesRef = useRef<Array<{ series: ISeriesApi<"Candlestick", Time>; line: any }>>([]);

  const lastCandlesRef   = useRef<RawCandle[]>([]);
  const seededRef        = useRef(false);
  const pollingRef       = useRef<ReturnType<typeof setInterval> | null>(null);
  // Keep late responses from a previous pair/timeframe out of the new chart.
  const activeChartKeyRef = useRef("");
  const activeRequestRef = useRef<AbortController | null>(null);

  const [ohlc, setOhlc]         = useState<{ o: number; h: number; l: number; c: number } | null>(null);
  const [, setDrawingRenderTick] = useState(0);
  const [livePrice, setLivePrice] = useState<{ bid: number; ask: number } | null>(null);
  type DrawingTool = "select" | "trendline" | "horizontal" | "vertical" | "rectangle" | "fibonacci";
  type ChartDrawing = { id: number; type: Exclude<DrawingTool, "select">; time1: Time; price1: number; time2: Time; price2: number };
  const [drawingTool, setDrawingTool] = useState<DrawingTool>("select");
  const [drawingMenuOpen, setDrawingMenuOpen] = useState(false);
  const [drawings, setDrawings] = useState<ChartDrawing[]>([]);
  const [drawingStart, setDrawingStart] = useState<{ time: Time; price: number } | null>(null);
  const [selectedDrawing, setSelectedDrawing] = useState<number | null>(null);
  const dragEndpointRef = useRef<{ id: number; endpoint: "start" | "end" } | null>(null);
  const chartPanRef = useRef<{ pointerId: number; startX: number; startScroll: number; moved: boolean } | null>(null);
  const suppressDrawingClickRef = useRef(false);
  const decimals = dp(symbol);

  /* Build the main chart once per symbol */
  useEffect(() => {
    if (!containerRef.current) return;

    const chart = createChart(containerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: "#9ca3af", fontSize: 11,
      },
      grid: {
        vertLines: { color: "rgba(255,255,255,0.04)" },
        horzLines: { color: "rgba(255,255,255,0.04)" },
      },
      rightPriceScale: {
        borderColor: "#000000",
        scaleMargins: { top: 0.08, bottom: 0.08 },
      },
      timeScale: {
        borderColor: "#000000",
        timeVisible: true, secondsVisible: true,
        tickMarkFormatter: (time) => formatChartTime(time),
      },
      crosshair: { mode: 1 },
      handleScroll: true, handleScale: true,
    });

    const cs = chart.addSeries(CandlestickSeries, {
      upColor:        "#22c55e", downColor:        "#ef4444",
      borderUpColor:  "#22c55e", borderDownColor:  "#ef4444",
      wickUpColor:    "#22c55e", wickDownColor:    "#ef4444",
      priceFormat: { type: "price", precision: dp(symbol), minMove: priceMinMove(symbol) },
      priceLineVisible: true,
      lastValueVisible: true,
    });
    const e9  = chart.addSeries(LineSeries, { color: "#f59e0b", lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
    const e21 = chart.addSeries(LineSeries, { color: "#60a5fa", lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
    const s50 = chart.addSeries(LineSeries, { color: "#a78bfa", lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
    const s200= chart.addSeries(LineSeries, { color: "#f87171", lineWidth: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });

    chartRef.current        = chart;
    candleSeriesRef.current = cs;
    ema9Ref.current         = e9;
    ema21Ref.current        = e21;
    sma50Ref.current        = s50;
    sma200Ref.current       = s200;
    seededRef.current       = false;
    lastCandlesRef.current  = [];

    // Redraw SVG drawings whenever the visible chart range changes (zoom/scroll).
    chart.timeScale().subscribeVisibleLogicalRangeChange(() => setDrawingRenderTick((tick) => tick + 1));

    chart.subscribeCrosshairMove((param) => {
      if (candleSeriesRef.current && param.seriesData) {
        const bar = param.seriesData.get(candleSeriesRef.current) as any;
        if (bar) setOhlc({ o: bar.open, h: bar.high, l: bar.low, c: bar.close });
      }
    });

    const ro = new ResizeObserver(() => {
      if (containerRef.current)
        chart.applyOptions({ width: containerRef.current.clientWidth, height: containerRef.current.clientHeight });
    });
    ro.observe(containerRef.current);
    return () => { ro.disconnect(); chart.remove(); seededRef.current = false; };
  }, [symbol]);

  /* Volume sub-chart */
  useEffect(() => {
    if (!volContainerRef.current) return;
    if (!indicators.volume) {
      if (volChartRef.current) { volChartRef.current.remove(); volChartRef.current = null; volSeriesRef.current = null; }
      return;
    }
    const vc = createChart(volContainerRef.current, {
      layout: { background: { type: ColorType.Solid, color: "transparent" }, textColor: "#9ca3af", fontSize: 10 },
      grid: { vertLines: { color: "rgba(255,255,255,0.03)" }, horzLines: { color: "rgba(255,255,255,0.03)" } },
      rightPriceScale: { borderColor: "#000000", scaleMargins: { top: 0.1, bottom: 0 } },
      timeScale: {
        borderColor: "#000000",
        timeVisible: true,
        secondsVisible: true,
        tickMarkFormatter: (time) => formatChartTime(time),
      },
      crosshair: { mode: 1 }, handleScroll: true, handleScale: false,
    });
    const vs = vc.addSeries(HistogramSeries, { color: "#3b82f680", priceFormat: { type: "volume" } });
    // If Volume is enabled after the main chart has loaded, populate its full
    // candle history immediately instead of showing only future live bars.
    if (lastCandlesRef.current.length) {
      vs.setData(lastCandlesRef.current.map((c) => ({
        time: Math.floor(c.time / 1000) as Time,
        value: c.volume,
        color: c.close >= c.open ? "#22c55e40" : "#ef444440",
      })));
    }
    volChartRef.current = vc; volSeriesRef.current = vs;
    const ro = new ResizeObserver(() => {
      if (volContainerRef.current) vc.applyOptions({ width: volContainerRef.current.clientWidth, height: volContainerRef.current.clientHeight });
    });
    ro.observe(volContainerRef.current);
    return () => { ro.disconnect(); vc.remove(); volChartRef.current = null; volSeriesRef.current = null; };
  }, [indicators.volume]);

  /* Apply indicator overlays */
  const applyIndicators = useCallback((candles: RawCandle[]) => {
    if (!candles.length) return;
    const closes = candles.map((c) => c.close);

    const applyLine = (ref: React.MutableRefObject<ISeriesApi<"Line", Time> | null>, vals: (number | null)[], visible: boolean) => {
      if (!ref.current) return;
      const data = candles
        .map((c, i) => ({ time: Math.floor(c.time / 1000) as Time, value: vals[i] }))
        .filter((d) => d.value !== null) as { time: Time; value: number }[];
      ref.current.setData(data);
      ref.current.applyOptions({ visible });
    };
    applyLine(ema9Ref,  calcEMA(closes, 9),   indicators.ema9);
    applyLine(ema21Ref, calcEMA(closes, 21),  indicators.ema21);
    applyLine(sma50Ref, calcSMA(closes, 50),  indicators.sma50);
    applyLine(sma200Ref,calcSMA(closes, 200), indicators.sma200);
  }, [indicators]);

  /* Fetch candles and live price, update chart incrementally */
  const fetchAndUpdate = useCallback(async () => {
    const requestKey = symbol + ":" + timeframe;
    if (activeChartKeyRef.current !== requestKey || activeRequestRef.current) return;

    const controller = new AbortController();
    activeRequestRef.current = controller;

    try {
      const [candleRes, priceRes] = await Promise.all([
        fetch(import.meta.env.VITE_API_URL + "/market/candles/" + symbol + "/" + timeframe + "?limit=200", { signal: controller.signal, cache: "no-store" }),
        fetch(import.meta.env.VITE_API_URL + "/market/prices", { signal: controller.signal, cache: "no-store" }),
      ]);

      if (controller.signal.aborted || activeChartKeyRef.current !== requestKey || !candleSeriesRef.current || !candleRes.ok || !priceRes.ok) return;

      const [rawCandles, prices]: [RawCandle[], { symbol: string; bid: number; ask: number }[]] = await Promise.all([candleRes.json(), priceRes.json()]);
      if (controller.signal.aborted || activeChartKeyRef.current !== requestKey) return;

      const candles = rawCandles.filter((c) =>
        Number.isFinite(c.time) &&
        Number.isFinite(c.open) && c.open > 0 &&
        Number.isFinite(c.high) && c.high > 0 &&
        Number.isFinite(c.low) && c.low > 0 &&
        Number.isFinite(c.close) && c.close > 0 &&
        Number.isFinite(c.volume) &&
        c.high >= Math.max(c.open, c.close) &&
        c.low <= Math.min(c.open, c.close)
      );

      const p = prices.find((d) => d.symbol === symbol && Number.isFinite(d.bid) && d.bid > 0);
      if (p) {
        setLivePrice({ bid: p.bid, ask: p.ask });
      }

      if (!candles.length || !candleSeriesRef.current) return;

      // Deduplicate + sort by time
      const seen = new Set<number>();
      const deduped = candles
        .sort((a, b) => a.time - b.time)
        .filter((c) => { if (seen.has(c.time)) return false; seen.add(c.time); return true; });

      let last = deduped[deduped.length - 1];

      // Align the full historical series to the live quote. Checking only the
      // last candle can miss stale/outlier history when its close was already
      // overwritten by a live quote; use the median historical close instead.
      if (p && last && p.bid > 0) {
        const validCloses = deduped
          .map((c) => c.close)
          .filter((value) => Number.isFinite(value) && value > 0)
          .sort((a, b) => a - b);
        const medianClose = validCloses.length
          ? validCloses[Math.floor(validCloses.length / 2)]
          : last.close;

        if (medianClose > 0) {
          const scaleDifference = Math.abs(medianClose - p.bid) / p.bid;
          if (scaleDifference > 0.08) {
            const scaleFactor = p.bid / medianClose;
            for (let i = 0; i < deduped.length; i++) {
              const candle = deduped[i];
              deduped[i] = {
                ...candle,
                open: candle.open * scaleFactor,
                high: candle.high * scaleFactor,
                low: candle.low * scaleFactor,
                close: candle.close * scaleFactor,
              };
            }
            last = deduped[deduped.length - 1];
          }
        }

        last = {
          ...last,
          close: p.bid,
          high: Math.max(last.high, p.bid),
          low: Math.min(last.low, p.bid),
        };
        deduped[deduped.length - 1] = last;
      }

      setOhlc({ o: last.open, h: last.high, l: last.low, c: last.close });

      if (!seededRef.current) {
        // First load — setData for everything
        const lwData = deduped.map((c) => ({
          time:  Math.floor(c.time / 1000) as Time,
          open:  c.open, high: c.high, low: c.low, close: c.close,
        }));
        candleSeriesRef.current.setData(lwData);
        candleSeriesRef.current.priceScale().applyOptions({ autoScale: true });
        chartRef.current?.priceScale("right").applyOptions({ autoScale: true, mode: 0, scaleMargins: { top: 0.08, bottom: 0.08 } });
        // Use a close-up default view for every newly loaded market/timeframe.
        // All historical candles remain loaded; users can still pinch/scroll to zoom.
        const initialVisibleBars = 24;
        const visibleTo = lwData.length + 1.5;
        const visibleFrom = Math.max(0, lwData.length - initialVisibleBars);
        chartRef.current?.timeScale().setVisibleLogicalRange({
          from: visibleFrom,
          to: visibleTo,
        });

        if (volSeriesRef.current) {
          volSeriesRef.current.setData(
            deduped.map((c) => ({
              time:  Math.floor(c.time / 1000) as Time,
              value: c.volume,
              color: c.close >= c.open ? "#22c55e40" : "#ef444440",
            })),
          );
        }

        applyIndicators(deduped);
        seededRef.current = true;
        lastCandlesRef.current = deduped;
        return;
      }

      const prev = lastCandlesRef.current;

      // Update only the last bar (or add a new one) — smooth live movement
      const prevLast = prev[prev.length - 1];
      if (prevLast) {
        const lwBar = {
          time:  Math.floor(last.time  / 1000) as Time,
          open:  last.open, high: last.high, low: last.low, close: last.close,
        };
        candleSeriesRef.current.update(lwBar);

        if (volSeriesRef.current) {
          volSeriesRef.current.update({
            time:  Math.floor(last.time / 1000) as Time,
            value: last.volume,
            color: last.close >= last.open ? "#22c55e40" : "#ef444440",
          });
        }
      }

      // Re-seed indicators every 30 updates for accuracy but don't block the live update
      const prevLen = prev.length;
      if (Math.abs(deduped.length - prevLen) >= 1 || (deduped.length > 0 && deduped.length % 30 === 0)) {
        applyIndicators(deduped);
      }

      lastCandlesRef.current = deduped;
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        // Ignore transient request failures; the next polling cycle retries.
      }
    } finally {
      if (activeRequestRef.current === controller) activeRequestRef.current = null;
    }
  }, [symbol, timeframe, applyIndicators]);

  /* Reset chart atomically when symbol or timeframe changes */
  useEffect(() => {
    activeChartKeyRef.current = symbol + ":" + timeframe;
    activeRequestRef.current?.abort();
    activeRequestRef.current = null;

    seededRef.current = false;
    lastCandlesRef.current = [];
    setOhlc(null);
    setLivePrice(null);

    candleSeriesRef.current?.setData([]);
    ema9Ref.current?.setData([]);
    ema21Ref.current?.setData([]);
    sma50Ref.current?.setData([]);
    sma200Ref.current?.setData([]);
    volSeriesRef.current?.setData([]);
    chartRef.current?.priceScale("right").applyOptions({ autoScale: true, mode: 0 });
  }, [symbol, timeframe]);

  // Keep the chart's final candle and its right-edge price marker tied to the
  // same latest simulated bid used by the market header and order ticket.
  useEffect(() => {
    if (!livePrice || !candleSeriesRef.current || !lastCandlesRef.current.length) return;
    const candles = lastCandlesRef.current;
    const index = candles.length - 1;
    const current = candles[index];
    if (!current || livePrice.bid <= 0) return;

    const synced = {
      ...current,
      close: livePrice.bid,
      high: Math.max(current.high, livePrice.bid),
      low: Math.min(current.low, livePrice.bid),
    };
    candles[index] = synced;

    candleSeriesRef.current.update({
      time: Math.floor(synced.time / 1000) as Time,
      open: synced.open,
      high: synced.high,
      low: synced.low,
      close: synced.close,
    });
    setOhlc({ o: synced.open, h: synced.high, l: synced.low, c: synced.close });
  }, [livePrice]);

  // Draw one persistent horizontal entry marker for every open trade on this
  // instrument. Markers are removed as soon as the open-position query no
  // longer contains that trade, and recreated for the newly selected symbol.
  useEffect(() => {
    tradeEntryLinesRef.current.forEach(({ series, line }) => {
      try { series.removePriceLine(line); } catch { /* chart may be rebuilding */ }
    });
    tradeEntryLinesRef.current = [];

    const series = candleSeriesRef.current;
    if (!series) return;

    (activeTrades ?? []).forEach((trade: any) => {
      if (trade.symbol !== symbol) return;
      const entry = n(trade.entryPrice);
      if (!Number.isFinite(entry) || entry <= 0) return;
      const isBuy = trade.direction === "buy";
      const line = series.createPriceLine({
        price: entry,
        color: isBuy ? "#10b981" : "#f43f5e",
        lineWidth: 2,
        lineStyle: 2,
        axisLabelVisible: true,
        title: isBuy ? "BUY ENTRY" : "SELL ENTRY",
      });
      tradeEntryLinesRef.current.push({ series, line });
    });

    return () => {
      tradeEntryLinesRef.current.forEach(({ series: owner, line }) => {
        try { owner.removePriceLine(line); } catch { /* chart may be rebuilding */ }
      });
      tradeEntryLinesRef.current = [];
    };
  }, [activeTrades, symbol]);

  /* Polling loop */
  useEffect(() => {
    fetchAndUpdate();
    if (pollingRef.current) clearInterval(pollingRef.current);
    pollingRef.current = setInterval(fetchAndUpdate, 1000);
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
      activeRequestRef.current?.abort();
      activeRequestRef.current = null;
    };
  }, [fetchAndUpdate]);

  /* Indicator visibility toggle (no full re-seed needed) */
  useEffect(() => {
    if (ema9Ref.current)  ema9Ref.current.applyOptions({ visible: indicators.ema9 });
    if (ema21Ref.current) ema21Ref.current.applyOptions({ visible: indicators.ema21 });
    if (sma50Ref.current) sma50Ref.current.applyOptions({ visible: indicators.sma50 });
    if (sma200Ref.current) sma200Ref.current.applyOptions({ visible: indicators.sma200 });
  }, [indicators.ema9, indicators.ema21, indicators.sma50, indicators.sma200]);

  // Store drawings in real chart time/price coordinates so they follow zoom and scroll.
  const pointFromEvent = (event: React.MouseEvent<SVGSVGElement> | React.PointerEvent<SVGSVGElement>) => {
    const chart = chartRef.current;
    const series = candleSeriesRef.current;
    if (!chart || !series) return null;
    const bounds = event.currentTarget.getBoundingClientRect();
    const plotLeft = Math.max(0, bounds.width - chart.timeScale().width());
    const x = event.clientX - bounds.left - plotLeft;
    const y = event.clientY - bounds.top;
    const time = chart.timeScale().coordinateToTime(x);
    const price = series.coordinateToPrice(y);
    if (time == null || price == null || !Number.isFinite(price)) return null;
    return { time, price };
  };

  const drawingCoords = (drawing: ChartDrawing) => {
    const chart = chartRef.current;
    const series = candleSeriesRef.current;
    const host = containerRef.current;
    if (!chart || !series || !host) return null;
    const scale = chart.timeScale();
    const plotLeft = Math.max(0, host.clientWidth - scale.width());
    const x1c = scale.timeToCoordinate(drawing.time1);
    const x2c = scale.timeToCoordinate(drawing.time2);
    const y1 = series.priceToCoordinate(drawing.price1);
    const y2 = series.priceToCoordinate(drawing.price2);
    if (y1 == null || y2 == null) return null;
    return { x1: x1c == null ? null : plotLeft + x1c, x2: x2c == null ? null : plotLeft + x2c, y1, y2, plotLeft, plotRight: plotLeft + scale.width(), plotBottom: Math.max(0, host.clientHeight - scale.height()) };
  };

  const handleDrawingClick = (event: React.MouseEvent<SVGSVGElement>) => {
    if (suppressDrawingClickRef.current) { suppressDrawingClickRef.current = false; return; }
    if (drawingTool === "select") return;
    const point = pointFromEvent(event);
    if (!point) return;
    setSelectedDrawing(null);
    if (drawingTool === "horizontal" || drawingTool === "vertical") {
      setDrawings(items => [...items, { id: Date.now(), type: drawingTool, time1: point.time, time2: point.time, price1: point.price, price2: point.price }]);
      return;
    }
    if (!drawingStart) { setDrawingStart(point); return; }
    setDrawings(items => [...items, { id: Date.now(), type: drawingTool, time1: drawingStart.time, price1: drawingStart.price, time2: point.time, price2: point.price }]);
    setDrawingStart(null);
  };

  const handleDrawingPointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    if (dragEndpointRef.current) return;
    // Drawing tools place anchors on taps; only select mode uses empty-space drags to pan.
    if (drawingTool !== "select") return;
    if (event.target !== event.currentTarget && (event.target as Element).getAttribute("data-chart-gesture-layer") !== "true") return;
    const chart = chartRef.current;
    if (!chart) return;
    chartPanRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startScroll: chart.timeScale().scrollPosition(),
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleDrawingPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    const pan = chartPanRef.current;
    if (pan && pan.pointerId === event.pointerId) {
      const deltaX = event.clientX - pan.startX;
      if (Math.abs(deltaX) > 4) pan.moved = true;
      if (pan.moved) {
        const chart = chartRef.current;
        const spacing = chart?.timeScale().options().barSpacing ?? 6;
        chart?.timeScale().scrollToPosition(pan.startScroll + deltaX / Math.max(1, spacing), false);
        suppressDrawingClickRef.current = true;
      }
      return;
    }
    const drag = dragEndpointRef.current;
    if (!drag) return;
    const point = pointFromEvent(event);
    if (!point) return;
    setDrawings(items => items.map(d => {
      if (d.id !== drag.id) return d;
      if (d.type === "horizontal") return { ...d, price1: point.price, price2: point.price };
      if (d.type === "vertical") return { ...d, time1: point.time, time2: point.time };
      return drag.endpoint === "start"
        ? { ...d, time1: point.time, price1: point.price }
        : { ...d, time2: point.time, price2: point.price };
    }));
  };

  return (
    <div className="flex flex-col h-full">
      {/* Drawing tools menu */}
      <div className={`relative flex items-center ${isFullscreen ? "gap-1 px-2 py-1" : "gap-2 px-3 py-2"} border-b border-[#000000] bg-[#090b0f] shrink-0`}>
        <div className="relative">
          <button type="button" aria-label="Drawings" aria-expanded={drawingMenuOpen}
            onClick={() => setDrawingMenuOpen(open => !open)}
            className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors ${drawingMenuOpen ? "border-primary/60 bg-primary/15 text-primary" : "border-[#292f39] bg-[#11151b] text-slate-200 hover:bg-[#1b2029]"}`}>
            <Pencil className="h-4 w-4" />
            <span>Drawings</span>
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${drawingMenuOpen ? "rotate-180" : ""}`} />
          </button>
          <AnimatePresence>
            {drawingMenuOpen && (
              <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}
                className="absolute left-0 top-full z-50 mt-2 w-[min(290px,calc(100vw-2rem))] rounded-xl border border-border bg-background p-2 shadow-2xl">
                <p className="px-2 pb-2 pt-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Drawing tools</p>
                {([
                  { id: "select" as const, label: "Select / edit", icon: MousePointer2 },
                  { id: "trendline" as const, label: "Trend line", icon: Pencil },
                  { id: "horizontal" as const, label: "Horizontal level", icon: Minus },
                  { id: "vertical" as const, label: "Vertical line", icon: Minus },
                  { id: "rectangle" as const, label: "Price zone", icon: Square },
                  { id: "fibonacci" as const, label: "Fibonacci retracement", icon: Layers },
                ]).map(({ id, label, icon: Icon }) => (
                  <button key={id} type="button" title={label} aria-label={label}
                    onClick={() => { setDrawingTool(id); setDrawingStart(null); setSelectedDrawing(null); setDrawingMenuOpen(false); }}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${drawingTool === id ? "bg-primary/15 text-primary" : "text-foreground hover:bg-accent"}`}>
                    <Icon className="h-4 w-4 shrink-0" /><span className="flex-1">{label}</span>
                    {drawingTool === id && <span className="text-[10px] font-semibold uppercase">Active</span>}
                  </button>
                ))}
                <div className="my-2 border-t border-border/70" />
                <button type="button" disabled={selectedDrawing === null}
                  onClick={() => { setDrawings(items => items.filter(d => d.id !== selectedDrawing)); setSelectedDrawing(null); setDrawingMenuOpen(false); }}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-rose-400 transition-colors hover:bg-rose-500/10 disabled:cursor-not-allowed disabled:opacity-40">
                  <Trash2 className="h-4 w-4 shrink-0" /><span>Delete selected drawing</span>
                </button>
                <button type="button" disabled={drawings.length === 0}
                  onClick={() => { setDrawings([]); setDrawingStart(null); setSelectedDrawing(null); setDrawingMenuOpen(false); }}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-muted-foreground transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40">
                  <Trash2 className="h-4 w-4 shrink-0" /><span>Clear all drawings</span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <span className="inline-flex items-center rounded-lg border border-white/15 bg-[#242832] px-3 py-2 text-xs font-semibold text-slate-200 shadow-sm shadow-black/20">
          {drawingStart ? "Tap the chart to place the second anchor" : drawingTool === "select" ? "Select / edit" : `Active: ${drawingTool === "trendline" ? "Trend line" : drawingTool === "horizontal" ? "Horizontal level" : drawingTool === "vertical" ? "Vertical line" : drawingTool === "rectangle" ? "Price zone" : "Fibonacci retracement"} · tap chart to draw`}
        </span>
      </div>
            {/* OHLC bar */}
      <div className={`flex items-center ${isFullscreen ? "gap-2 px-2 pt-1 pb-1" : "gap-3 px-3 pt-2 pb-1"} text-[11px] font-mono flex-wrap gap-y-1 border-b border-[#000000] bg-[#090b0f]`}>
        {ohlc ? (
          <>
            <span className="text-slate-400">O <span className="text-slate-200">{fmt(ohlc.o, decimals)}</span></span>
            <span className="text-slate-400">H <span className="text-slate-200">{fmt(ohlc.h, decimals)}</span></span>
            <span className="text-slate-400">L <span className="text-slate-200">{fmt(ohlc.l, decimals)}</span></span>
            <span className="text-slate-400">C <span className="text-slate-200">{fmt(ohlc.c, decimals)}</span></span>
            {livePrice && (
              <>
                <span className="ml-2 text-muted-foreground">Bid <span className="text-red-400">{fmt(livePrice.bid, decimals)}</span></span>
                <span className="text-muted-foreground">Ask <span className="text-green-400">{fmt(livePrice.ask, decimals)}</span></span>
              </>
            )}
          </>
        ) : (
          <span className="text-muted-foreground animate-pulse">Loading chart…</span>
        )}
        <div className="ml-auto flex items-center gap-2 text-[10px]">
          {indicators.ema9  && <span className="text-amber-400">EMA9</span>}
          {indicators.ema21 && <span className="text-blue-400">EMA21</span>}
          {indicators.sma50 && <span className="text-violet-400">SMA50</span>}
          {indicators.sma200 && <span className="text-red-400">SMA200</span>}
        </div>
      </div>

      <div
        className="relative w-full"
        style={{ flex: indicators.volume ? "3 1 0" : "1 1 0", minHeight: 0 }}
      >
        <div ref={containerRef} className="absolute inset-0 w-full h-full" style={{ zIndex: 0 }} />
        <svg
          className="absolute inset-0 w-full h-full"
          aria-label="Chart drawing tools and market-coordinate annotations"
          style={{ zIndex: 5, pointerEvents: drawingTool === "select" ? "none" : "auto", cursor: drawingTool === "select" ? "grab" : "crosshair", touchAction: drawingTool === "select" ? "pan-x pan-y pinch-zoom" : "none", overflow: "hidden" }}
          onClick={handleDrawingClick}
          onPointerDown={handleDrawingPointerDown}
          onPointerMove={handleDrawingPointerMove}
          onPointerUp={(event) => {
            if (chartPanRef.current?.pointerId === event.pointerId) chartPanRef.current = null;
            dragEndpointRef.current = null;
          }}
          onPointerCancel={(event) => {
            if (chartPanRef.current?.pointerId === event.pointerId) chartPanRef.current = null;
            dragEndpointRef.current = null;
          }}
        >
          {/* Catch gestures on empty plot space while keeping drawing shapes interactive. */}
          {drawingTool !== "select" && (() => { const chart = chartRef.current; const host = containerRef.current; if (!chart || !host) return null; const scale = chart.timeScale(); const plotLeft = Math.max(0, host.clientWidth - scale.width()); const plotBottom = Math.max(0, host.clientHeight - scale.height()); return <rect data-chart-gesture-layer="true" x={plotLeft} y="0" width={scale.width()} height={plotBottom} fill="transparent" pointerEvents="all" />; })()}
          {drawings.map((drawing) => {
            const p = drawingCoords(drawing);
            if (!p) return null;
            const active = selectedDrawing === drawing.id;
            const handle = (x: number | null, y: number, endpoint: "start" | "end") => x == null ? null : <circle cx={x} cy={y} r="5" fill="#0f172a" stroke="#f8fafc" strokeWidth="1.5" style={{ cursor: "grab", pointerEvents: "auto", touchAction: "none" }} onPointerDown={(event) => { event.stopPropagation(); setSelectedDrawing(drawing.id); dragEndpointRef.current = { id: drawing.id, endpoint }; event.currentTarget.ownerSVGElement?.setPointerCapture(event.pointerId); }} />;
            const selectProps = { onClick: (event: React.MouseEvent<SVGElement>) => { if (drawingTool === "select") { event.stopPropagation(); setSelectedDrawing(drawing.id); } }, style: { pointerEvents: "auto" as const, cursor: drawingTool === "select" ? "pointer" : "crosshair" } };
            if (drawing.type === "horizontal") return <g key={drawing.id} {...selectProps}><line x1={p.plotLeft} y1={p.y1} x2={p.plotRight} y2={p.y1} stroke="#fbbf24" strokeWidth={active ? 2.5 : 1.5} strokeDasharray="7 3" />{active && <>{handle(p.plotLeft + 14, p.y1, "start")}{handle(p.plotRight - 14, p.y1, "end")}</>}</g>;
            if (drawing.type === "vertical") {
              const x = p.x1 ?? p.x2;
              if (x == null) return null;
              return <g key={drawing.id} {...selectProps}><line x1={x} y1="0" x2={x} y2={p.plotBottom} stroke="#fbbf24" strokeWidth={active ? 2.5 : 1.5} strokeDasharray="7 3" />{active && <>{handle(x, 12, "start")}{handle(x, p.plotBottom - 12, "end")}</>}</g>;
            }
            if (p.x1 == null || p.x2 == null) return null;
            if (drawing.type === "trendline") return <g key={drawing.id} {...selectProps}><line x1={p.x1} y1={p.y1} x2={p.x2} y2={p.y2} stroke="#38bdf8" strokeWidth={active ? 3 : 2} />{active && <>{handle(p.x1, p.y1, "start")}{handle(p.x2, p.y2, "end")}</>}</g>;
            if (drawing.type === "rectangle") return <g key={drawing.id} {...selectProps}><rect x={Math.min(p.x1, p.x2)} y={Math.min(p.y1, p.y2)} width={Math.max(1, Math.abs(p.x2 - p.x1))} height={Math.max(1, Math.abs(p.y2 - p.y1))} fill="#a78bfa" fillOpacity="0.10" stroke="#a78bfa" strokeWidth={active ? 2.5 : 1.5} />{active && <>{handle(p.x1, p.y1, "start")}{handle(p.x2, p.y2, "end")}</>}</g>;
            const levels = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
            return <g key={drawing.id} {...selectProps}>
              {levels.map(level => {
                const price = drawing.price1 + (drawing.price2 - drawing.price1) * level;
                const y = candleSeriesRef.current?.priceToCoordinate(price);
                if (y == null) return null;
                return <g key={level}><line x1={Math.min(p.x1 as number, p.x2 as number)} y1={y} x2={Math.max(p.x1 as number, p.x2 as number)} y2={y} stroke={active ? "#fbbf24" : "#a78bfa"} strokeWidth={level === 0 || level === 1 ? 1.8 : 1} strokeDasharray={level === 0 || level === 1 ? undefined : "4 3"} /><text x={Math.max(p.x1 as number, p.x2 as number) + 4} y={y - 3} fill="#c4b5fd" fontSize="10">{(level * 100).toFixed(1) + "%  " + fmt(price, decimals)}</text></g>;
              })}
              {active && <>{handle(p.x1, p.y1, "start")}{handle(p.x2, p.y2, "end")}</>}
            </g>;
          })}
          {drawingStart && (() => {
            const chart = chartRef.current;
            const host = containerRef.current;
            if (!chart || !host) return null;
            const x = chart.timeScale().timeToCoordinate(drawingStart.time);
            const y = candleSeriesRef.current?.priceToCoordinate(drawingStart.price);
            if (x == null || y == null) return null;
            const plotLeft = Math.max(0, host.clientWidth - chart.timeScale().width());
            return <circle cx={plotLeft + x} cy={y} r="5" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.5" />;
          })()}
        </svg>
      </div>
      {indicators.volume && (
        <div
          ref={volContainerRef}
          className="w-full border-t border-border/20"
          style={{ flex: "1 1 0", minHeight: 60, maxHeight: 100 }}
        />
      )}
    </div>
  );
}

/* ─── P&L Analytics Component ────────────────────────────────────────── */
interface PnlStats {
  totalTrades: number;
  winRate: number;
  totalPL: number;
  avgDuration: string;
  bestTrade: number;
  worstTrade: number;
  cumulative: { time: number; value: number }[];
}

function PnlAnalytics({ trades }: { trades: any[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef     = useRef<IChartApi | null>(null);
  const seriesRef    = useRef<ISeriesApi<"Area", Time> | null>(null);

  const stats: PnlStats = useMemo(() => {
    if (!trades.length) return { totalTrades: 0, winRate: 0, totalPL: 0, avgDuration: "—", bestTrade: 0, worstTrade: 0, cumulative: [] };

    let wins = 0, totalPL = 0, totalMs = 0, validDur = 0;
    let best = -Infinity, worst = Infinity;
    let runningPL = 0;
    const cumulative: { time: number; value: number }[] = [];

    [...trades]
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
      .forEach((t) => {
        const pl = n(t.profitLoss);
        totalPL += pl;
        runningPL += pl;
        if (pl > 0) wins++;
        if (pl > best) best = pl;
        if (pl < worst) worst = pl;
        if (t.closedAt && t.createdAt) {
          totalMs += new Date(t.closedAt).getTime() - new Date(t.createdAt).getTime();
          validDur++;
        }
        cumulative.push({ time: Math.floor(new Date(t.closedAt ?? t.createdAt).getTime() / 1000), value: parseFloat(runningPL.toFixed(2)) });
      });

    const avgMs   = validDur > 0 ? totalMs / validDur : 0;
    const avgDuration = avgMs < 60_000
      ? `${Math.round(avgMs / 1000)}s`
      : avgMs < 3_600_000
        ? `${Math.round(avgMs / 60_000)}m`
        : `${(avgMs / 3_600_000).toFixed(1)}h`;

    return {
      totalTrades: trades.length,
      winRate:     trades.length > 0 ? (wins / trades.length) * 100 : 0,
      totalPL,
      avgDuration,
      bestTrade:  best === -Infinity ? 0 : best,
      worstTrade: worst === Infinity ? 0 : worst,
      cumulative,
    };
  }, [trades]);

  useEffect(() => {
    if (!containerRef.current) return;
    const chart = createChart(containerRef.current, {
      layout: { background: { type: ColorType.Solid, color: "transparent" }, textColor: "#9ca3af", fontSize: 10 },
      grid: { vertLines: { color: "rgba(255,255,255,0.03)" }, horzLines: { color: "rgba(255,255,255,0.03)" } },
      rightPriceScale: { borderColor: "#000000" },
      timeScale: { borderColor: "#000000", timeVisible: true },
      crosshair: { mode: 1 }, handleScroll: true, handleScale: true,
    });
    console.log(
  "Chart size:",
  containerRef.current?.clientWidth,
  containerRef.current?.clientHeight
);
    console.log("Chart created");
    const series = chart.addSeries(AreaSeries, {
      lineColor: "#6366f1", topColor: "#6366f120", bottomColor: "#6366f105",
      lineWidth: 2, priceLineVisible: false, lastValueVisible: true,
    });
    chartRef.current = chart; seriesRef.current = series;
    const ro = new ResizeObserver(() => {
      if (containerRef.current) chart.applyOptions({ width: containerRef.current.clientWidth, height: containerRef.current.clientHeight });
    });
    ro.observe(containerRef.current);
    return () => { ro.disconnect(); chart.remove(); };
  }, []);

  useEffect(() => {
    if (!seriesRef.current || !stats.cumulative.length) return;
    // dedupe by time
    const seen = new Set<number>();
    const data = stats.cumulative
      .sort((a, b) => a.time - b.time)
      .filter((d) => { if (seen.has(d.time)) return false; seen.add(d.time); return true; });
    seriesRef.current.setData(data as any);
    chartRef.current?.timeScale().fitContent();
  }, [stats.cumulative]);

  if (!trades.length) return (
    <div className="text-center py-8 text-muted-foreground text-sm">
      <BarChart3 className="w-8 h-8 mx-auto mb-2 opacity-30" />
      Close some trades to see your analytics.
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Stat cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: "Total Trades",   value: stats.totalTrades,                         icon: BarChart3,       color: "text-foreground"  },
          { label: "Win Rate",       value: `${stats.winRate.toFixed(1)}%`,             icon: Trophy,          color: stats.winRate >= 50 ? "text-green-400" : "text-red-400" },
          { label: "Total P/L",      value: `${stats.totalPL >= 0 ? "+" : ""}${fmtKes(stats.totalPL)} USD`, icon: TrendingUp, color: stats.totalPL >= 0 ? "text-green-400" : "text-red-400" },
          { label: "Avg Duration",   value: stats.avgDuration,                          icon: Clock,           color: "text-foreground"  },
          { label: "Best Trade",     value: `+${fmtKes(stats.bestTrade)} USD`,          icon: ArrowUp,         color: "text-green-400"   },
          { label: "Worst Trade",    value: `${fmtKes(stats.worstTrade)} USD`,          icon: AlertTriangle,   color: "text-red-400"     },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-background/40 rounded-xl p-3 space-y-1.5">
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Icon className="w-3.5 h-3.5" />
              <span className="text-[10px] uppercase tracking-wide font-semibold">{label}</span>
            </div>
            <p className={`font-mono font-bold text-sm ${color}`}>{String(value)}</p>
          </div>
        ))}
      </div>

      {/* Cumulative P/L chart */}
      <div className="bg-background/40 rounded-xl overflow-hidden">
        <p className="text-xs font-semibold text-muted-foreground px-3 pt-3 pb-1">Cumulative P/L</p>
        <div ref={containerRef} className="w-full" style={{ height: 160 }} />
      </div>
    </div>
  );
}

/* ─── Main Trade Page ────────────────────────────────────────────────── */
export default function Trade() {
  const { mode } = useAccountStore();
  const isDemo = mode === "demo";

  const [symbol,    setSymbol]    = useState("BTCUSD");
  const [timeframe, setTimeframe] = useState("M5");
  const [direction, setDirection] = useState<"buy" | "sell">("buy");
const [timeLeft, setTimeLeft] = useState<Record<number, number>>({});
  const [lotSize,   setLotSize]   = useState("0.01");
  const [amount, setAmount] = useState("10");
  const [tradeDuration, setTradeDuration] = useState("5");
  const [activeTab, setActiveTab] = useState<"positions" | "history" | "analytics">("positions");
  const [symbolMenuOpen,    setSymbolMenuOpen]    = useState(false);
  const [symbolSearch, setSymbolSearch] = useState("");
  const [symbolCategory, setSymbolCategory] = useState<"All" | "Crypto" | "Commodities" | "Forex">("All");
  const [indicatorMenuOpen, setIndicatorMenuOpen] = useState(false);
  const [isFullscreen,      setIsFullscreen]      = useState(false);
  const [indicators, setIndicators] = useState<Record<IndicatorKey, boolean>>({
    ema9: false, ema21: false, sma50: false, sma200: false, volume: false,
  });
  const chartWrapRef = useRef<HTMLDivElement>(null);
const previousOpenTrades = useRef<any[]>([]);
const pendingClosedTrades = useRef<Map<number, any>>(new Map());

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: prices } = useGetMarketPrices({ query: { queryKey: getGetMarketPricesQueryKey(), refetchInterval: 2000 } });
  const { data: openTrades }      = useGetOpenTrades({ account: mode }, { query: { queryKey: getGetOpenTradesQueryKey({ account: mode }), refetchInterval: 3000 } });
  const { data: allTrades }       = useGetTrades({ account: mode }, { query: { queryKey: getGetTradesQueryKey({ account: mode }), refetchInterval: 5000 } });
  const { data: wallet }          = useGetWallet({ account: mode }, { query: { queryKey: getGetWalletQueryKey({ account: mode }), refetchInterval: 5000 } });
  const createTrade = useCreateTrade();
  const closeTrade  = useCloseTrade();

  const currentPrice = prices?.find((p: any) => p.symbol === symbol);
  const decimals     = dp(symbol);
  const spread       = currentPrice ? n(currentPrice.ask) - n(currentPrice.bid) : 0;
  const commission   = n(amount) * 0.0001;
  const swap         = n(amount) * 0.00002;
  const margin       = n(amount) * 0.01;

  const closedTrades = useMemo(() => (allTrades ?? []).filter((t: any) => t.status === "closed"), [allTrades]);
  const totalFloatPL = useMemo(() => (openTrades ?? []).reduce((sum: number, t: any) => sum + n(t.profitLoss), 0), [openTrades]);
  const balance = n(wallet?.balance);

  /* Open trade */
  const handleOpen = () => {
    const numAmt = Number(amount);
    if (isNaN(numAmt) || numAmt < 1) { toast({ title: "Minimum $1 USD", variant: "destructive" }); return; }
    const numLot = Number(lotSize);
    if (isNaN(numLot) || numLot <= 0)  { toast({ title: "Invalid lot size", variant: "destructive" }); return; }
    if (!currentPrice)                  { toast({ title: "Price unavailable", variant: "destructive" }); return; }

    const entryPrice = direction === "buy" ? n(currentPrice.ask) : n(currentPrice.bid);

    const payload: any = {
  symbol,
  direction,
  amount: numAmt,
  lotSize: numLot,
  duration: Number(tradeDuration),
  accountType: mode,
};

    createTrade.mutate({ data: payload }, {
      onSuccess: (createdTrade: any) => {
        // Add the server-created position immediately so its floating popup
        // appears without waiting for the next background polling interval.
        queryClient.setQueryData(
          getGetOpenTradesQueryKey({ account: mode }),
          (current: any) => [
            createdTrade,
            ...(Array.isArray(current) ? current.filter((trade: any) => trade.id !== createdTrade?.id) : []),
          ],
        );
        queryClient.invalidateQueries({ queryKey: getGetOpenTradesQueryKey({ account: mode }) });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey({ account: mode }) });
        queryClient.invalidateQueries({ queryKey: getGetTradesQueryKey({ account: mode }) });
        queryClient.invalidateQueries({ queryKey: getGetWalletQueryKey({ account: mode }) });
        setActiveTab("positions");
      },
      onError: (err: any) => {
        toast({ title: "Trade Failed", description: err?.data?.error || err?.message || "Trade failed", variant: "destructive" });
      },
    });
  };

  /* Close trade */
  
/* Close trade */
const handleClose = (id: number) => {
  closeTrade.mutate(
    { id },
    {
      onSuccess: (data: any) => {
        const pl = data?.profitLoss;

        toast({
          title: "✓ Trade closed",
          description:
            pl != null
              ? `P/L: ${n(pl) >= 0 ? "+" : ""}$${Math.abs(n(pl)).toFixed(2)} USD`
              : "Position closed",
        });

        queryClient.invalidateQueries({
          queryKey: getGetOpenTradesQueryKey({ account: mode }),
        });
        queryClient.invalidateQueries({
          queryKey: getGetDashboardSummaryQueryKey({ account: mode }),
        });
        queryClient.invalidateQueries({
          queryKey: getGetTradesQueryKey({ account: mode }),
        });
        queryClient.invalidateQueries({
          queryKey: getGetWalletQueryKey({ account: mode }),
        });
      },
      onError: (err: any) => {
        toast({
          title: "Close Failed",
          description:
            err?.data?.error || err?.message || "Close failed",
          variant: "destructive",
        });
      },
    }
  );
};
  const handleCloseAll = () =>
  (openTrades ?? []).forEach((t: any) => handleClose(t.id));

useEffect(() => {
  // The open-trades query can update before the history query. Keep closed
  // positions pending until the backend returns their final P/L value.
  const pending = pendingClosedTrades.current;
  (previousOpenTrades.current ?? []).forEach((oldTrade: any) => {
    const stillOpen = (openTrades ?? []).some((trade: any) => trade.id === oldTrade.id);
    if (!stillOpen) pending.set(oldTrade.id, oldTrade);
  });

  (allTrades ?? []).forEach((closedTrade: any) => {
    if (closedTrade.status !== "closed" || closedTrade.profitLoss == null) return;
    const oldTrade = pending.get(closedTrade.id);
    if (!oldTrade) return;

    const profit = Number(closedTrade.profitLoss);
    if (!Number.isFinite(profit)) return;

    toast({
      title: "✅ Trade Closed",
      description: `${closedTrade.symbol || oldTrade.symbol} • ${
        profit >= 0 ? "+" : "-"
      }$${Math.abs(profit).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })} USD`,
    });
    pending.delete(closedTrade.id);
  });

  previousOpenTrades.current = openTrades ?? [];

  if (!openTrades?.length) {
    setTimeLeft({});
    return;
  }

  const updateCountdown = () => {
    const now = Date.now();
    const remaining: Record<number, number> = {};

    openTrades.forEach((trade: any) => {
      const expiry = trade.expiryTime
        ? new Date(trade.expiryTime).getTime()
        : new Date(trade.createdAt).getTime() + Number(trade.duration || 0) * 1000;
      remaining[trade.id] = Math.max(0, Math.ceil((expiry - now) / 1000));
    });

    setTimeLeft(remaining);
  };

  updateCountdown();
  const timer = setInterval(updateCountdown, 1000);
  return () => clearInterval(timer);
}, [openTrades, allTrades, toast]);
  /* Fullscreen */
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) { chartWrapRef.current?.requestFullscreen().catch(() => {}); setIsFullscreen(true); }
    else                             { document.exitFullscreen().catch(() => {}); }
  };
  useEffect(() => {
    const fn = () => { if (!document.fullscreenElement) setIsFullscreen(false); };
    document.addEventListener("fullscreenchange", fn);
    return () => document.removeEventListener("fullscreenchange", fn);
  }, []);

  const indicatorList: { key: IndicatorKey; label: string; color: string }[] = [
    { key: "ema9",   label: "EMA 9",   color: "text-amber-400"  },
    { key: "ema21",  label: "EMA 21",  color: "text-blue-400"   },
    { key: "sma50",  label: "SMA 50",  color: "text-violet-400" },
    { key: "sma200", label: "SMA 200", color: "text-red-400"    },
    { key: "volume", label: "Volume",  color: "text-sky-400"    },
  ];

  return (
    <div className="flex flex-col h-full overflow-auto bg-background">
      <div className="p-3 space-y-3 max-w-[1800px] mx-auto w-full">

        {/* ── Top row: chart + order panel ── */}
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_300px] gap-3">

          {/* Chart panel */}
          <motion.div
            ref={chartWrapRef}
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
            className="glass-card rounded-2xl overflow-visible flex flex-col"
            style={{ borderColor: "#000000", minHeight: 520 }}
          >
            {/* Chart toolbar */}
            <div className={`flex items-center ${isFullscreen ? "gap-1 px-2 py-1 gap-y-1" : "gap-2 px-3 py-2 gap-y-2"} border-b border-[#000000] bg-[#090b0f] flex-wrap shrink-0`}>

              {/* Symbol picker */}
              <div className="relative">
                <button
                  type="button"
                  aria-haspopup="dialog"
                  aria-expanded={symbolMenuOpen}
                  onClick={() => { setSymbolMenuOpen((open) => !open); setSymbolSearch(""); setSymbolCategory("All"); }}
                  className="group flex items-center gap-2 rounded-xl border border-[#292f39] bg-[#101319] px-3 py-2 text-sm font-bold text-white shadow-sm transition-all hover:border-primary/50 hover:bg-[#191e26] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/[0.06] text-[10px] font-black tracking-tight" style={{ color: SYMBOL_COLORS[symbol] || "#fff" }}>
                    {symbol.slice(0, 3)}
                  </span>
                  <span className="flex flex-col items-start leading-tight">
                    <span className="text-[13px] text-white">{symbol}</span>
                    <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-500">Market</span>
                  </span>
                  <ChevronDown className={`h-3.5 w-3.5 text-slate-400 transition-transform ${symbolMenuOpen ? "rotate-180" : ""}`} />
                </button>
                <AnimatePresence>
                  {symbolMenuOpen && (
                    <>
                      <motion.button
                        type="button"
                        aria-label="Close market selector"
                        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        onClick={() => setSymbolMenuOpen(false)}
                        className="fixed inset-0 z-[90] cursor-default bg-black/65 sm:hidden"
                      />
                      <motion.div
                        role="dialog"
                        aria-label="Choose trading market"
                        initial={{ opacity: 0, y: 8, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 8, scale: 0.98 }}
                        transition={{ duration: 0.16 }}
                        className="fixed inset-x-0 bottom-0 z-[100] flex max-h-[82dvh] flex-col overflow-hidden rounded-t-2xl border border-[#303744] bg-[#0d1118] shadow-2xl shadow-black/60 sm:absolute sm:inset-x-auto sm:bottom-auto sm:left-0 sm:top-full sm:mt-2 sm:w-[min(390px,calc(100vw-2rem))] sm:max-h-[min(72vh,560px)] sm:rounded-2xl"
                      >
                        <div className="flex items-center justify-between border-b border-[#000000] px-4 pb-3 pt-4 sm:px-4">
                          <div>
                            <p className="text-sm font-bold text-white">Select market</p>
                            <p className="mt-0.5 text-[11px] text-slate-500">Choose an instrument to open its chart</p>
                          </div>
                          <button type="button" onClick={() => setSymbolMenuOpen(false)} aria-label="Close market selector"
                            className="rounded-lg border border-[#29313d] bg-[#151b24] p-2 text-slate-400 transition-colors hover:bg-[#202936] hover:text-white">
                            <X className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="border-b border-[#000000] px-3 py-3">
                          <div className="relative">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                            <input
                              type="search"
                              value={symbolSearch}
                              onChange={(event) => setSymbolSearch(event.target.value.toUpperCase())}
                              placeholder="Search symbol (e.g. EURUSD)"
                              aria-label="Search markets"
                              className="h-11 w-full rounded-xl border border-[#29313d] bg-[#080c12] pl-9 pr-3 text-sm font-medium text-white outline-none placeholder:font-normal placeholder:text-slate-600 focus:border-primary/60 focus:ring-2 focus:ring-primary/10"
                            />
                          </div>
                          <div className="mt-3 flex gap-1.5 overflow-x-auto pb-0.5" role="tablist" aria-label="Market categories">
                            {(["All", "Forex", "Crypto", "Commodities"] as const).map((category) => (
                              <button key={category} type="button" role="tab" aria-selected={symbolCategory === category}
                                onClick={() => setSymbolCategory(category)}
                                className={`shrink-0 rounded-lg border px-3 py-2 text-[11px] font-bold transition-colors ${symbolCategory === category ? "border-primary/40 bg-primary/15 text-primary" : "border-[#252d38] bg-[#121821] text-slate-400 hover:border-[#3a4655] hover:text-slate-200"}`}>
                                {category}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-2" style={{ WebkitOverflowScrolling: "touch" }}>
                          {Object.entries(SYMBOL_GROUPS)
                            .filter(([group]) => symbolCategory === "All" || symbolCategory === group)
                            .map(([group, syms]) => {
                              const matches = syms.filter((s) => ALL_SYMBOLS.includes(s) && s.includes(symbolSearch.trim()));
                              if (!matches.length) return null;
                              return (
                                <section key={group} className="mb-3 last:mb-0">
                                  <div className="sticky top-0 z-10 flex items-center justify-between bg-[#0d1118]/95 px-2 py-2 backdrop-blur">
                                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">{group}</p>
                                    <span className="text-[10px] tabular-nums text-slate-600">{matches.length} markets</span>
                                  </div>
                                  <div className="space-y-1">
                                    {matches.map((s) => {
                                      const quote = prices?.find((price: any) => price.symbol === s);
                                      const change = quote?.changePercent24h;
                                      const isSelected = symbol === s;
                                      const marketColor = SYMBOL_COLORS[s] || "#cbd5e1";
                                      const description = group === "Crypto" ? (s === "BTCUSD" ? "Bitcoin / US Dollar" : "Ethereum / US Dollar") : group === "Commodities" ? "Gold / US Dollar" : "Forex currency pair";
                                      return (
                                        <button key={s} type="button" onClick={() => { setSymbol(s); setSymbolMenuOpen(false); setSymbolSearch(""); }}
                                          aria-current={isSelected ? "true" : undefined}
                                          className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-all ${isSelected ? "border-primary/35 bg-primary/[0.10] shadow-sm shadow-primary/5" : "border-transparent bg-transparent hover:border-[#29313d] hover:bg-[#151c26]"}`}>
                                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.07] bg-[#171e28] text-[10px] font-black tracking-tight" style={{ color: marketColor }}>
                                            {s.slice(0, 3)}
                                          </span>
                                          <span className="min-w-0 flex-1">
                                            <span className="block text-[13px] font-bold tracking-wide text-slate-100">{s}</span>
                                            <span className="mt-0.5 block truncate text-[10px] text-slate-500">{description}</span>
                                          </span>
                                          <span className="shrink-0 text-right">
                                            {quote ? <span className="block font-mono text-[11px] font-semibold tabular-nums text-slate-300">{n(quote.bid).toLocaleString("en", { minimumFractionDigits: dp(s), maximumFractionDigits: dp(s) })}</span> : <span className="block text-[10px] text-slate-600">—</span>}
                                            {change !== undefined && change !== null && (
                                              <span className={`mt-0.5 flex items-center justify-end gap-0.5 text-[10px] font-semibold tabular-nums ${n(change) >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                                                {n(change) >= 0 ? <ArrowUp className="h-2.5 w-2.5" /> : <ArrowDown className="h-2.5 w-2.5" />}
                                                {Math.abs(n(change)).toFixed(2)}%
                                              </span>
                                            )}
                                          </span>
                                          {isSelected && <span className="ml-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary shadow-[0_0_8px_currentColor]" />}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </section>
                              );
                            })}
                          {!Object.entries(SYMBOL_GROUPS).some(([group, syms]) => (symbolCategory === "All" || symbolCategory === group) && syms.some((s) => ALL_SYMBOLS.includes(s) && s.includes(symbolSearch.trim()))) && (
                            <div className="px-4 py-10 text-center">
                              <Search className="mx-auto mb-2 h-5 w-5 text-slate-600" />
                              <p className="text-sm font-semibold text-slate-300">No markets found</p>
                              <p className="mt-1 text-xs text-slate-500">Try another symbol or category.</p>
                            </div>
                          )}
                        </div>
                        <div className="border-t border-[#000000] px-4 py-2.5 text-center">
                          <p className="text-[10px] text-slate-600">Market prices update automatically</p>
                        </div>
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>

              {/* Current price */}
              {currentPrice && (
                <div className="flex items-center gap-2">
                  <span className="text-xl font-bold font-mono" style={{ color: SYMBOL_COLORS[symbol] }}>
                    {n(currentPrice.bid).toLocaleString("en", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}
                  </span>
                  <span className={`flex items-center gap-0.5 text-xs font-semibold px-1.5 py-0.5 rounded-md ${n(currentPrice.changePercent24h) >= 0 ? "bg-green-500/10 text-green-500" : "bg-red-500/10 text-red-500"}`}>
                    {n(currentPrice.changePercent24h) >= 0 ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
                    {Math.abs(n(currentPrice.changePercent24h)).toFixed(2)}%
                  </span>
                </div>
              )}

              <div className="flex-1" />

              {/* Scrollable timeframe selector */}
              <div
                role="group"
                aria-label="Timeframes"
                className="min-w-0 w-[min(420px,calc(100vw-2rem))] max-w-full overflow-x-auto overscroll-x-contain touch-pan-x rounded-xl border border-[#242a34] bg-[#090b0f] p-1.5 shadow-inner shadow-black/40"
                style={{ scrollbarWidth: "thin" }}
              >
                <div className="flex w-max min-w-full items-center gap-1.5">
                  {TIMEFRAMES.map((tf) => (
                    <button
                      key={tf.value}
                      type="button"
                      aria-pressed={timeframe === tf.value}
                      onClick={() => setTimeframe(tf.value)}
                      className={`shrink-0 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${timeframe === tf.value ? "border-primary/60 bg-primary/20 text-primary shadow-sm" : "border-transparent bg-[#141820] text-slate-200 hover:border-[#343b48] hover:bg-[#1c222c] hover:text-white"}`}
                    >
                      {tf.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Indicators dropdown */}
              <div className="relative">
                <button onClick={() => setIndicatorMenuOpen(!indicatorMenuOpen)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#292f39] bg-[#11151b] text-xs font-bold text-slate-100 shadow-sm shadow-black/40 hover:border-[#3a4350] hover:bg-[#1b2029] transition-colors"
                >
                  Indicators <ChevronDown className="w-3 h-3" />
                </button>
                <AnimatePresence>
                  {indicatorMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -4, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4, scale: 0.97 }}
                      className="absolute top-full left-0 mt-2 z-[100] w-[min(220px,calc(100vw-2rem))] max-h-[min(70vh,420px)] overflow-y-auto overscroll-contain rounded-xl border border-white/10 bg-[#111318] p-2 shadow-2xl shadow-black/50 ring-1 ring-white/5"
                    >
                      {indicatorList.map(({ key, label, color }) => (
                        <button key={key} onClick={() => setIndicators((p) => ({ ...p, [key]: !p[key] }))}
                          className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors hover:bg-white/10 ${indicators[key] ? "bg-white/10" : ""}`}
                        >
                          <span className={`w-2 h-2 rounded-full ${indicators[key] ? "bg-current" : "border border-current opacity-40"} ${color}`} />
                          <span className={indicators[key] ? color : "text-muted-foreground"}>{label}</span>
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Full screen */}
              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? "Exit full screen" : "Full screen"}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#292f39] bg-[#11151b] text-xs font-bold text-slate-100 shadow-sm shadow-black/40 hover:border-[#3a4350] hover:bg-[#1b2029] transition-colors whitespace-nowrap"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>{isFullscreen ? "Exit full screen" : "Full screen"}</span>
              </button>
            </div>

            {/* The chart */}
            <div className="flex-1" style={{ minHeight: 0 }}>
              <TvChart symbol={symbol} timeframe={timeframe} indicators={indicators} isFullscreen={isFullscreen} activeTrades={openTrades ?? []} />
            </div>
          </motion.div>

          {/* ── Order panel ── */}
          <motion.div
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }}
            className="glass-card rounded-2xl p-4 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm">Order Entry</h3>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${isDemo ? "bg-amber-500/15 text-amber-400 border-amber-500/20" : "bg-emerald-500/15 text-emerald-400 border-emerald-500/20"}`}>
                {isDemo ? "DEMO" : "REAL"}
              </span>
            </div>

            {/* Buy / Sell */}
            <div className="grid grid-cols-2 gap-1.5 bg-background/50 rounded-xl p-1">
              <button onClick={() => setDirection("buy")}
                className={`flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-sm font-bold transition-all ${direction === "buy" ? "bg-green-500 text-white shadow-lg shadow-green-500/20" : "text-muted-foreground hover:text-foreground"}`}
              ><TrendingUp className="w-4 h-4" /> BUY</button>
              <button onClick={() => setDirection("sell")}
                className={`flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-sm font-bold transition-all ${direction === "sell" ? "bg-red-500 text-white shadow-lg shadow-red-500/20" : "text-muted-foreground hover:text-foreground"}`}
              ><TrendingDown className="w-4 h-4" /> SELL</button>
            </div>

            {/* Bid / Ask live */}
            {currentPrice && (
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-red-500/5 border border-red-500/15 rounded-xl p-2.5 text-center">
                  <p className="text-[10px] text-muted-foreground mb-0.5 uppercase tracking-wide">Bid</p>
                  <p className="font-mono font-bold text-red-400 text-sm">{fmt(currentPrice.bid, decimals)}</p>
                </div>
                <div className="bg-green-500/5 border border-green-500/15 rounded-xl p-2.5 text-center">
                  <p className="text-[10px] text-muted-foreground mb-0.5 uppercase tracking-wide">Ask</p>
                  <p className="font-mono font-bold text-green-400 text-sm">{fmt(currentPrice.ask, decimals)}</p>
                </div>
              </div>
            )}

            {/* Lot size */}
           {/* Stake Amount */}
<div className="space-y-1">
  <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
    Stake Amount (USD)
  </label>

  <Input
    type="number"
    value={amount}
    onChange={(e) => setAmount(e.target.value)}
    className="font-mono text-base h-10 bg-background/60"
    min="1"
  />

  <div className="grid grid-cols-4 gap-1">
    {[10, 20, 50, 100].map((a) => (
      <button
        key={a}
        onClick={() => setAmount(String(a))}
        className={`py-1 text-xs rounded-lg border transition-colors ${
          amount === String(a)
            ? "border-primary/60 text-primary bg-primary/10"
            : "border-border hover:border-primary/40"
        }`}
      >
        ${a}
      </button>
    ))}
  </div>
</div>

            {/* Amount */}
            {/* Trade Duration */}
<div className="space-y-1">
  <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
    Trade Duration
  </label>

  <select
    value={tradeDuration}
    onChange={(e) => setTradeDuration(e.target.value)}
    className="w-full h-10 rounded-lg border border-border bg-background/60 px-3 text-sm"
  >
    <option value="5">5 Seconds</option>
    <option value="10">10 Seconds</option>
    <option value="15">15 Seconds</option>
    <option value="30">30 Seconds</option>
    <option value="60">1 Minute</option>
    <option value="180">3 Minutes</option>
    <option value="300">5 Minutes</option>
    <option value="900">15 Minutes</option>
    <option value="1800">30 Minutes</option>
    <option value="3600">1 Hour</option>
  </select>
</div>

            {/* SL / TP */}
   {/* Binary Options Info */}
<div className="space-y-3">

  <div className="grid grid-cols-2 gap-2">

    <div className="bg-background/50 rounded-xl p-3 text-center border border-border">
      <p className="text-[10px] uppercase text-muted-foreground">
        Expiry
      </p>
      <p className="font-bold text-lg">
        {tradeDuration}s
      </p>
    </div>

    <div className="bg-background/50 rounded-xl p-3 text-center border border-border">
      <p className="text-[10px] uppercase text-muted-foreground">
        Expected Payout
      </p>
      <p className="font-bold text-green-400 text-lg">
        ${(Number(amount) * 1.95).toFixed(2)}
      </p>
    </div>

  </div>

  <div className="bg-background/40 rounded-xl p-3 border border-border">
    <div className="flex justify-between text-sm">
      <span className="text-muted-foreground">Investment</span>
      <span>${Number(amount).toFixed(2)}</span>
    </div>

    <div className="flex justify-between text-sm mt-2">
      <span className="text-muted-foreground">Profit (95%)</span>
      <span className="text-green-400">
        +${(Number(amount) * 0.95).toFixed(2)}
      </span>
    </div>

    <div className="flex justify-between text-sm mt-2">
      <span className="text-muted-foreground">Total Return</span>
      <span className="font-bold">
        ${(Number(amount) * 1.95).toFixed(2)}
      </span>
    </div>
  </div>

</div>
            {/* Market info */}
            <div className="bg-background/40 rounded-xl px-3 py-2 space-y-1.5 text-xs">
              {[
  ["Stake", `$${Number(amount).toFixed(2)}`],
  ["Payout (95%)", `$${(Number(amount) * 0.95).toFixed(2)}`],
  ["Trade Duration", `${tradeDuration}s`],
].map(([k, v]) => (
  <div key={k} className="flex justify-between">
    <span className="text-muted-foreground">{k}</span>
    <span className="font-mono">{v}</span>
  </div>
))}
              <div className="flex justify-between border-t border-border/40 pt-1.5">
                <span className="text-muted-foreground">Balance</span>
                <span className="font-mono font-semibold">{fmtKes(balance)} USD</span>
              </div>
              </div>

            {/* Execute button */}
            <Button
              onClick={handleOpen}
              disabled={createTrade.isPending}
              className={`w-full h-11 font-bold text-sm ${direction === "buy" ? "bg-green-500 hover:bg-green-600" : "bg-red-500 hover:bg-red-600"} text-white shadow-lg`}
            >
              {createTrade.isPending
    ? "Opening..."
    : `${direction === "buy" ? "UP" : "DOWN"} • Stake $${amount}`}
            </Button>
          </motion.div>
        </div>

        {/* ── Bottom panel: positions / history / analytics ── */}
        <motion.div
          initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}
          className="glass-card rounded-2xl p-4"
        >
          {/* Tab bar */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-1">
              {([
                { key: "positions" as const,  label: "Open Positions", icon: Layers,   badge: (openTrades ?? []).length  },
                { key: "history"   as const,  label: "History",        icon: History,  badge: closedTrades.length },
                { key: "analytics" as const,  label: "Analytics",      icon: BarChart3, badge: 0 },
              ] as const).map(({ key, label, icon: Icon, badge }) => (
                <button key={key} onClick={() => setActiveTab(key)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors ${activeTab === key ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-accent"}`}
                >
                  <Icon className="w-4 h-4" />
                  {label}
                  {badge > 0 && (
                    <span className={`ml-0.5 px-1.5 py-0.5 rounded-full text-xs font-bold ${activeTab === key ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground"}`}>{badge}</span>
                  )}
                </button>
              ))}
            </div>
            {activeTab === "positions" && (openTrades ?? []).length > 1 && (
              <Button size="sm" variant="outline" onClick={handleCloseAll} className="h-7 text-xs border-destructive/30 text-destructive hover:bg-destructive/10">
                Close All
              </Button>
            )}
          </div>

          {/* Open Positions */}
          {activeTab === "positions" && (
            (openTrades ?? []).length > 0 ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border/30">
                      {["Symbol","Direction","Stake","Entry","Time Left","Potential Payout",""].map((h, i) => (
                        <TableHead key={i} className={`text-xs ${i >= 8 ? "text-right" : ""} ${h === "SL" ? "text-red-400" : h === "TP" ? "text-green-400" : ""}`}>{h}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(openTrades as any[]).map((trade) => {
                      const cp    = prices?.find((p: any) => p.symbol === trade.symbol);
                      const entry = n(trade.entryPrice);
                      const amt   = n(trade.amount);
                      const cur   = cp ? (trade.direction === "buy" ? n(cp.bid) : n(cp.ask)) : null;
                      const floatPL = n(trade.profitLoss ?? 0);

                      return (
                        <TableRow key={trade.id} className="border-border/20 hover:bg-accent/20 transition-colors">
                          <TableCell className="font-bold text-sm" style={{ color: SYMBOL_COLORS[trade.symbol] }}>{trade.symbol}</TableCell>
                          <TableCell>
                            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${trade.direction === "buy" ? "bg-green-500/10 text-green-400" : "bg-red-500/10 text-red-400"}`}>
                              {(trade.direction ?? "buy").toUpperCase()}
                            </span>
                          </TableCell>
                          
                         <TableCell className="font-mono text-xs">
  {`$${n(amt).toFixed(2)} USD`}
</TableCell>
                          <TableCell className="font-mono text-xs">{fmt(trade.entryPrice, dp(trade.symbol))}</TableCell>
                         
                        <TableCell className="font-mono text-sm">
  {timeLeft[trade.id] ?? "--"}s
</TableCell>
                         
                      
                          <TableCell className="text-right">
                            <Button size="sm" variant="outline" onClick={() => handleClose(trade.id)} disabled={closeTrade.isPending}
                              className="h-6 text-xs gap-1 border-border hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30"
                            ><X className="w-3 h-3" /> Close</Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="text-center py-10 text-muted-foreground text-sm">
                <Layers className="w-8 h-8 mx-auto mb-2 opacity-30" />
                No open positions. Use the order panel to open a trade.
              </div>
            )
          )}

          {/* History */}
          {activeTab === "history" && (
            (closedTrades as any[]).length > 0 ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border/30">
                      {["Date","Symbol","Dir","Amount","Entry","Close","P/L"].map((h, i) => (
                        <TableHead key={i} className={`text-xs ${i === 6 ? "text-right" : ""}`}>{h}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(closedTrades as any[]).map((trade) => {
                      const pl = trade.profitLoss != null ? n(trade.profitLoss) : null;
                      return (
                        <TableRow key={trade.id} className="border-border/20 hover:bg-accent/20 transition-colors">
                          <TableCell className="text-xs text-muted-foreground whitespace-nowrap">{format(new Date(trade.createdAt), "MM/dd HH:mm")}</TableCell>
                          <TableCell className="font-bold text-xs" style={{ color: SYMBOL_COLORS[trade.symbol] }}>{trade.symbol}</TableCell>
                          <TableCell>
                            <span className={`text-xs font-bold px-1.5 py-0.5 rounded-full ${trade.direction === "buy" ? "bg-green-500/10 text-green-400" : "bg-red-500/10 text-red-400"}`}>
                              {(trade.direction ?? "buy").toUpperCase()}
                            </span>
                          </TableCell>
                          <TableCell className="font-mono text-xs">
  ${n(trade.amount).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} USD
</TableCell>
                          <TableCell className="font-mono text-xs">{fmt(trade.entryPrice, dp(trade.symbol))}</TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground">{trade.closePrice != null ? fmt(trade.closePrice, dp(trade.symbol)) : "—"}</TableCell>
                          <TableCell className="text-right font-mono font-bold text-sm">
                            {pl != null ? (
                              <span className={pl >= 0 ? "text-green-400" : "text-red-400"}>
                                {pl >= 0 ? "+" : ""}
${n(pl).toLocaleString("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})} USD
                              </span>
                            ) : "—"}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="text-center py-10 text-muted-foreground text-sm">
                <History className="w-8 h-8 mx-auto mb-2 opacity-30" />
                No closed trades yet.
              </div>
            )
          )}

          {/* Analytics */}
          {activeTab === "analytics" && (
            <PnlAnalytics trades={closedTrades as any[]} />
          )}
        </motion.div>
      </div>

      {/* Compact floating manual-trade monitor. Uses live quotes and directional price movement;
          binary-trade cash P/L is only finalized by the existing settlement engine at expiry. */}
      <div className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-[150] flex justify-center px-3">
        <AnimatePresence initial={false}>
          {(openTrades ?? []).length > 0 && (
            <motion.div
              key="active-manual-trade-popups"
              initial={{ opacity: 0, y: -12, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.985 }}
              transition={{ duration: 0.18 }}
              role="status"
              aria-live="polite"
              className="w-full max-w-[480px] overflow-hidden rounded-xl border border-slate-500/40 bg-[#080d15]/[0.98] shadow-[0_12px_38px_rgba(0,0,0,0.62)] ring-1 ring-white/[0.06] backdrop-blur-2xl"
            >
              {(openTrades as any[]).slice(0, 4).map((trade: any) => {
                const seconds = timeLeft[trade.id] ?? Math.max(
                  0,
                  Math.ceil(((trade.expiryTime ? new Date(trade.expiryTime).getTime() : new Date(trade.createdAt).getTime() + Number(trade.duration || 0) * 1000) - Date.now()) / 1000)
                );
                const durationSeconds = Math.max(1, Number(trade.duration || 1));
                const progress = Math.min(100, Math.max(0, ((durationSeconds - seconds) / durationSeconds) * 100));
                const isBuy = trade.direction === "buy";
                const quote = prices?.find((price: any) => price.symbol === trade.symbol);
                const livePrice = quote
                  ? (isBuy ? n(quote.bid) : n(quote.ask))
                  : null;
                const entryPrice = n(trade.entryPrice);
                const liveMove = livePrice == null
                  ? null
                  : (isBuy ? livePrice - entryPrice : entryPrice - livePrice);
                const moveFavourable = liveMove !== null && liveMove > 0;
                const moveUnfavourable = liveMove !== null && liveMove < 0;
                const moveColor = moveFavourable
                  ? "text-emerald-400"
                  : moveUnfavourable ? "text-rose-400" : "text-slate-300";
                return (
                  <div key={trade.id} className="border-b border-white/[0.06] px-3.5 py-3 last:border-b-0">
                    <div className="flex items-center gap-2">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-[11px] font-black text-emerald-300">✓</span>
                      <span className="text-[13px] font-extrabold tracking-tight text-white">Trade opened</span>
                      <span className="text-[11px] font-semibold text-slate-300">{trade.symbol} · ${n(trade.amount).toFixed(2)}</span>
                      <span className={`ml-auto rounded-md px-2 py-1 text-[10px] font-extrabold tracking-wide ${isBuy ? "bg-emerald-500/15 text-emerald-400" : "bg-rose-500/15 text-rose-400"}`}>
                        {isBuy ? "BUY" : "SELL"}
                      </span>
                    </div>
                    <div className="mt-2.5 grid grid-cols-3 gap-3">
                      <div className="min-w-0">
                        <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-400">Entry</p>
                        <p className="truncate font-mono text-[12px] font-bold tabular-nums text-white">{fmt(entryPrice, dp(trade.symbol))}</p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-[8px] font-semibold uppercase tracking-[0.12em] text-slate-500">Live price</p>
                        <p className="truncate font-mono text-[12px] font-bold tabular-nums text-white">{livePrice == null ? "—" : fmt(livePrice, dp(trade.symbol))}</p>
                      </div>
                      <div className="min-w-0 text-right">
                        <p className="text-[8px] font-semibold uppercase tracking-[0.12em] text-slate-500">Live move</p>
                        <p className={`truncate font-mono text-[12px] font-extrabold tabular-nums ${moveColor}`}>
                          {liveMove == null ? "—" : `${liveMove > 0 ? "+" : ""}${fmt(liveMove, dp(trade.symbol))}`}
                        </p>
                      </div>
                    </div>
                    <div className="mt-2.5 flex items-center gap-2.5">
                      <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-white/10">
                        <motion.div
                          className={`h-full rounded-full ${isBuy ? "bg-emerald-500" : "bg-rose-500"}`}
                          animate={{ width: `${progress}%` }}
                          transition={{ duration: 0.3, ease: "linear" }}
                        />
                      </div>
                      <span className="shrink-0 font-mono text-[11px] font-extrabold tabular-nums text-white">{seconds}s</span>
                      <span className={`shrink-0 text-[9px] font-extrabold uppercase tracking-wide ${moveColor}`}>
                        {liveMove == null ? "Waiting" : moveFavourable ? "In favour" : moveUnfavourable ? "Against" : "At entry"}
                      </span>
                    </div>
                  </div>
                );
              })}
              {(openTrades as any[]).length > 4 && (
                <p className="px-3 py-1.5 text-center text-[10px] text-slate-400">+ {(openTrades as any[]).length - 4} more active trades</p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
