import React, { useState, useEffect } from "react";
import DemandForecastingEngine from "./DemandForecastingEngine";
import {
  Sparkles,
  RefreshCw,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Calendar,
  Zap,
  Mail,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Package,
  Clock,
  ArrowRight,
  HelpCircle,
  FileText,
  Sliders
} from "lucide-react";
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  AreaChart,
  Area,
  Cell
} from "recharts";

interface ForecastTrendPoint {
  date: string;
  dayIndex: number;
  type: "Actual" | "Current" | "Projected Forecast";
  stockLevel: number;
  salesVelocity: number;
}

interface ForecastItem {
  productId: string;
  productName: string;
  category: string;
  brand: string;
  size: string;
  color: string;
  quantityAvailable: number;
  totalQuantitySold: number;
  dailyVelocity: number;
  monthlyVelocity?: number;
  isHeuristicVelocity: boolean;
  daysRemaining: number;
  predictedRunoutDate: string;
  alertLevel: "stable" | "warning" | "critical" | "out-of-stock";
  priorityMessage: string;
  historicalSalesTrend: ForecastTrendPoint[];
}

interface PredictiveInsight {
  title: string;
  insight: string;
  recommendation: string;
}

interface AIPredictiveAlertsProps {
  inventoryCount: number;
  inventory?: any[];
  sales?: any[];
  showToast: (type: "success" | "info" | "warning", text: string) => void;
}

