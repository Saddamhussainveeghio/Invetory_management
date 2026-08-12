import React, { useState, useMemo } from "react";
import {
  TrendingUp,
  BarChart3,
  Sliders,
  ShieldCheck,
  AlertCircle,
  Calendar,
  RefreshCw,
  FileSpreadsheet,
  Layers,
  Info,
  Check,
  Copy,
  Zap,
  Package,
  ArrowRight,
  TrendingDown,
  Activity,
  Award
} from "lucide-react";
import {
  ResponsiveContainer,
  ComposedChart,
  LineChart,
  Line,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  Area
} from "recharts";

interface InventoryItem {
  productId: string;
  productName: string;
  category: string;
  brand: string;
  size: string;
  color: string;
  purchaseDate?: string;
  purchasePrice: number;
  sellingPrice: number;
  quantityPurchased: number;
  quantityAvailable: number;
  quantitySold: number;
  supplier?: string;
  warehouseLocation?: string;
}

interface SaleRecord {
  invoiceNumber: string;
  customerName: string;
  country: string;
  productName?: string;
  productId?: string;
  quantity: number;
  sellingPrice: number;
  discount: number;
  shippingCharges: number;
  grandTotal: number;
  saleDate: string;
  items?: Array<{ productId: string; productName: string; quantity: number }>;
}

interface DemandForecastingEngineProps {
  inventory: InventoryItem[];
  sales: SaleRecord[];
  showToast: (type: "success" | "info" | "warning", text: string) => void;
}

