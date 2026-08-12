import React, { useState, useEffect } from "react";
import { Sparkles, RefreshCw, AlertTriangle, TrendingDown, DollarSign, Package, Clock, ShieldCheck } from "lucide-react";
import { Recommendation } from "../types";

interface AIRecommendationsProps {
  onRefreshTrigger?: () => void;
  inventoryCount: number;
}

export default function AIRecommendations({ onRefreshTrigger, inventoryCount }: AIRecommendationsProps) {
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [provider, setProvider] = useState("");
  const [error, setError] = useState<string | null>(null);

  const loadingTexts = [
    "Initializing strategy engine...",
    "Analyzing inventory turnover and holding costs...",
    "Benchmarking turnover rates against industry targets...",
    "Evaluating clearance strategies to free working capital...",
    "Finalizing actionable procurement directives..."
  ];

  const toOneSentence = (text: string) => {
    if (!text) return "";
    const parts = text.trim().split(/(?<=[.?!])\s+/);
    return parts[0] || text;
  };

  const fetchRecommendations = async () => {
    setLoading(true);
    setLoadingStep(0);
    setError(null);
    
    // Cycle loading texts visually
    const interval = setInterval(() => {
      setLoadingStep((prev) => (prev < loadingTexts.length - 1 ? prev + 1 : prev));
    }, 1200);

    try {
      const res = await fetch("/api/ai/recommendations");
      const data = await res.json();
      if (data.success) {
        setRecommendations(data.recommendations);
        setProvider(data.provider);
      } else {
        setError(data.message || "Failed to fetch decision insights.");
      }
    } catch (err: any) {
      setError("Unable to connect to the server's decision support engine.");
    } finally {
      clearInterval(interval);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecommendations();
  }, [inventoryCount]);

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "danger":
        return <AlertTriangle className="h-5 w-5 text-rose-600" />;
      case "warning":
        return <TrendingDown className="h-5 w-5 text-amber-600" />;
      case "discount":
        return <Clock className="h-5 w-5 text-indigo-600" />;
      case "alert":
        return <Package className="h-5 w-5 text-orange-600" />;
      default:
        return <DollarSign className="h-5 w-5 text-emerald-600" />;
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case "danger":
        return "bg-rose-50 border-rose-200 text-rose-700";
      case "warning":
        return "bg-amber-50 border-amber-200 text-amber-700";
      case "discount":
        return "bg-indigo-50 border-indigo-200 text-indigo-700";
      case "alert":
        return "bg-orange-50 border-orange-200 text-orange-700";
      default:
        return "bg-emerald-50 border-emerald-200 text-emerald-700";
    }
  };

  return (
    <div id="ai-decision-panel" className="bg-white rounded-xl border border-zinc-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.02)] p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-zinc-100">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-zinc-900 rounded-lg text-white">
            <Sparkles className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="text-xs font-bold text-zinc-950 font-sans uppercase tracking-wider">Smart Decision Support Core</h2>
            <p className="text-[11px] text-zinc-500 mt-0.5">Dynamic predictive recommendations for garment procurement & stock clearance</p>
          </div>
        </div>

        <button
          onClick={fetchRecommendations}
          disabled={loading}
          className="flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:text-zinc-900 hover:bg-zinc-50 border border-zinc-200 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Re-Analyze Ledger
        </button>
      </div>

      {loading ? (
        <div className="py-12 flex flex-col items-center justify-center text-center">
          <div className="relative mb-4 flex items-center justify-center">
            <div className="w-10 h-10 border-2 border-zinc-100 border-t-zinc-950 rounded-full animate-spin"></div>
            <Sparkles className="absolute h-4 w-4 text-zinc-950 animate-pulse" />
          </div>
          <p className="text-xs font-medium text-zinc-700 font-sans max-w-sm h-6">
            {loadingTexts[loadingStep]}
          </p>
          <p className="text-[10px] text-zinc-400 mt-2">Connecting to SaaS Decision API...</p>
        </div>
      ) : error ? (
        <div className="p-4 bg-rose-50/50 border border-rose-100 text-rose-900 rounded-lg text-xs flex items-center gap-2">
          <AlertTriangle className="h-4.5 w-4.5 flex-shrink-0 text-rose-600" />
          <div>
            <p className="font-semibold">Unable to compile strategy</p>
            <p className="text-[11px] opacity-90">{error}</p>
          </div>
        </div>
      ) : recommendations.length === 0 ? (
        <div className="py-8 text-center text-zinc-400 text-xs">
          No inventory records loaded to analyze. Add some products or trigger sync!
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-[10px] text-zinc-400 font-mono">
            <span>Core Model: <span className="font-semibold text-zinc-700">{provider === "gemini-3.5-flash" ? "Cognitive Sourcing Model (SaaS API)" : "Raza ERP Fallback Engine"}</span></span>
            <span className="flex items-center gap-1 text-emerald-700"><ShieldCheck className="h-3.5 w-3.5" /> Checked & Optimized</span>
          </div>

          {provider === "heuristic-fallback" && (
            <div className="p-3 bg-amber-50/60 border border-amber-200/50 rounded-lg text-amber-900 text-[11px] flex items-start gap-2.5">
            <AlertTriangle className="h-4.5 w-4.5 text-amber-600 flex-shrink-0 mt-0.5 animate-pulse" />
            <div>
              <p className="font-bold uppercase tracking-wider text-[9px] text-amber-800 font-mono mb-0.5">Local Decision Engine Active</p>
              <p className="text-zinc-600 leading-relaxed font-sans">
                Local heuristic engine engaged to ensure uninterrupted business decision support.
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4">
          {recommendations.map((rec) => (
            <div
              key={rec.id}
              className={`p-4 rounded-xl border flex flex-col md:flex-row items-start gap-4 transition-all duration-200 ${getTypeColor(rec.type)}`}
            >
              <div className="p-2 bg-white rounded-lg border border-zinc-100 shadow-[0_1px_2px_rgba(0,0,0,0.02)] flex-shrink-0">
                {getTypeIcon(rec.type)}
              </div>
              
              <div className="flex-1 space-y-1.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h3 className="font-bold text-xs text-zinc-900 font-sans uppercase tracking-wide">{rec.title}</h3>
                  <span className="text-[9px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-full bg-white border border-zinc-100 font-mono">
                    {rec.type === "danger" ? "Urgent Action Required" : rec.type === "warning" ? "Operating Efficiency Alert" : rec.type === "discount" ? "Clearing Clearance" : rec.type === "alert" ? "Procurement Strategy" : "Capital Efficiency"}
                  </span>
                </div>
                
                <p className="text-xs text-zinc-600 leading-relaxed font-sans">{toOneSentence(rec.description)}</p>
                
                <div className="bg-white/80 p-2.5 rounded-lg border border-zinc-100 space-y-0.5">
                  <p className="text-[9px] font-bold text-zinc-400 tracking-wider uppercase font-mono">Recommended Action</p>
                  <p className="text-xs font-semibold text-zinc-850 leading-normal">{toOneSentence(rec.action)}</p>
                </div>

                {rec.impact && (
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[9px] font-bold tracking-wider uppercase px-1.5 py-0.5 rounded-sm bg-zinc-900 text-white font-mono">Estimated Benefit</span>
                    <span className="text-xs font-semibold text-zinc-900">{toOneSentence(rec.impact)}</span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
        </div>
      )}
    </div>
  );
}