export default function AIPredictiveAlerts({
  inventoryCount,
  inventory = [],
  sales = [],
  showToast
}: AIPredictiveAlertsProps) {
  const [loading, setLoading] = useState<boolean>(true);
  const [forecasts, setForecasts] = useState<ForecastItem[]>([]);
  const [insights, setInsights] = useState<PredictiveInsight[]>([]);
  const [provider, setProvider] = useState<string>("heuristic");
  const [error, setError] = useState<string | null>(null);
  
  // Expanded row state for interactive depletion curve explorer
  const [expandedProductId, setExpandedProductId] = useState<string | null>(null);
  
  // Tab control
  const [activeTab, setActiveTab] = useState<"explorer" | "analytics" | "wma-exponential">("wma-exponential");

  // Forecast Charts Scope Filter ("in-stock" | "critical-warning" | "all")
  const [chartScope, setChartScope] = useState<"in-stock" | "critical-warning" | "all">("in-stock");

  // Computed forecasts dataset specifically for Forecast Charts analytics tab
  const activeChartForecasts = React.useMemo(() => {
    let list = [...forecasts];

    if (chartScope === "in-stock") {
      const inStockOnly = list.filter((f) => f.quantityAvailable > 0);
      if (inStockOnly.length > 0) {
        list = inStockOnly;
      }
    } else if (chartScope === "critical-warning") {
      const urgentOnly = list.filter(
        (f) => f.alertLevel === "critical" || f.alertLevel === "warning" || (f.quantityAvailable > 0 && f.daysRemaining <= 30)
      );
      if (urgentOnly.length > 0) {
        list = urgentOnly;
      }
    }

    // Sort by runout urgency for active items (fewest days remaining first, then highest velocity)
    return list.sort((a, b) => {
      if (a.quantityAvailable > 0 && b.quantityAvailable > 0) {
        return a.daysRemaining - b.daysRemaining || (b.monthlyVelocity ?? 0) - (a.monthlyVelocity ?? 0);
      }
      if (a.quantityAvailable > 0) return -1;
      if (b.quantityAvailable > 0) return 1;
      return a.daysRemaining - b.daysRemaining;
    });
  }, [forecasts, chartScope]);

  // Supplier Draft Email Modal State
  const [draftItem, setDraftItem] = useState<ForecastItem | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [customLeadTime, setCustomLeadTime] = useState<number>(7);

  const fetchPredictions = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/predictions");
      const data = await res.json();
      if (data.success) {
        // Sort forecasts by urgency so critical/out-of-stock appear first
        const sortedForecasts = (data.forecasts || []).sort((a: ForecastItem, b: ForecastItem) => {
          const priority = { "out-of-stock": 0, "critical": 1, "warning": 2, "stable": 3 };
          return priority[a.alertLevel] - priority[b.alertLevel] || a.daysRemaining - b.daysRemaining;
        });
        setForecasts(sortedForecasts);
        setInsights(data.insights || []);
        setProvider(data.provider || "heuristic");
      } else {
        setError(data.message || "Failed to fetch predictions.");
      }
    } catch (err: any) {
      setError("Unable to connect to the predictive intelligence engine on server.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPredictions();
  }, [inventoryCount]);

  const handleCopyEmail = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    showToast("success", "Procurement email copied to clipboard!");
    setTimeout(() => setCopied(false), 2000);
  };

  // Metric aggregates
  const criticalCount = forecasts.filter(f => f.alertLevel === "critical").length;
  const warningCount = forecasts.filter(f => f.alertLevel === "warning").length;
  const outOfStockCount = forecasts.filter(f => f.alertLevel === "out-of-stock").length;
  const averageVelocity = forecasts.length > 0
    ? Number((forecasts.reduce((acc, f) => acc + (f.monthlyVelocity ?? f.dailyVelocity * 30), 0) / forecasts.length).toFixed(1))
    : 0;

  // Render status badge
  const getStatusBadge = (alertLevel: string, daysRemaining: number) => {
    switch (alertLevel) {
      case "out-of-stock":
        return (
          <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-rose-100 text-rose-800 border border-rose-300 font-mono">
            OUT OF STOCK
          </span>
        );
      case "critical":
        return (
          <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-red-100 text-red-800 border border-red-300 font-mono animate-pulse">
            CRITICAL ({daysRemaining}d)
          </span>
        );
      case "warning":
        return (
          <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-300 font-mono">
            WARNING ({daysRemaining}d)
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-zinc-100 text-zinc-600 border border-zinc-200 font-mono">
            STABLE ({daysRemaining === 999 ? "No Depletion" : `${daysRemaining}d`})
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-zinc-950 via-indigo-950 to-zinc-900 border border-zinc-800 text-white p-6 rounded-2xl shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-md bg-indigo-500 text-[9px] font-bold uppercase tracking-widest font-mono">
              Decision Intelligence System
            </span>
            <span className="text-zinc-400 text-xs">•</span>
            <span className="text-zinc-400 text-xs font-mono">
              Engine: <span className="font-bold text-indigo-400">{provider === "gemini-3.5-flash" ? "Gemini AI Engine" : "Local Predictive Model"}</span>
            </span>
          </div>
          <h1 className="text-lg md:text-xl font-black font-sans tracking-tight uppercase">
            Stock & Sales Predictive Analytics
          </h1>
          <p className="text-zinc-400 text-xs leading-relaxed">
            Real-time stock depletion forecasting for warehouse garment lots to automate supplier reorders before stockouts occur.
          </p>
        </div>
        <button
          onClick={fetchPredictions}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-zinc-100 text-zinc-900 text-xs font-bold rounded-xl transition-all shadow-lg shrink-0 cursor-pointer disabled:opacity-50 font-mono uppercase tracking-wider"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Recalculate Forecasts
        </button>
      </div>

      {loading ? (
        <div className="py-24 bg-white rounded-2xl border border-zinc-200 flex flex-col items-center justify-center text-center">
          <div className="relative mb-4">
            <div className="w-12 h-12 border-4 border-zinc-100 border-t-indigo-600 rounded-full animate-spin"></div>
            <Sparkles className="absolute inset-0 m-auto h-5 w-5 text-indigo-600 animate-pulse" />
          </div>
          <h3 className="text-sm font-black text-zinc-800 uppercase tracking-wider">Computing Sales Velocity...</h3>
          <p className="text-xs text-zinc-400 mt-1 max-w-sm">Generating stock depletion trajectories and runout forecasts...</p>
        </div>
      ) : error ? (
        <div className="p-6 bg-rose-50 border border-rose-200 text-rose-900 rounded-xl flex gap-3">
          <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider">Prediction Engine Error</h3>
            <p className="text-xs mt-1 opacity-90">{error}</p>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Executive Metrics Overview */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 border border-zinc-200 rounded-2xl flex items-center gap-4 shadow-xs">
              <div className={`p-3 rounded-xl ${outOfStockCount > 0 ? "bg-rose-50 text-rose-700" : "bg-zinc-50 text-zinc-600"}`}>
                <Package className="h-5 w-5" />
              </div>
              <div>
                <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider font-mono">Stockout Lots</span>
                <h4 className="text-xl font-black text-zinc-900 font-mono mt-0.5">{outOfStockCount}</h4>
                <p className="text-[10px] text-zinc-500 font-sans">Immediate reorder required</p>
              </div>
            </div>

            <div className="bg-white p-5 border border-zinc-200 rounded-2xl flex items-center gap-4 shadow-xs">
              <div className={`p-3 rounded-xl ${criticalCount > 0 ? "bg-red-50 text-red-700 animate-pulse" : "bg-zinc-50 text-zinc-600"}`}>
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider font-mono">Critical Risk (&lt;10d)</span>
                <h4 className="text-xl font-black text-zinc-900 font-mono mt-0.5">{criticalCount}</h4>
                <p className="text-[10px] text-zinc-500 font-sans">Stockout in &lt;10 days</p>
              </div>
            </div>

            <div className="bg-white p-5 border border-zinc-200 rounded-2xl flex items-center gap-4 shadow-xs">
              <div className={`p-3 rounded-xl ${warningCount > 0 ? "bg-amber-50 text-amber-700" : "bg-zinc-50 text-zinc-600"}`}>
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider font-mono">Moderate Risk (&lt;30d)</span>
                <h4 className="text-xl font-black text-zinc-900 font-mono mt-0.5">{warningCount}</h4>
                <p className="text-[10px] text-zinc-500 font-sans">Likely stockout this month</p>
              </div>
            </div>

            <div className="bg-white p-5 border border-zinc-200 rounded-2xl flex items-center gap-4 shadow-xs">
              <div className="p-3 rounded-xl bg-indigo-50 text-indigo-700">
                <TrendingUp className="h-5 w-5" />
              </div>
              <div>
                <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider font-mono">Avg Monthly Sales</span>
                <h4 className="text-xl font-black text-zinc-900 font-mono mt-0.5">{averageVelocity} <span className="text-xs font-sans text-zinc-500">pcs/mo</span></h4>
                <p className="text-[10px] text-zinc-500 font-sans">Average sales velocity</p>
              </div>
            </div>
          </div>

          {/* Algorithmic Strategic Procurement Insights */}
          {(() => {
            let singleSentence = "";
            if (insights && insights.length > 0) {
              const item = insights[0];
              const rawText = item.recommendation || item.insight || "";
              // Extract strictly the first sentence if multiple exist
              const match = rawText.match(/^[^.!?]+[.!?]/);
              singleSentence = match ? match[0].trim() : rawText.trim();
            }
            if (!singleSentence) {
              if (criticalCount + outOfStockCount > 0) {
                singleSentence = `Reorder ${criticalCount + outOfStockCount} critical garment lots within 7 days to prevent export shipment delays and revenue loss.`;
              } else {
                singleSentence = "Current warehouse inventory levels are fully optimized to meet projected sales velocity across all export categories.";
              }
            }

            return (
              <div className="bg-indigo-50/70 border border-indigo-100 rounded-2xl p-4 flex items-center gap-3 shadow-xs">
                <div className="p-2.5 bg-indigo-600 text-white rounded-xl shrink-0 shadow-xs">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-xs font-black uppercase tracking-wider text-indigo-950 font-sans">
                      Strategic Forecast Insights
                    </h3>
                    <span className="px-2 py-0.5 bg-indigo-100 text-indigo-800 text-[9px] font-mono font-bold rounded-md uppercase">
                      Single Executive Directive
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-zinc-800 leading-snug mt-0.5 font-sans">
                    {singleSentence}
                  </p>
                </div>
              </div>
            );
          })()}

          {/* Tab Navigation */}
          <div className="flex border-b border-zinc-200 overflow-x-auto">
            <button
              onClick={() => setActiveTab("wma-exponential")}
              className={`px-4 py-2.5 text-xs font-black uppercase tracking-wider border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                activeTab === "wma-exponential"
                  ? "border-indigo-600 text-indigo-600 font-extrabold"
                  : "border-transparent text-zinc-500 hover:text-zinc-800"
              }`}
            >
              <Sliders className="h-3.5 w-3.5" />
              Demand Forecast Model (WMA)
            </button>
            <button
              onClick={() => setActiveTab("explorer")}
              className={`px-4 py-2.5 text-xs font-black uppercase tracking-wider border-b-2 transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "explorer"
                  ? "border-indigo-600 text-indigo-600 font-extrabold"
                  : "border-transparent text-zinc-500 hover:text-zinc-800"
              }`}
            >
              Stockout Alerts
            </button>
            <button
              onClick={() => setActiveTab("analytics")}
              className={`px-4 py-2.5 text-xs font-black uppercase tracking-wider border-b-2 transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "analytics"
                  ? "border-indigo-600 text-indigo-600 font-extrabold"
                  : "border-transparent text-zinc-500 hover:text-zinc-800"
              }`}
            >
              Forecast Charts
            </button>
          </div>

          {/* TAB 0: WMA & EXPONENTIAL SMOOTHING FORECASTING ENGINE */}
          {activeTab === "wma-exponential" && (
            <DemandForecastingEngine
              inventory={inventory}
              sales={sales}
              showToast={showToast}
            />
          )}

          {/* TAB 1: FORECAST EXPLORER TABLE WITH DEPLAY CURVE */}
          {activeTab === "explorer" && (
            <div className="bg-white border border-zinc-200 rounded-2xl overflow-hidden shadow-xs">
              <div className="p-4 bg-zinc-50 border-b border-zinc-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <h3 className="font-black uppercase tracking-wider text-zinc-800">Warehouse Forecasting Matrix</h3>
                  <p className="text-[11px] text-zinc-500 mt-0.5">Click any garment lot to review its 30-day stock trajectory and draft supplier reorder emails.</p>
                </div>
                <div className="flex items-center gap-2 text-[10px] font-mono text-zinc-500">
                  <span className="flex items-center gap-1"><div className="w-2.5 h-2.5 rounded-full bg-red-500" /> Critical Risk (&le;10d)</span>
                  <span className="flex items-center gap-1"><div className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Warning (&le;30d)</span>
                  <span className="flex items-center gap-1"><div className="w-2.5 h-2.5 rounded-full bg-zinc-400" /> Stable</span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-zinc-50 border-b border-zinc-200 font-mono text-zinc-400 text-[10px] uppercase tracking-wider">
                      <th className="py-3 px-4">Product ID</th>
                      <th className="py-3 px-4">Product Name</th>
                      <th className="py-3 px-4 text-center">Category</th>
                      <th className="py-3 px-4 text-center">Current Stock</th>
                      <th className="py-3 px-4 text-center">Monthly Sales</th>
                      <th className="py-3 px-4 text-center">Days Left</th>
                      <th className="py-3 px-4 text-center">Runout Date</th>
                      <th className="py-3 px-4 text-center">Status / Alert</th>
                      <th className="py-3 px-4"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 font-sans">
                    {forecasts.map((item) => {
                      const isExpanded = expandedProductId === item.productId;
                      const monthlyVel = item.monthlyVelocity ?? Number((item.dailyVelocity * 30).toFixed(1));
                      
                      // Suggested reorder amount (aim for 60 days of inventory, min 100 units)
                      const suggestedReorderQty = Math.max(100, Math.round(item.dailyVelocity * 60));

                      return (
                        <React.Fragment key={item.productId}>
                          {/* Row Summary */}
                          <tr
                            onClick={() => setExpandedProductId(isExpanded ? null : item.productId)}
                            className={`hover:bg-zinc-50/80 cursor-pointer transition-colors ${
                              isExpanded ? "bg-indigo-50/20" : ""
                            } ${
                              item.alertLevel === "critical" ? "border-l-4 border-l-red-500" :
                              item.alertLevel === "warning" ? "border-l-4 border-l-amber-500" : ""
                            }`}
                          >
                            <td className="py-3.5 px-4 font-mono font-bold text-zinc-800 uppercase tracking-wide">
                              {item.productId}
                            </td>
                            <td className="py-3.5 px-4">
                              <div>
                                <span className="font-bold text-zinc-900">{item.productName}</span>
                                <div className="text-[10px] text-zinc-400 font-mono mt-0.5">
                                  {item.brand} • {item.size} • {item.color}
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-center font-mono font-medium text-zinc-500">
                              {item.category}
                            </td>
                            <td className="py-3.5 px-4 text-center font-mono font-bold text-zinc-900">
                              {item.quantityAvailable} pcs
                            </td>
                            <td className="py-3.5 px-4 text-center">
                              <div>
                                <span className="font-mono font-bold text-zinc-800">{monthlyVel}</span>
                                <span className="text-[10px] text-zinc-400">/mo</span>
                                {item.isHeuristicVelocity && (
                                  <div className="text-[9px] text-indigo-500 font-semibold font-sans uppercase">
                                    Cat. Baseline
                                  </div>
                                )}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-center font-mono font-bold text-zinc-900">
                              {item.daysRemaining === 999 ? (
                                <span className="text-zinc-400">&infin;</span>
                              ) : (
                                <span className={
                                  item.alertLevel === "critical" ? "text-red-600 font-black" :
                                  item.alertLevel === "warning" ? "text-amber-600 font-black" : "text-zinc-600"
                                }>
                                  {item.daysRemaining} days
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-center font-mono font-semibold text-zinc-700">
                              {item.daysRemaining === 999 ? (
                                <span className="text-zinc-400">Stable</span>
                              ) : (
                                <span className="flex items-center justify-center gap-1">
                                  <Calendar className="h-3 w-3 text-zinc-400" />
                                  {item.predictedRunoutDate}
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-center">
                              {getStatusBadge(item.alertLevel, item.daysRemaining)}
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              {isExpanded ? <ChevronUp className="h-4 w-4 text-zinc-400 inline" /> : <ChevronDown className="h-4 w-4 text-zinc-400 inline" />}
                            </td>
                          </tr>

                          {/* Expanded Detail View with Trajectory Chart */}
                          {isExpanded && (
                            <tr>
                              <td colSpan={9} className="bg-zinc-50/50 p-6 border-t border-b border-zinc-200">
                                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                                  {/* Left details & Reorder CTA */}
                                  <div className="lg:col-span-4 space-y-4">
                                    <div className="space-y-1">
                                      <span className="text-[10px] text-zinc-400 font-mono uppercase tracking-wider font-bold">
                                        Forecast Details
                                      </span>
                                      <h4 className="text-sm font-black text-zinc-900 uppercase font-sans">
                                        {item.productName} ({item.productId})
                                      </h4>
                                      <p className="text-[11px] text-zinc-600 leading-normal">
                                        {item.priorityMessage}
                                      </p>
                                    </div>

                                    {/* Calculated Details */}
                                    <div className="p-3.5 bg-white border border-zinc-200 rounded-xl space-y-2 text-[11px]">
                                      <div className="flex justify-between border-b border-zinc-100 pb-1.5">
                                        <span className="text-zinc-500 font-mono">Monthly Velocity:</span>
                                        <span className="font-bold font-mono text-zinc-800">{monthlyVel} pcs/mo</span>
                                      </div>
                                      <div className="flex justify-between border-b border-zinc-100 pb-1.5">
                                        <span className="text-zinc-500 font-mono">Stock Runout Buffer:</span>
                                        <span className={`font-bold font-mono ${item.daysRemaining <= 10 ? "text-red-600" : "text-zinc-800"}`}>
                                          {item.daysRemaining === 999 ? "No clear trend" : `${item.daysRemaining} days left`}
                                        </span>
                                      </div>
                                      <div className="flex justify-between border-b border-zinc-100 pb-1.5">
                                        <span className="text-zinc-500 font-mono">Expected Stockout Date:</span>
                                        <span className="font-bold text-zinc-800">{item.predictedRunoutDate}</span>
                                      </div>
                                      <div className="flex justify-between text-indigo-600 font-semibold pt-0.5">
                                        <span>Suggested Reorder:</span>
                                        <span className="font-mono">{suggestedReorderQty} pcs</span>
                                      </div>
                                    </div>

                                    <div className="flex gap-2">
                                      <button
                                        onClick={() => setDraftItem(item)}
                                        className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-indigo-100 transition-colors"
                                      >
                                        <Mail className="h-3.5 w-3.5" />
                                        Draft Supplier Email
                                      </button>
                                    </div>
                                  </div>

                                  {/* Right Depletion Chart */}
                                  <div className="lg:col-span-8 bg-white p-4 border border-zinc-200 rounded-xl space-y-3">
                                    <div className="flex items-center justify-between text-[11px]">
                                      <span className="font-black text-zinc-700 uppercase font-mono tracking-wider">
                                        30-Day Stock Depletion Trajectory
                                      </span>
                                      <span className="text-[10px] text-zinc-400 italic">
                                        Past 15 days history + Next 15 days projection
                                      </span>
                                    </div>

                                    <div className="h-44 w-full">
                                      <ResponsiveContainer width="100%" height="100%">
                                        <AreaChart
                                          data={item.historicalSalesTrend}
                                          margin={{ top: 5, right: 10, left: -20, bottom: 0 }}
                                        >
                                          <defs>
                                            <linearGradient id="colorStock" x1="0" y1="0" x2="0" y2="1">
                                              <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.2}/>
                                              <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.0}/>
                                            </linearGradient>
                                          </defs>
                                          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                          <XAxis
                                            dataKey="date"
                                            stroke="#94a3b8"
                                            fontSize={9}
                                            tickLine={false}
                                            axisLine={false}
                                            tickFormatter={(str) => {
                                              const parts = str.split("-");
                                              return parts.length > 2 ? `${parts[1]}/${parts[2]}` : str;
                                            }}
                                          />
                                          <YAxis stroke="#94a3b8" fontSize={9} tickLine={false} axisLine={false} />
                                          <Tooltip
                                            content={({ active, payload }) => {
                                              if (active && payload && payload.length) {
                                                const data: any = payload[0].payload;
                                                return (
                                                  <div className="bg-slate-900 text-white p-2 rounded-lg text-[10px] font-mono border border-slate-800 space-y-0.5">
                                                    <p className="font-bold">{data.date}</p>
                                                    <p>Status: <span className="font-bold text-indigo-300">{data.type}</span></p>
                                                    <p>Stock Level: <span className="font-bold text-emerald-400">{data.stockLevel} pcs</span></p>
                                                    <p>Sales Velocity: <span className="text-indigo-200">{data.salesVelocity} pcs/mo</span></p>
                                                  </div>
                                                );
                                              }
                                              return null;
                                            }}
                                          />
                                          <ReferenceLine y={0} stroke="#cbd5e1" />
                                          {/* Lead-time warning indicator if depletion falls below safety stock */}
                                          <ReferenceLine x={item.historicalSalesTrend[15]?.date} stroke="#94a3b8" strokeDasharray="3 3" label={{ value: "Today", fill: "#94a3b8", fontSize: 8, position: "top" }} />
                                          <Area
                                            type="monotone"
                                            dataKey="stockLevel"
                                            stroke="#4f46e5"
                                            strokeWidth={2}
                                            fillOpacity={1}
                                            fill="url(#colorStock)"
                                            name="Current Stock"
                                          />
                                        </AreaChart>
                                      </ResponsiveContainer>
                                    </div>

                                    {/* Visual Trajectory guide */}
                                    <div className="grid grid-cols-3 text-center border border-zinc-100 rounded-lg p-2 bg-zinc-50/50 text-[10px] font-mono">
                                      <div>
                                        <span className="text-zinc-400 block uppercase">15 Days Ago</span>
                                        <span className="font-bold text-zinc-700">
                                          {item.historicalSalesTrend[0] ? `${item.historicalSalesTrend[0].stockLevel} pcs` : "N/A"}
                                        </span>
                                      </div>
                                      <div className="border-l border-zinc-100">
                                        <span className="text-indigo-600 block uppercase font-bold">Today</span>
                                        <span className="font-bold text-indigo-700">{item.quantityAvailable} pcs</span>
                                      </div>
                                      <div className="border-l border-zinc-100">
                                        <span className="text-zinc-400 block uppercase">In 15 Days</span>
                                        <span className={`font-bold ${item.historicalSalesTrend[30]?.stockLevel === 0 ? "text-rose-600" : "text-zinc-700"}`}>
                                          {item.historicalSalesTrend[30] ? `${item.historicalSalesTrend[30].stockLevel} pcs` : "N/A"}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: DETAILED ANALYTICS AND RECHARTS GRAPHS */}
          {activeTab === "analytics" && (
            <div className="space-y-4">
              {/* Scope Control Filter Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-zinc-50 border border-zinc-200 rounded-2xl text-xs">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 font-black text-zinc-900 uppercase font-sans">
                    <span>Forecast Charts Scope</span>
                    <span className="px-2 py-0.5 bg-indigo-100 text-indigo-800 text-[10px] font-mono rounded-md uppercase font-bold">
                      {activeChartForecasts.length} SKUs Modeled
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-500 font-sans">
                    Switch analytics view between active in-stock SKUs (for future stockouts) and all warehouse lots.
                  </p>
                </div>

                <div className="flex items-center gap-1 bg-white p-1 border border-zinc-200 rounded-xl font-mono text-[10px] uppercase font-bold">
                  <button
                    onClick={() => setChartScope("in-stock")}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                      chartScope === "in-stock"
                        ? "bg-indigo-600 text-white shadow-xs font-black"
                        : "text-zinc-600 hover:bg-zinc-100"
                    }`}
                  >
                    Active In-Stock SKUs
                  </button>
                  <button
                    onClick={() => setChartScope("critical-warning")}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                      chartScope === "critical-warning"
                        ? "bg-indigo-600 text-white shadow-xs font-black"
                        : "text-zinc-600 hover:bg-zinc-100"
                    }`}
                  >
                    Upcoming Risks
                  </button>
                  <button
                    onClick={() => setChartScope("all")}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                      chartScope === "all"
                        ? "bg-indigo-600 text-white shadow-xs font-black"
                        : "text-zinc-600 hover:bg-zinc-100"
                    }`}
                  >
                    All SKUs
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Chart 1: Stockout Countdown (Bar Chart) */}
                <div className="bg-white p-5 border border-zinc-200 rounded-2xl shadow-xs space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-xs font-black uppercase tracking-wider text-zinc-800 font-sans">
                        Runout Threshold Countdown
                      </h3>
                      <p className="text-[11px] text-zinc-500 mt-0.5">
                        Estimated days remaining before stock depletion for active warehouse inventory.
                      </p>
                    </div>
                  </div>

                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart
                        layout="vertical"
                        data={activeChartForecasts.slice(0, 10).map((f) => ({
                          name: f.productName.length > 20 ? `${f.productName.substring(0, 18)}...` : f.productName,
                          days: f.daysRemaining === 999 ? 120 : f.daysRemaining,
                          stock: f.quantityAvailable,
                          alert: f.alertLevel,
                          fullItem: f
                        }))}
                        margin={{ top: 5, right: 15, left: 15, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis
                          type="number"
                          stroke="#94a3b8"
                          fontSize={9}
                          domain={[0, "auto"]}
                          label={{ value: "Days to Stockout", position: "insideBottom", offset: -2, fill: "#94a3b8", fontSize: 9 }}
                        />
                        <YAxis dataKey="name" type="category" stroke="#475569" fontSize={9} width={95} />
                        <Tooltip
                          content={({ active, payload }) => {
                            if (active && payload && payload.length) {
                              const data: any = payload[0].payload;
                              return (
                                <div className="bg-slate-900 text-white p-2.5 rounded-xl text-[10px] font-mono border border-slate-800 space-y-1">
                                  <p className="font-bold text-indigo-200">{data.fullItem.productName}</p>
                                  <p>Stock Available: <span className="font-bold text-emerald-400">{data.stock} pcs</span></p>
                                  <p>Days Remaining: <span className="font-bold text-amber-400">{data.days === 120 ? "Stable (>90 days)" : `${data.days} Days`}</span></p>
                                  <p>Alert Level: <span className="font-bold uppercase text-indigo-300">{data.alert}</span></p>
                                </div>
                              );
                            }
                            return null;
                          }}
                        />
                        {/* Safety buffer line (10 days) */}
                        <ReferenceLine x={10} stroke="#ef4444" strokeDasharray="4 4" label={{ value: "Reorder Safe Limit (10 days)", fill: "#ef4444", fontSize: 8, position: "top" }} />
                        <Bar dataKey="days" radius={[0, 4, 4, 0]} barSize={14}>
                          {activeChartForecasts.slice(0, 10).map((entry, index) => {
                            let fillColor = "#6366f1"; // Indigo default
                            if (entry.quantityAvailable === 0 || entry.alertLevel === "out-of-stock") {
                              fillColor = "#f43f5e"; // Rose
                            } else if (entry.alertLevel === "critical") {
                              fillColor = "#ef4444"; // Red
                            } else if (entry.alertLevel === "warning") {
                              fillColor = "#f59e0b"; // Amber
                            }
                            return <Cell key={`cell-${index}`} fill={fillColor} />;
                          })}
                        </Bar>
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Chart 2: Demand Velocity vs Available Stock (Multi Axis Chart) */}
                <div className="bg-white p-5 border border-zinc-200 rounded-2xl shadow-xs space-y-4">
                  <div>
                    <h3 className="text-xs font-black uppercase tracking-wider text-zinc-800 font-sans">
                      Demand Velocity vs. Current Stock Index
                    </h3>
                    <p className="text-[11px] text-zinc-500 mt-0.5">
                      Ratios current physical warehouse inventory against monthly sales velocity.
                    </p>
                  </div>

                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart
                        data={activeChartForecasts.slice(0, 10).map((f) => ({
                          ...f,
                          monthlyVelRate: f.monthlyVelocity ?? Number((f.dailyVelocity * 30).toFixed(1))
                        }))}
                        margin={{ top: 5, right: -5, left: -20, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis dataKey="productId" stroke="#94a3b8" fontSize={9} tickLine={false} />
                        <YAxis yAxisId="left" stroke="#4f46e5" fontSize={9} label={{ value: "Stock Level (pcs)", angle: -90, position: "insideLeft", fill: "#4f46e5", fontSize: 9 }} />
                        <YAxis yAxisId="right" orientation="right" stroke="#10b981" fontSize={9} label={{ value: "Velocity (units/mo)", angle: 90, position: "insideRight", fill: "#10b981", fontSize: 9 }} />
                        <Tooltip
                          content={({ active, payload }) => {
                            if (active && payload && payload.length) {
                              const data = payload[0].payload;
                              return (
                                <div className="bg-slate-900 text-white p-2.5 rounded-xl text-[10px] font-mono border border-slate-800 space-y-1">
                                  <p className="font-bold text-zinc-100">{data.productName} ({data.productId})</p>
                                  <p>Stock Available: <span className="font-bold text-indigo-300">{data.quantityAvailable} pcs</span></p>
                                  <p>Monthly Velocity: <span className="font-bold text-emerald-400">{data.monthlyVelRate} units/month</span></p>
                                  <p>Predicted Runout: <span className="text-amber-400">{data.predictedRunoutDate}</span></p>
                                </div>
                              );
                            }
                            return null;
                          }}
                        />
                        <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: 10, textTransform: "uppercase", fontWeight: "bold" }} />
                        <Bar yAxisId="left" dataKey="quantityAvailable" name="Available Stock (pcs)" fill="#818cf8" barSize={22} radius={[4, 4, 0, 0]} />
                        <Line yAxisId="right" type="monotone" dataKey="monthlyVelRate" name="Sales Velocity (Units/Month)" stroke="#10b981" strokeWidth={2.5} dot={{ r: 4 }} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUPPLIER EMAIL PROCUREMENT DRAFT MODAL */}
      {draftItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white border border-zinc-200 rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden animate-scale-up">
            {/* Header */}
            <div className="px-6 py-4 border-b border-zinc-150 bg-indigo-50/50 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 bg-indigo-100 text-indigo-700 rounded-lg">
                  <Mail className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black uppercase tracking-wider text-zinc-900 font-sans">
                    Supplier Restock Order Draft
                  </h3>
                  <p className="text-[10px] text-indigo-700 font-medium tracking-wide uppercase font-mono">
                    Sourcing Intelligence • Raza &amp; Co ERP
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDraftItem(null)}
                className="p-1.5 text-zinc-400 hover:text-zinc-700 rounded-lg hover:bg-zinc-100 cursor-pointer transition-colors"
              >
                &times;
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4">
              <p className="text-xs text-zinc-500 leading-normal">
                This replenishment requisition draft has been automatically configured using a <span className="font-bold text-zinc-700">60-day velocity safety buffer</span> to protect Raza &amp; Co against stockouts during shipment lead times.
              </p>

              {/* Form Config Controls */}
              <div className="grid grid-cols-2 gap-4 p-4 bg-zinc-50 border border-zinc-200 rounded-xl text-xs">
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider font-mono">
                    Target Lead Time (Days)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={customLeadTime}
                    onChange={(e) => setCustomLeadTime(Number(e.target.value))}
                    className="w-full mt-1 px-2 py-1.5 bg-white border border-zinc-200 rounded-lg focus:outline-hidden text-xs font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider font-mono">
                    Suggested Procurement Size
                  </label>
                  <div className="mt-2.5 font-bold text-zinc-800 text-xs font-sans">
                    {Math.max(100, Math.round(draftItem.dailyVelocity * 60))} units
                  </div>
                </div>
              </div>

              {/* Email Content Draft area */}
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider font-mono">
                  Email Draft Text (Ready to send)
                </span>
                <div className="w-full bg-zinc-950 text-zinc-100 p-5 rounded-xl font-mono text-[11px] leading-relaxed whitespace-pre-wrap select-all max-h-64 overflow-y-auto border border-zinc-800">
{`Subject: RESTOCK REQUISITION: Urgent Order for ${draftItem.brand} ${draftItem.productName} Lot

Dear Logistics Team,

This is Raza & Co ERP procurement office submitting an urgent replenishment request for the following export garment batch:

Product LOT ID: ${draftItem.productId}
Description: ${draftItem.brand} ${draftItem.productName} (Size: ${draftItem.size}, Color: ${draftItem.color})
Requested Restock Qty: ${Math.max(100, Math.round(draftItem.dailyVelocity * 60))} units
Fulfillment Window: Deliver within ${customLeadTime} days to our Karachi Warehouse A

This order has been calculated by our predictive forecasting suite using a ${draftItem.monthlyVelocity ?? Number((draftItem.dailyVelocity * 30).toFixed(1))} units/month velocity index to offset our current warehouse deficit. Please confirm pricing per lot and available logistics schedules as soon as possible.

Sincerely,
Procurement & Supply Chain Management Core
Raza & Co. Textile Exporters`}
                </div>
              </div>

              {/* Buttons */}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setDraftItem(null)}
                  className="flex-1 py-2.5 border border-zinc-200 hover:bg-zinc-50 rounded-xl text-xs font-bold uppercase tracking-wider text-zinc-700 cursor-pointer transition-colors"
                >
                  Close Requisition
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyEmail(
`Subject: RESTOCK REQUISITION: Urgent Order for ${draftItem.brand} ${draftItem.productName} Lot

Dear Logistics Team,

This is Raza & Co ERP procurement office submitting an urgent replenishment request for the following export garment batch:

Product LOT ID: ${draftItem.productId}
Description: ${draftItem.brand} ${draftItem.productName} (Size: ${draftItem.size}, Color: ${draftItem.color})
Requested Restock Qty: ${Math.max(100, Math.round(draftItem.dailyVelocity * 60))} units
Fulfillment Window: Deliver within ${customLeadTime} days to our Karachi Warehouse A

This order has been calculated by our predictive forecasting suite using a ${draftItem.monthlyVelocity ?? Number((draftItem.dailyVelocity * 30).toFixed(1))} units/month velocity index to offset our current warehouse deficit. Please confirm pricing per lot and available logistics schedules as soon as possible.

Sincerely,
Procurement & Supply Chain Management Core
Raza & Co. Textile Exporters`
                  )}
                  className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-indigo-150 transition-colors"
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied ? "Copied!" : "Copy Order Draft"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