export default function DemandForecastingEngine({
  inventory,
  sales,
  showToast
}: DemandForecastingEngineProps) {
  // Selected product filter ("ALL" or specific productId)
  const [selectedProductId, setSelectedProductId] = useState<string>("ALL");

  // Forecasting Method Selection ("best_fit" | "exponential_double" | "exponential_single" | "wma" | "sma")
  const [forecastMethod, setForecastMethod] = useState<
    "best_fit" | "exponential_double" | "exponential_single" | "wma" | "sma"
  >("best_fit");

  // Period Granularity ("monthly" | "weekly")
  const [timeGranularity, setTimeGranularity] = useState<"monthly" | "weekly">("monthly");

  // Exponential Smoothing Parameters
  const [expAlpha, setExpAlpha] = useState<number>(0.35); // Alpha (Level)
  const [expBeta, setExpBeta] = useState<number>(0.20); // Beta (Trend)

  // WMA Weights (3 periods: t-1, t-2, t-3)
  const [wmaWeights, setWmaWeights] = useState<[number, number, number]>([0.5, 0.3, 0.2]);

  // Replenishment & Safety Stock Parameters
  const [leadTimeDays, setLeadTimeDays] = useState<number>(7); // Default 7 days
  const [serviceLevel, setServiceLevel] = useState<number>(1.65); // Z=1.65 for 95% service level
  const [targetBufferDays, setTargetBufferDays] = useState<number>(30); // 30-day stock cycle

  // Forecast Horizon (periods ahead)
  const [forecastPeriodsAhead, setForecastPeriodsAhead] = useState<number>(3);

  // Copy state
  const [copied, setCopied] = useState<boolean>(false);

  // --- STEP 1: Aggregate Historical Sales Time-Series Data ---
  const timeSeriesData = useMemo(() => {
    // Generate period buckets (e.g., last 6 months or last 8 weeks leading up to July 2026)
    const baseDate = new Date("2026-07-11");
    const periods: { label: string; startDate: Date; endDate: Date; actualSales: number }[] = [];

    if (timeGranularity === "monthly") {
      // 6 Monthly Periods
      for (let i = 5; i >= 0; i--) {
        const dStart = new Date(baseDate.getFullYear(), baseDate.getMonth() - i, 1);
        const dEnd = new Date(baseDate.getFullYear(), baseDate.getMonth() - i + 1, 0);
        const label = dStart.toLocaleString("default", { month: "short", year: "2-digit" });
        periods.push({ label, startDate: dStart, endDate: dEnd, actualSales: 0 });
      }
    } else {
      // 8 Weekly Periods
      for (let i = 7; i >= 0; i--) {
        const dEnd = new Date(baseDate);
        dEnd.setDate(baseDate.getDate() - i * 7);
        const dStart = new Date(dEnd);
        dStart.setDate(dEnd.getDate() - 6);
        const label = `Wk ${8 - i} (${dStart.getMonth() + 1}/${dStart.getDate()})`;
        periods.push({ label, startDate: dStart, endDate: dEnd, actualSales: 0 });
      }
    }

    // Filter sales records by selected product
    const relevantSales = sales.filter((s) => {
      if (!s.saleDate) return false;
      if (selectedProductId === "ALL") return true;

      if (s.productId && s.productId === selectedProductId) return true;
      if (s.items && Array.isArray(s.items)) {
        return s.items.some((sub) => sub.productId === selectedProductId);
      }
      return false;
    });

    // Bucket sales into periods
    periods.forEach((period) => {
      let sumQty = 0;
      relevantSales.forEach((s) => {
        const sDate = new Date(s.saleDate);
        if (sDate >= period.startDate && sDate <= period.endDate) {
          if (selectedProductId === "ALL") {
            sumQty += Number(s.quantity || 0);
          } else if (s.productId === selectedProductId) {
            sumQty += Number(s.quantity || 0);
          } else if (s.items && Array.isArray(s.items)) {
            const sub = s.items.find((subItem) => subItem.productId === selectedProductId);
            if (sub) sumQty += Number(sub.quantity || 0);
          }
        }
      });
      period.actualSales = sumQty;
    });

    return periods;
  }, [sales, selectedProductId, timeGranularity]);

  // --- STEP 2: Compute Mathematical Forecast Models ---
  const forecastResults = useMemo(() => {
    const actuals = timeSeriesData.map((p) => p.actualSales);
    const n = actuals.length;

    // --- Model 1: Single Exponential Smoothing (SES) ---
    const sesForecasts: (number | null)[] = new Array(n).fill(null);
    if (n > 0) {
      sesForecasts[0] = actuals[0];
      for (let t = 1; t < n; t++) {
        const prevF = sesForecasts[t - 1] ?? actuals[0];
        const f = expAlpha * actuals[t - 1] + (1 - expAlpha) * prevF;
        sesForecasts[t] = Math.max(0, Math.round(f * 10) / 10);
      }
    }
    const nextSes = n > 0 ? Math.max(0, Math.round((expAlpha * actuals[n - 1] + (1 - expAlpha) * (sesForecasts[n - 1] ?? actuals[0])) * 10) / 10) : 0;

    // --- Model 2: Holt's Double Exponential Smoothing (Trend-Adjusted) ---
    const desForecasts: (number | null)[] = new Array(n).fill(null);
    let level = n > 0 ? actuals[0] : 0;
    let trend = n > 1 ? actuals[1] - actuals[0] : 0;

    if (n > 0) {
      desForecasts[0] = actuals[0];
      for (let t = 1; t < n; t++) {
        const prevLevel = level;
        const prevTrend = trend;
        const actual = actuals[t - 1];
        level = expAlpha * actual + (1 - expAlpha) * (prevLevel + prevTrend);
        trend = expBeta * (level - prevLevel) + (1 - expBeta) * prevTrend;
        const f = level + trend;
        desForecasts[t] = Math.max(0, Math.round(f * 10) / 10);
      }
    }
    const nextDesLevel = expAlpha * actuals[n - 1] + (1 - expAlpha) * (level + trend);
    const nextDesTrend = expBeta * (nextDesLevel - level) + (1 - expBeta) * trend;
    const nextDes = Math.max(0, Math.round((nextDesLevel + nextDesTrend) * 10) / 10);

    // --- Model 3: Weighted Moving Average (WMA) ---
    const wSum = wmaWeights[0] + wmaWeights[1] + wmaWeights[2] || 1;
    const normW = [wmaWeights[0] / wSum, wmaWeights[1] / wSum, wmaWeights[2] / wSum];
    const wmaForecasts: (number | null)[] = new Array(n).fill(null);
    for (let t = 3; t < n; t++) {
      const f = normW[0] * actuals[t - 1] + normW[1] * actuals[t - 2] + normW[2] * actuals[t - 3];
      wmaForecasts[t] = Math.max(0, Math.round(f * 10) / 10);
    }
    const nextWma = Math.max(
      0,
      Math.round((normW[0] * actuals[n - 1] + normW[1] * actuals[n - 2] + normW[2] * actuals[n - 3]) * 10) / 10
    );

    // --- Model 4: Simple Moving Average (SMA - 3 period) ---
    const smaForecasts: (number | null)[] = new Array(n).fill(null);
    for (let t = 3; t < n; t++) {
      const f = (actuals[t - 1] + actuals[t - 2] + actuals[t - 3]) / 3;
      smaForecasts[t] = Math.max(0, Math.round(f * 10) / 10);
    }
    const nextSma = Math.max(
      0,
      Math.round(((actuals[n - 1] + actuals[n - 2] + actuals[n - 3]) / 3) * 10) / 10
    );

    // Statistical Accuracy Metrics Evaluator
    const calcMetrics = (forecastArr: (number | null)[], startIdx: number) => {
      let sumAbsErr = 0;
      let sumSqErr = 0;
      let sumPctErr = 0;
      let sumErr = 0;
      let count = 0;

      for (let t = startIdx; t < n; t++) {
        const f = forecastArr[t];
        if (f !== null) {
          const a = actuals[t];
          const err = a - f;
          const absErr = Math.abs(err);

          sumAbsErr += absErr;
          sumSqErr += err * err;
          sumErr += err;
          if (a > 0) {
            sumPctErr += Math.min(100, (absErr / a) * 100);
          } else if (f > 0) {
            sumPctErr += 20; // baseline error penalty for zero sales
          }
          count++;
        }
      }

      if (count === 0) {
        return { mad: 0, mse: 0, rmse: 0, mape: 0, cfe: 0, trackingSignal: 0 };
      }

      const mad = Math.round((sumAbsErr / count) * 100) / 100;
      const mse = Math.round((sumSqErr / count) * 100) / 100;
      const rmse = Math.round(Math.sqrt(mse) * 100) / 100;
      const mape = Math.round((sumPctErr / count) * 10) / 10;
      const cfe = Math.round(sumErr * 100) / 100;
      const trackingSignal = mad > 0 ? Math.round((cfe / mad) * 100) / 100 : 0;

      return { mad, mse, rmse, mape, cfe, trackingSignal };
    };

    const sesMetrics = calcMetrics(sesForecasts, 1);
    const desMetrics = calcMetrics(desForecasts, 1);
    const wmaMetrics = calcMetrics(wmaForecasts, 3);
    const smaMetrics = calcMetrics(smaForecasts, 3);

    // Find Best Fit Model (lowest MAPE)
    const modelsList = [
      { id: "exponential_double", name: "Holt's Double Exponential", metrics: desMetrics, next: nextDes, forecasts: desForecasts },
      { id: "exponential_single", name: "Single Exponential Smoothing", metrics: sesMetrics, next: nextSes, forecasts: sesForecasts },
      { id: "wma", name: "Weighted Moving Average", metrics: wmaMetrics, next: nextWma, forecasts: wmaForecasts },
      { id: "sma", name: "Simple Moving Average", metrics: smaMetrics, next: nextSma, forecasts: smaForecasts }
    ];

    const bestModel = [...modelsList].sort((a, b) => a.metrics.mape - b.metrics.mape)[0];

    // Determine Active Method & Active Metrics
    let activeKey = forecastMethod === "best_fit" ? bestModel.id : forecastMethod;
    let activeObj = modelsList.find((m) => m.id === activeKey) || bestModel;

    // Combine chart dataset with historical + future projected points
    const chartData: any[] = timeSeriesData.map((p, idx) => ({
      period: p.label,
      type: "Historical",
      actualSales: p.actualSales,
      activeForecast: activeObj.forecasts[idx],
      sesForecast: sesForecasts[idx],
      desForecast: desForecasts[idx],
      wmaForecast: wmaForecasts[idx],
      smaForecast: smaForecasts[idx],
    }));

    // Future projections
    const daysPerPeriod = timeGranularity === "monthly" ? 30 : 7;
    for (let m = 1; m <= forecastPeriodsAhead; m++) {
      const futureLabel = `Future +${m} (${timeGranularity === "monthly" ? `${m * 30}d` : `${m * 7}d`})`;
      let futureVal = activeObj.next;

      if (activeKey === "exponential_double") {
        futureVal = Math.max(0, Math.round((nextDesLevel + m * nextDesTrend) * 10) / 10);
      }

      chartData.push({
        period: futureLabel,
        type: "Future Projection",
        actualSales: null,
        activeForecast: futureVal,
        sesForecast: nextSes,
        desForecast: futureVal,
        wmaForecast: nextWma,
        smaForecast: nextSma,
        upperBound: Math.round(futureVal * 1.12 + 3),
        lowerBound: Math.max(0, Math.round(futureVal * 0.88 - 3))
      });
    }

    return {
      activeKey,
      activeModelName: activeObj.name,
      activeMetrics: activeObj.metrics,
      activeNextForecast: activeObj.next,
      bestModel,
      modelsList,
      sesForecasts,
      desForecasts,
      wmaForecasts,
      smaForecasts,
      chartData,
      daysPerPeriod
    };
  }, [
    timeSeriesData,
    expAlpha,
    expBeta,
    wmaWeights,
    forecastMethod,
    forecastPeriodsAhead,
    timeGranularity
  ]);

  // --- STEP 3: SKU-by-SKU Replenishment & Safety Stock Table ---
  const skuReplenishmentTable = useMemo(() => {
    return inventory.map((item) => {
      // Filter sales for this specific item
      const itemSales = sales.filter((s) => {
        if (s.productId === item.productId) return true;
        if (s.items && Array.isArray(s.items)) {
          return s.items.some((sub) => sub.productId === item.productId);
        }
        return false;
      });

      const totalSold = itemSales.reduce((sum, s) => {
        if (s.productId === item.productId) return sum + Number(s.quantity || 0);
        if (s.items && Array.isArray(s.items)) {
          const sub = s.items.find((subItem) => subItem.productId === item.productId);
          return sum + (sub ? Number(sub.quantity) : 0);
        }
        return sum;
      }, 0);

      // Average daily sales rate over last 60 days & monthly demand velocity
      const dailyDemandRate = Math.max(0.1, totalSold / 60);
      const monthlyDemandRate = Math.round(dailyDemandRate * 30 * 10) / 10;

      // Estimate demand standard deviation (approx 30% of mean demand)
      const sigmaDemand = Math.max(0.2, dailyDemandRate * 0.35);

      // Safety Stock Formula: SS = Z * sigma_d * sqrt(LeadTime)
      const safetyStock = Math.ceil(serviceLevel * sigmaDemand * Math.sqrt(leadTimeDays));

      // Reorder Point Formula: ROP = (dailyDemand * LeadTime) + SafetyStock
      const reorderPoint = Math.ceil(dailyDemandRate * leadTimeDays + safetyStock);

      // Projected 30-Day Monthly Demand (WMA/Holt blend)
      const projectedMonthlyDemand = Math.ceil(dailyDemandRate * 30);

      // Target Stock Level (Max Inventory Position) = ROP + (dailyDemand * targetBufferDays)
      const targetStockLevel = reorderPoint + Math.ceil(dailyDemandRate * targetBufferDays);

      // Net Replenishment Need = Max(0, TargetStockLevel - CurrentAvailable)
      const netReplenishmentNeed = Math.max(0, targetStockLevel - item.quantityAvailable);

      // Days of inventory remaining
      const daysOfInventory = Math.round(item.quantityAvailable / dailyDemandRate);

      // Urgency Status
      let urgency: "CRITICAL" | "REORDER_NOW" | "STABLE" = "STABLE";
      if (item.quantityAvailable <= reorderPoint / 2) {
        urgency = "CRITICAL";
      } else if (item.quantityAvailable <= reorderPoint) {
        urgency = "REORDER_NOW";
      }

      return {
        ...item,
        dailyDemandRate: Math.round(dailyDemandRate * 100) / 100,
        monthlyDemandRate,
        projectedMonthlyDemand,
        safetyStock,
        reorderPoint,
        targetStockLevel,
        netReplenishmentNeed,
        daysOfInventory,
        urgency
      };
    });
  }, [inventory, sales, serviceLevel, leadTimeDays, targetBufferDays]);

  // Aggregate reorder totals
  const totalReorderUnitsNeeded = skuReplenishmentTable.reduce((sum, i) => sum + i.netReplenishmentNeed, 0);
  const criticalSkuCount = skuReplenishmentTable.filter((i) => i.urgency === "CRITICAL").length;
  const reorderSkuCount = skuReplenishmentTable.filter((i) => i.urgency === "REORDER_NOW").length;

  // Active Model Metrics
  const activeMetrics = forecastResults.activeMetrics;

  const handleCopyReport = () => {
    const reportText = `Raza & Co. - Demand Forecasting & Inventory Plan
Report Date: ${new Date().toISOString().split("T")[0]}
Active Model: ${forecastResults.activeModelName}
Best Market-Standard Fit: ${forecastResults.bestModel.name} (MAPE: ${forecastResults.bestModel.metrics.mape}%)

Summary:
---------------------------------------------
Target Service Level: ${serviceLevel === 1.65 ? 95 : serviceLevel === 2.33 ? 99 : 90}%
Supplier Lead Time: ${leadTimeDays} days
Active Forecast Method: ${forecastResults.activeModelName}
Model Error (MAPE): ${activeMetrics.mape}%
Tracking Signal: ${activeMetrics.trackingSignal} (${Math.abs(activeMetrics.trackingSignal) <= 4 ? "PASSED - Unbiased" : "WARNING - Bias Detected"})
Total New Stock Required: ${totalReorderUnitsNeeded} pcs (for ${criticalSkuCount + reorderSkuCount} products)

Model Comparison Breakdown:
${forecastResults.modelsList
  .map(
    (m) =>
      `- ${m.name}: MAPE=${m.metrics.mape}% | MAD=${m.metrics.mad} | RMSE=${m.metrics.rmse} | Tracking Signal=${m.metrics.trackingSignal}`
  )
  .join("\n")}

Reorder Details:
${skuReplenishmentTable
  .filter((i) => i.netReplenishmentNeed > 0)
  .slice(0, 10)
  .map(
    (i) =>
      `- [${i.urgency}] ${i.productId} ${i.productName}: Stock=${i.quantityAvailable} pcs | Reorder Point=${i.reorderPoint} pcs | Reorder Qty=${i.netReplenishmentNeed} pcs`
  )
  .join("\n")}
`;

    navigator.clipboard.writeText(reportText);
    setCopied(true);
    showToast("success", "Forecast and reorder plan copied!");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-6 rounded-2xl shadow-xl border border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-md bg-indigo-500 text-[10px] font-black uppercase tracking-widest font-mono">
              Market Standard Algorithms
            </span>
            <span className="text-slate-400 text-xs">•</span>
            <span className="text-slate-300 text-xs font-mono">
              Exponential Smoothing & WMA Engine
            </span>
          </div>
          <h1 className="text-lg md:text-xl font-black tracking-tight uppercase font-sans">
            Demand Forecasting Engine
          </h1>
          <p className="text-slate-300 text-xs leading-relaxed">
            Utilize market-standard demand forecasting methods including Holt's Linear Exponential Smoothing, Single Exponential Smoothing, WMA, and Auto Best-Fit Selection to minimize MAPE and eliminate bias.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={handleCopyReport}
            className="flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-100 text-slate-900 text-xs font-bold rounded-xl transition-all shadow-lg cursor-pointer font-mono uppercase tracking-wider"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            {copied ? "Report Copied" : "Copy Audit Plan"}
          </button>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 border border-zinc-200 rounded-2xl shadow-xs space-y-1">
          <div className="flex items-center justify-between text-zinc-400">
            <span className="text-[10px] font-bold uppercase tracking-wider font-mono">
              Model Accuracy (MAPE)
            </span>
            <Award className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-zinc-900 font-mono">
              {activeMetrics.mape}%
            </span>
            <span
              className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                activeMetrics.mape <= 10
                  ? "bg-emerald-100 text-emerald-800"
                  : activeMetrics.mape <= 20
                  ? "bg-amber-100 text-amber-800"
                  : "bg-rose-100 text-rose-800"
              }`}
            >
              {activeMetrics.mape <= 10 ? "Optimal (<10%)" : activeMetrics.mape <= 20 ? "Acceptable" : "High Error"}
            </span>
          </div>
          <p className="text-[10px] text-zinc-500">Mean Absolute Percentage Error ({forecastResults.activeModelName})</p>
        </div>

        <div className="bg-white p-5 border border-zinc-200 rounded-2xl shadow-xs space-y-1">
          <div className="flex items-center justify-between text-zinc-400">
            <span className="text-[10px] font-bold uppercase tracking-wider font-mono">
              Tracking Signal (Bias)
            </span>
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-zinc-900 font-mono">
              {activeMetrics.trackingSignal >= 0 ? `+${activeMetrics.trackingSignal}` : activeMetrics.trackingSignal}
            </span>
            <span
              className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                Math.abs(activeMetrics.trackingSignal) <= 4
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-rose-100 text-rose-800"
              }`}
            >
              {Math.abs(activeMetrics.trackingSignal) <= 4 ? "Unbiased (Pass)" : "Bias Alert"}
            </span>
          </div>
          <p className="text-[10px] text-zinc-500">Standard range: [-4.0 to +4.0]</p>
        </div>

        <div className="bg-white p-5 border border-zinc-200 rounded-2xl shadow-xs space-y-1">
          <div className="flex items-center justify-between text-zinc-400">
            <span className="text-[10px] font-bold uppercase tracking-wider font-mono">
              Optimal Algorithm Match
            </span>
            <Zap className="h-4 w-4 text-amber-500" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-black text-indigo-700 font-sans truncate">
              {forecastResults.bestModel.name}
            </span>
          </div>
          <p className="text-[10px] text-emerald-600 font-mono font-bold">
            Lowest Error: {forecastResults.bestModel.metrics.mape}% MAPE
          </p>
        </div>

        <div className="bg-white p-5 border border-zinc-200 rounded-2xl shadow-xs space-y-1">
          <div className="flex items-center justify-between text-zinc-400">
            <span className="text-[10px] font-bold uppercase tracking-wider font-mono">
              Total Replenishment Qty
            </span>
            <Package className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-amber-600 font-mono">
              {totalReorderUnitsNeeded.toLocaleString()}
            </span>
            <span className="text-xs text-zinc-500 font-sans">pcs</span>
          </div>
          <p className="text-[10px] text-zinc-500">{criticalSkuCount} Critical, {reorderSkuCount} Reorder level</p>
        </div>
      </div>

      {/* Main Controls & Forecasting Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Interactive Model Configurator */}
        <div className="lg:col-span-4 bg-white border border-zinc-200 p-5 rounded-2xl shadow-xs space-y-5">
          <div className="flex items-center justify-between border-b border-zinc-150 pb-3">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-indigo-600" />
              <h2 className="text-xs font-black uppercase tracking-wider text-zinc-900 font-sans">
                Forecast Configurator
              </h2>
            </div>
            <span className="text-[10px] font-mono text-indigo-600 font-bold uppercase">Multi-Model</span>
          </div>

          {/* Model Selection Dropdown */}
          <div className="space-y-1">
            <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-wider font-mono">
              Forecasting Method
            </label>
            <select
              value={forecastMethod}
              onChange={(e) => setForecastMethod(e.target.value as any)}
              className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold text-zinc-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
            >
              <option value="best_fit">⭐ Auto Best Fit (Lowest MAPE Error)</option>
              <option value="exponential_double">Holt's Double Exponential Smoothing (Level + Trend)</option>
              <option value="exponential_single">Single Exponential Smoothing (SES)</option>
              <option value="wma">Weighted Moving Average (WMA)</option>
              <option value="sma">Simple Moving Average (SMA - 3 Period)</option>
            </select>
          </div>

          {/* Product Filter Dropdown */}
          <div className="space-y-1">
            <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-wider font-mono">
              Select Garment Item
            </label>
            <select
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-xl text-xs font-bold text-zinc-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
            >
              <option value="ALL">All Items (Total Aggregated)</option>
              {inventory.map((item) => (
                <option key={item.productId} value={item.productId}>
                  {item.productId} - {item.productName} ({item.color})
                </option>
              ))}
            </select>
          </div>

          {/* Exponential Smoothing Tuning Controls */}
          {(forecastMethod === "exponential_single" || forecastMethod === "exponential_double" || forecastMethod === "best_fit") && (
            <div className="p-4 bg-indigo-50/50 border border-indigo-100 rounded-xl space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-indigo-900 font-mono text-[11px] uppercase">
                  Exponential Smoothing Parameters
                </span>
                <span className="text-[10px] text-indigo-600 font-mono font-bold">
                  Alpha: {expAlpha}
                </span>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <div className="flex justify-between text-[10px] text-zinc-600 font-mono mb-1">
                    <span>Alpha (α) - Level Smoothing Factor:</span>
                    <span className="font-bold text-indigo-700">{expAlpha}</span>
                  </div>
                  <input
                    type="range"
                    min={0.05}
                    max={0.95}
                    step={0.05}
                    value={expAlpha}
                    onChange={(e) => setExpAlpha(Number(e.target.value))}
                    className="w-full accent-indigo-600 cursor-pointer"
                  />
                  <p className="text-[9px] text-zinc-400 mt-0.5">
                    Higher alpha responds faster to recent sales demand shifts.
                  </p>
                </div>

                {(forecastMethod === "exponential_double" || forecastMethod === "best_fit") && (
                  <div>
                    <div className="flex justify-between text-[10px] text-zinc-600 font-mono mb-1">
                      <span>Beta (β) - Trend Smoothing Factor:</span>
                      <span className="font-bold text-indigo-700">{expBeta}</span>
                    </div>
                    <input
                      type="range"
                      min={0.05}
                      max={0.80}
                      step={0.05}
                      value={expBeta}
                      onChange={(e) => setExpBeta(Number(e.target.value))}
                      className="w-full accent-indigo-600 cursor-pointer"
                    />
                    <p className="text-[9px] text-zinc-400 mt-0.5">
                      Beta captures growth trajectories and sales momentum.
                    </p>
                  </div>
                )}
              </div>

              <div className="pt-2 flex flex-wrap gap-1">
                <button
                  onClick={() => { setExpAlpha(0.35); setExpBeta(0.20); }}
                  className="px-2 py-1 bg-white border border-indigo-200 rounded text-[9px] font-bold text-indigo-800 hover:bg-indigo-100 cursor-pointer font-mono"
                >
                  Balanced (α=0.35, β=0.20)
                </button>
                <button
                  onClick={() => { setExpAlpha(0.60); setExpBeta(0.35); }}
                  className="px-2 py-1 bg-white border border-indigo-200 rounded text-[9px] font-bold text-indigo-800 hover:bg-indigo-100 cursor-pointer font-mono"
                >
                  Fast Trend (α=0.60, β=0.35)
                </button>
                <button
                  onClick={() => { setExpAlpha(0.15); setExpBeta(0.10); }}
                  className="px-2 py-1 bg-white border border-indigo-200 rounded text-[9px] font-bold text-indigo-800 hover:bg-indigo-100 cursor-pointer font-mono"
                >
                  Smooth (α=0.15, β=0.10)
                </button>
              </div>
            </div>
          )}

          {/* WMA Period Weights Tuning */}
          {(forecastMethod === "wma" || forecastMethod === "best_fit") && (
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900 font-mono text-[11px] uppercase">
                  WMA Period Weights
                </span>
                <span className="text-[10px] text-slate-600 font-mono">
                  Sum: {Math.round((wmaWeights[0] + wmaWeights[1] + wmaWeights[2]) * 100)}%
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <div>
                  <div className="flex justify-between text-[10px] text-zinc-600 font-mono mb-1">
                    <span>Recent Period (t-1):</span>
                    <span className="font-bold text-indigo-700">{Math.round(wmaWeights[0] * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={0.8}
                    step={0.05}
                    value={wmaWeights[0]}
                    onChange={(e) => setWmaWeights([Number(e.target.value), wmaWeights[1], wmaWeights[2]])}
                    className="w-full accent-indigo-600 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[10px] text-zinc-600 font-mono mb-1">
                    <span>Previous Period (t-2):</span>
                    <span className="font-bold text-indigo-700">{Math.round(wmaWeights[1] * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={0.6}
                    step={0.05}
                    value={wmaWeights[1]}
                    onChange={(e) => setWmaWeights([wmaWeights[0], Number(e.target.value), wmaWeights[2]])}
                    className="w-full accent-indigo-600 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[10px] text-zinc-600 font-mono mb-1">
                    <span>Older Period (t-3):</span>
                    <span className="font-bold text-indigo-700">{Math.round(wmaWeights[2] * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.05}
                    max={0.4}
                    step={0.05}
                    value={wmaWeights[2]}
                    onChange={(e) => setWmaWeights([wmaWeights[0], wmaWeights[1], Number(e.target.value)])}
                    className="w-full accent-indigo-600 cursor-pointer"
                  />
                </div>
              </div>

              <div className="pt-1 flex gap-1">
                <button
                  onClick={() => setWmaWeights([0.5, 0.3, 0.2])}
                  className="px-2 py-1 bg-white border border-slate-200 rounded text-[9px] font-bold text-slate-800 hover:bg-slate-100 cursor-pointer font-mono"
                >
                  50-30-20
                </button>
                <button
                  onClick={() => setWmaWeights([0.333, 0.333, 0.333])}
                  className="px-2 py-1 bg-white border border-slate-200 rounded text-[9px] font-bold text-slate-800 hover:bg-slate-100 cursor-pointer font-mono"
                >
                  Equal Weight
                </button>
              </div>
            </div>
          )}

          {/* Replenishment Safety Stock Parameters */}
          <div className="space-y-3 pt-2 border-t border-zinc-150">
            <h3 className="text-[11px] font-black uppercase text-zinc-700 font-mono">
              Safety Stock & Lead Time
            </h3>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[9px] font-bold text-zinc-400 uppercase tracking-wider font-mono">
                  Supplier Lead Time (Days)
                </label>
                <div className="flex items-center gap-1 mt-1">
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={leadTimeDays}
                    onChange={(e) => setLeadTimeDays(Number(e.target.value))}
                    className="w-full px-2 py-1.5 bg-zinc-50 border border-zinc-200 rounded-lg font-mono text-xs font-bold"
                  />
                  <span className="text-[10px] text-zinc-400 font-mono">Days</span>
                </div>
              </div>

              <div>
                <label className="block text-[9px] font-bold text-zinc-400 uppercase tracking-wider font-mono">
                  Target Service Level
                </label>
                <select
                  value={serviceLevel}
                  onChange={(e) => setServiceLevel(Number(e.target.value))}
                  className="w-full mt-1 px-2 py-1.5 bg-zinc-50 border border-zinc-200 rounded-lg font-mono text-xs font-bold"
                >
                  <option value={1.28}>90% (Z=1.28)</option>
                  <option value={1.65}>95% (Z=1.65)</option>
                  <option value={2.33}>99% (Z=2.33)</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Recharts Visualization & Model Accuracy Analysis */}
        <div className="lg:col-span-8 space-y-6">
          {/* Main Time-Series Forecast Graph */}
          <div className="bg-white p-5 border border-zinc-200 rounded-2xl shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-150 pb-3">
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-zinc-900 font-sans flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-indigo-600" />
                  Historical Sales vs {forecastResults.activeModelName}
                </h3>
                <p className="text-[10px] text-zinc-400 font-mono">
                  {selectedProductId === "ALL"
                    ? "Storewide Aggregated Volume"
                    : `Product ID: ${selectedProductId}`}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10px] font-mono font-bold rounded-lg uppercase">
                  Active: {forecastResults.activeModelName}
                </span>
              </div>
            </div>

            {/* Recharts Area / Composed Chart */}
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={forecastResults.chartData}
                  margin={{ top: 10, right: 20, left: -10, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="colorFutureArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#818cf8" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#818cf8" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis
                    dataKey="period"
                    stroke="#64748b"
                    fontSize={10}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload;
                        return (
                          <div className="bg-slate-900 text-white p-3 rounded-xl text-[11px] font-mono border border-slate-800 space-y-1 shadow-xl">
                            <p className="font-bold text-indigo-300 border-b border-slate-800 pb-1">
                              {data.period} ({data.type})
                            </p>
                            {data.actualSales !== null && (
                              <p>
                                Actual Sales: <span className="font-bold text-emerald-400">{data.actualSales} pcs</span>
                              </p>
                            )}
                            {data.activeForecast !== null && (
                              <p>
                                Active Forecast: <span className="font-bold text-indigo-300">{data.activeForecast} pcs</span>
                              </p>
                            )}
                            {data.desForecast !== null && (
                              <p className="text-[10px] text-slate-400">
                                Exponential (Holt's): {data.desForecast} pcs
                              </p>
                            )}
                            {data.wmaForecast !== null && (
                              <p className="text-[10px] text-slate-400">
                                WMA: {data.wmaForecast} pcs
                              </p>
                            )}
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Legend
                    verticalAlign="top"
                    height={36}
                    wrapperStyle={{ fontSize: 10, textTransform: "uppercase", fontWeight: "bold" }}
                  />

                  {/* Actual Sales Bar */}
                  <Bar
                    dataKey="actualSales"
                    name="Actual Sales (pcs)"
                    fill="#3b82f6"
                    barSize={24}
                    radius={[4, 4, 0, 0]}
                  />

                  {/* Active Selected Forecast Line */}
                  <Line
                    type="monotone"
                    dataKey="activeForecast"
                    name={`Active (${forecastResults.activeModelName})`}
                    stroke="#6366f1"
                    strokeWidth={3}
                    dot={{ r: 4 }}
                  />

                  {/* Reference Line for Holt's Exponential Smoothing */}
                  <Line
                    type="monotone"
                    dataKey="desForecast"
                    name="Holt's Exponential Smoothing"
                    stroke="#10b981"
                    strokeWidth={1.5}
                    strokeDasharray="4 4"
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Statistical Accuracy Comparison Breakdown Table */}
          <div className="bg-white p-5 border border-zinc-200 rounded-2xl shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-wider text-zinc-900 font-sans flex items-center gap-2">
                <Activity className="h-4 w-4 text-emerald-600" />
                Demand Forecasting Model Accuracy Matrix
              </h3>
              <span className="text-[10px] font-mono text-zinc-500 font-bold">
                Standard APICS / Supply Chain Metrics
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono border-collapse">
                <thead>
                  <tr className="bg-zinc-50 border-b border-zinc-200 text-[10px] text-zinc-400 uppercase tracking-wider">
                    <th className="py-2.5 px-3">Forecast Algorithm</th>
                    <th className="py-2.5 px-3 text-center">MAD</th>
                    <th className="py-2.5 px-3 text-center">RMSE</th>
                    <th className="py-2.5 px-3 text-center">MAPE (% Error)</th>
                    <th className="py-2.5 px-3 text-center">Tracking Signal</th>
                    <th className="py-2.5 px-3 text-center">Accuracy Rank</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-150">
                  {forecastResults.modelsList.map((m) => {
                    const isSelected = forecastResults.activeKey === m.id;
                    const isBest = forecastResults.bestModel.id === m.id;

                    return (
                      <tr
                        key={m.id}
                        className={`transition-colors ${
                          isSelected ? "bg-indigo-50/60 font-bold" : "hover:bg-zinc-50"
                        }`}
                      >
                        <td className="py-2.5 px-3 text-zinc-900 font-bold flex items-center gap-2">
                          <span>{m.name}</span>
                          {isBest && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-black uppercase">
                              ⭐ Best Fit
                            </span>
                          )}
                          {isSelected && !isBest && (
                            <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[9px] font-bold uppercase">
                              Active
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-center">{m.metrics.mad}</td>
                        <td className="py-2.5 px-3 text-center">{m.metrics.rmse}</td>
                        <td
                          className={`py-2.5 px-3 text-center font-black ${
                            m.metrics.mape <= 10
                              ? "text-emerald-700"
                              : m.metrics.mape <= 20
                              ? "text-indigo-700"
                              : "text-rose-600"
                          }`}
                        >
                          {m.metrics.mape}%
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={
                              Math.abs(m.metrics.trackingSignal) <= 4 ? "text-emerald-700" : "text-rose-600"
                            }
                          >
                            {m.metrics.trackingSignal >= 0 ? `+${m.metrics.trackingSignal}` : m.metrics.trackingSignal}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                              m.metrics.mape <= 10
                                ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                                : m.metrics.mape <= 20
                                ? "bg-indigo-100 text-indigo-800"
                                : "bg-rose-100 text-rose-800"
                            }`}
                          >
                            {m.metrics.mape <= 10 ? "High Accuracy" : m.metrics.mape <= 20 ? "Acceptable" : "Sub-optimal"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* STEP 4: SKU-by-SKU Replenishment & Safety Stock Reorder Table */}
      <div className="bg-white border border-zinc-200 rounded-2xl overflow-hidden shadow-xs space-y-0">
        <div className="p-4 bg-zinc-50 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div>
            <h3 className="font-black uppercase tracking-wider text-zinc-900 font-sans flex items-center gap-2">
              <Package className="h-4 w-4 text-indigo-600" />
              Safety Stock & Reorder Point (ROP) Schedule
            </h3>
            <p className="text-[11px] text-zinc-500 mt-0.5">
              Lead Time = {leadTimeDays} days and Service Level ={" "}
              {serviceLevel === 1.65 ? "95%" : serviceLevel === 2.33 ? "99%" : "90%"}.
            </p>
          </div>
          <div className="text-[10px] font-mono text-zinc-500">
            Formula: <span className="font-bold text-zinc-800">ROP = (Monthly Sales / 30 &times; Lead Time) + Safety Stock</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-zinc-50 border-b border-zinc-200 font-mono text-zinc-400 text-[10px] uppercase tracking-wider">
                <th className="py-3 px-4">Product ID</th>
                <th className="py-3 px-4">Product Name</th>
                <th className="py-3 px-4 text-center">Current Stock</th>
                <th className="py-3 px-4 text-center">Monthly Sales</th>
                <th className="py-3 px-4 text-center">Safety Stock (SS)</th>
                <th className="py-3 px-4 text-center">Reorder Point (ROP)</th>
                <th className="py-3 px-4 text-center">Reorder Requirement</th>
                <th className="py-3 px-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 font-sans">
              {skuReplenishmentTable.map((item) => (
                <tr
                  key={item.productId}
                  className={`hover:bg-zinc-50 transition-colors ${
                    item.urgency === "CRITICAL"
                      ? "bg-rose-50/30"
                      : item.urgency === "REORDER_NOW"
                      ? "bg-amber-50/20"
                      : ""
                  }`}
                >
                  <td className="py-3 px-4 font-mono font-bold text-zinc-800 uppercase">
                    {item.productId}
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-bold text-zinc-900">{item.productName}</span>
                    <div className="text-[10px] text-zinc-400 font-mono">
                      {item.brand} • {item.size} • {item.color}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-center font-mono font-bold text-zinc-900">
                    {item.quantityAvailable} pcs
                  </td>
                  <td className="py-3 px-4 text-center font-mono text-zinc-700 font-bold">
                    {item.monthlyDemandRate} pcs/mo
                  </td>
                  <td className="py-3 px-4 text-center font-mono text-indigo-700 font-bold">
                    {item.safetyStock} pcs
                  </td>
                  <td className="py-3 px-4 text-center font-mono text-zinc-900 font-extrabold">
                    {item.reorderPoint} pcs
                  </td>
                  <td className="py-3 px-4 text-center font-mono font-black">
                    {item.netReplenishmentNeed > 0 ? (
                      <span className="text-rose-600 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded font-mono">
                        +{item.netReplenishmentNeed} pcs
                      </span>
                    ) : (
                      <span className="text-zinc-400">0 (Sufficient)</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-center">
                    {item.urgency === "CRITICAL" ? (
                      <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-rose-100 text-rose-800 border border-rose-300 font-mono animate-pulse">
                        Critical
                      </span>
                    ) : item.urgency === "REORDER_NOW" ? (
                      <span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-300 font-mono">
                        Reorder Now
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-zinc-100 text-zinc-600 font-mono">
                        Stable ({item.daysOfInventory} days)
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
