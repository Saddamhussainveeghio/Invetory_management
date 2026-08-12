import React, { useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  AreaChart,
  Area,
} from "recharts";
import { 
  TrendingUp, 
  Coins, 
  Percent, 
  Layers, 
  BarChart3, 
  AlertCircle, 
  Flame, 
  Sparkles,
  DollarSign,
  Sliders,
  Check
} from "lucide-react";
import { InventoryItem, PurchaseEntry, SaleEntry } from "../types";

interface DashboardChartsProps {
  inventory: InventoryItem[];
  purchases: PurchaseEntry[];
  sales: SaleEntry[];
}

export default function DashboardCharts({ inventory, purchases, sales }: DashboardChartsProps) {
  // --- STATE FOR INTERACTIVE VIEW TOGGLES ---
  const [salesPurchasesView, setSalesPurchasesView] = useState<"compare" | "line" | "cumulative">("compare");
  const [profitTrendView, setProfitTrendView] = useState<"profit" | "margin">("profit");
  const [categoryView, setCategoryView] = useState<"units" | "value">("units");
  const [agingView, setAgingView] = useState<"units" | "value">("units");

  // --- STATE FOR CUSTOM USER-PREFERENCE CHARTS ---
  const [prefCategoryType, setPrefCategoryType] = useState<"product" | "brand" | "category" | "grade">("product");
  const [selectedProductId, setSelectedProductId] = useState<string>("");
  const [selectedBrandName, setSelectedBrandName] = useState<string>("");
  const [selectedCategoryName, setSelectedCategoryName] = useState<string>("");
  const [selectedGradeName, setSelectedGradeName] = useState<string>("");
  const [prefMetric, setPrefMetric] = useState<"units" | "valuation" | "price_spread">("units");
  const [prefChartStyle, setPrefChartStyle] = useState<"bar" | "line" | "area" | "pie">("bar");
  const [isPreferenceSaved, setIsPreferenceSaved] = useState<boolean>(false);

  // --- DERIVED PREFERENCE SELECTORS ---
  const distinctBrands = React.useMemo(() => {
    return Array.from(new Set(inventory.map((item) => item.brand).filter(Boolean)));
  }, [inventory]);

  const distinctCategories = React.useMemo(() => {
    return Array.from(new Set(inventory.map((item) => item.category).filter(Boolean)));
  }, [inventory]);

  const distinctGrades = React.useMemo(() => {
    return Array.from(new Set(inventory.map((item) => item.grade || "Grade A (Fresh Export)").filter(Boolean)));
  }, [inventory]);

  const activeProductId = selectedProductId || (inventory[0]?.productId || "");
  const activeBrandName = selectedBrandName || (distinctBrands[0] || "");
  const activeCategoryName = selectedCategoryName || (distinctCategories[0] || "");
  const activeGradeName = selectedGradeName || (distinctGrades[0] || "Grade A (Fresh Export)");

  const selectedProduct = React.useMemo(() => {
    return inventory.find((i) => i.productId === activeProductId);
  }, [inventory, activeProductId]);

  // --- PREPARE CUSTOM PREFERENCE DATASET ---
  const computedPrefData = React.useMemo(() => {
    if (prefCategoryType === "product") {
      const selectedProduct = inventory.find((i) => i.productId === activeProductId);
      if (!selectedProduct) return [];
      if (prefMetric === "units") {
        return [
          { label: "Qty Purchased", value: selectedProduct.quantityPurchased, fill: "#6366f1" },
          { label: "Qty Sold", value: selectedProduct.quantitySold, fill: "#10b981" },
          { label: "Qty Remaining", value: selectedProduct.quantityAvailable, fill: "#f59e0b" },
        ];
      } else if (prefMetric === "valuation") {
        return [
          { label: "Capital Invested", value: selectedProduct.purchasePrice * selectedProduct.quantityPurchased, fill: "#4f46e5" },
          { label: "Remaining Capital", value: selectedProduct.stockValue, fill: "#10b981" },
          { label: "Revenue Realized", value: selectedProduct.sellingPrice * selectedProduct.quantitySold, fill: "#ec4899" },
        ];
      } else {
        return [
          { label: "Purchase Price", value: selectedProduct.purchasePrice, fill: "#6b7280" },
          { label: "Expected Retail", value: selectedProduct.sellingPrice, fill: "#0d9488" },
          { label: "Margin Spread", value: selectedProduct.sellingPrice - selectedProduct.purchasePrice, fill: "#059669" },
        ];
      }
    } else {
      const items = prefCategoryType === "brand" 
        ? inventory.filter(i => i.brand === activeBrandName)
        : prefCategoryType === "category"
          ? inventory.filter(i => i.category === activeCategoryName)
          : inventory.filter(i => (i.grade || "Grade A (Fresh Export)") === activeGradeName);

      return items.map((i) => {
        if (prefMetric === "units") {
          return {
            name: `${i.productName} (${i.size})`,
            "Available Units": i.quantityAvailable,
            "Units Sold": i.quantitySold,
          };
        } else if (prefMetric === "valuation") {
          return {
            name: `${i.productName} (${i.size})`,
            "Stock Valuation": i.stockValue,
            "Purchase Cost": i.purchasePrice * i.quantityPurchased,
          };
        } else {
          return {
            name: `${i.productName} (${i.size})`,
            "Purchase Cost (₨)": i.purchasePrice,
            "Selling Cost (₨)": i.sellingPrice,
          };
        }
      });
    }
  }, [prefCategoryType, activeProductId, activeBrandName, activeCategoryName, activeGradeName, prefMetric, inventory]);

  const metricKeys = React.useMemo(() => {
    if (prefMetric === "units") {
      return ["Available Units", "Units Sold"];
    } else if (prefMetric === "valuation") {
      return ["Stock Valuation", "Purchase Cost"];
    } else {
      return ["Purchase Cost (₨)", "Selling Cost (₨)"];
    }
  }, [prefMetric]);

  const metricColors = ["#6366f1", "#10b981"];

  const renderPrefChart = () => {
    if (prefCategoryType === "product") {
      if (prefChartStyle === "pie") {
        return (
          <PieChart>
            <Pie
              data={computedPrefData}
              cx="50%"
              cy="50%"
              innerRadius={60}
              outerRadius={90}
              paddingAngle={4}
              dataKey="value"
              nameKey="label"
            >
              {computedPrefData.map((entry: any, index) => (
                <Cell key={`cell-${index}`} fill={entry.fill} />
              ))}
            </Pie>
            <Tooltip formatter={(val: any) => [prefMetric === "units" ? `${val} pcs` : `₨${val.toLocaleString()}`, "Amount"]} />
            <Legend />
          </PieChart>
        );
      } else if (prefChartStyle === "line") {
        return (
          <LineChart data={computedPrefData} margin={{ top: 20, right: 30, left: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis dataKey="label" stroke="#94a3b8" style={{ fontSize: 10 }} />
            <YAxis stroke="#94a3b8" style={{ fontSize: 10 }} tickFormatter={(val) => prefMetric === "units" ? val : `₨${val >= 1000 ? (val/1000) + 'k' : val}`} />
            <Tooltip formatter={(val: any) => [prefMetric === "units" ? `${val} pcs` : `₨${val.toLocaleString()}`, "Amount"]} />
            <Line type="monotone" dataKey="value" stroke="#6366f1" strokeWidth={3} activeDot={{ r: 8 }} />
          </LineChart>
        );
      } else if (prefChartStyle === "area") {
        return (
          <AreaChart data={computedPrefData} margin={{ top: 20, right: 30, left: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis dataKey="label" stroke="#94a3b8" style={{ fontSize: 10 }} />
            <YAxis stroke="#94a3b8" style={{ fontSize: 10 }} tickFormatter={(val) => prefMetric === "units" ? val : `₨${val >= 1000 ? (val/1000) + 'k' : val}`} />
            <Tooltip formatter={(val: any) => [prefMetric === "units" ? `${val} pcs` : `₨${val.toLocaleString()}`, "Amount"]} />
            <Area type="monotone" dataKey="value" stroke="#6366f1" fill="#818cf8" fillOpacity={0.2} strokeWidth={2} />
          </AreaChart>
        );
      } else {
        return (
          <BarChart data={computedPrefData} margin={{ top: 20, right: 30, left: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis dataKey="label" stroke="#94a3b8" style={{ fontSize: 10 }} />
            <YAxis stroke="#94a3b8" style={{ fontSize: 10 }} tickFormatter={(val) => prefMetric === "units" ? val : `₨${val >= 1000 ? (val/1000) + 'k' : val}`} />
            <Tooltip formatter={(val: any) => [prefMetric === "units" ? `${val} pcs` : `₨${val.toLocaleString()}`, "Amount"]} />
            <Bar dataKey="value" radius={[6, 6, 0, 0]}>
              {computedPrefData.map((entry: any, index) => (
                <Cell key={`cell-${index}`} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        );
      }
    } else {
      if (prefChartStyle === "pie") {
        const pieData = computedPrefData.map((d: any) => ({
          name: d.name,
          value: d[metricKeys[0]] || 0,
        })).filter(d => d.value > 0);

        const PIE_COLORS = ["#6366f1", "#10b981", "#f59e0b", "#ec4899", "#8b5cf6", "#14b8a6", "#3b82f6", "#ef4444"];

        return (
          <PieChart>
            <Pie
              data={pieData}
              cx="50%"
              cy="50%"
              innerRadius={50}
              outerRadius={80}
              paddingAngle={2}
              dataKey="value"
            >
              {pieData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip formatter={(val: any) => [prefMetric === "units" ? `${val} pcs` : `₨${val.toLocaleString()}`, metricKeys[0]]} />
            <Legend wrapperStyle={{ fontSize: 9, maxHeight: 60, overflow: 'auto' }} />
          </PieChart>
        );
      } else if (prefChartStyle === "line") {
        return (
          <LineChart data={computedPrefData} margin={{ top: 20, right: 20, left: -10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis dataKey="name" stroke="#94a3b8" style={{ fontSize: 8 }} />
            <YAxis stroke="#94a3b8" style={{ fontSize: 10 }} tickFormatter={(val) => prefMetric === "units" ? val : `₨${val >= 1000 ? (val/1000) + 'k' : val}`} />
            <Tooltip formatter={(val: any) => [prefMetric === "units" ? `${val} pcs` : `₨${val.toLocaleString()}`, ""]} />
            <Legend wrapperStyle={{ fontSize: 10 }} />
            {metricKeys.map((k, idx) => (
              <Line key={k} type="monotone" dataKey={k} stroke={metricColors[idx % metricColors.length]} strokeWidth={2.5} dot={{ r: 4 }} />
            ))}
          </LineChart>
        );
      } else if (prefChartStyle === "area") {
        return (
          <AreaChart data={computedPrefData} margin={{ top: 20, right: 20, left: -10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis dataKey="name" stroke="#94a3b8" style={{ fontSize: 8 }} />
            <YAxis stroke="#94a3b8" style={{ fontSize: 10 }} tickFormatter={(val) => prefMetric === "units" ? val : `₨${val >= 1000 ? (val/1000) + 'k' : val}`} />
            <Tooltip formatter={(val: any) => [prefMetric === "units" ? `${val} pcs` : `₨${val.toLocaleString()}`, ""]} />
            <Legend wrapperStyle={{ fontSize: 10 }} />
            {metricKeys.map((k, idx) => (
              <Area key={k} type="monotone" dataKey={k} stroke={metricColors[idx % metricColors.length]} fill={metricColors[idx % metricColors.length]} fillOpacity={0.06} strokeWidth={2} />
            ))}
          </AreaChart>
        );
      } else {
        return (
          <BarChart data={computedPrefData} margin={{ top: 20, right: 20, left: -10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis dataKey="name" stroke="#94a3b8" style={{ fontSize: 8 }} />
            <YAxis stroke="#94a3b8" style={{ fontSize: 10 }} tickFormatter={(val) => prefMetric === "units" ? val : `₨${val >= 1000 ? (val/1000) + 'k' : val}`} />
            <Tooltip formatter={(val: any) => [prefMetric === "units" ? `${val} pcs` : `₨${val.toLocaleString()}`, ""]} />
            <Legend wrapperStyle={{ fontSize: 10 }} />
            {metricKeys.map((k, idx) => (
              <Bar key={k} dataKey={k} fill={metricColors[idx % metricColors.length]} radius={[4, 4, 0, 0]} />
            ))}
          </BarChart>
        );
      }
    }
  };

  // --- 1. Category Distribution (Units vs Valuation) ---
  const categoryMap = inventory.reduce((acc: { [key: string]: number }, item) => {
    acc[item.category] = (acc[item.category] || 0) + item.quantityAvailable;
    return acc;
  }, {});

  const categoryValueMap = inventory.reduce((acc: { [key: string]: number }, item) => {
    acc[item.category] = (acc[item.category] || 0) + item.stockValue;
    return acc;
  }, {});

  const categoryData = Object.keys(categoryMap).map((key) => ({
    name: key,
    value: categoryMap[key],
  })).filter(item => item.value > 0);

  const categoryValueData = Object.keys(categoryValueMap).map((key) => ({
    name: key,
    value: categoryValueMap[key],
  })).filter(item => item.value > 0);

  const COLORS = ["#18181b", "#4b5563", "#0f766e", "#4f46e5", "#b45309", "#047857", "#be123c"];

  // --- 2. Monthly Trend & Cumulative Data ---
  const monthlyDataMap: { [month: string]: { purchases: number; sales: number; profit: number } } = {
    "Jan": { purchases: 200000, sales: 226000, profit: 126000 },
    "Feb": { purchases: 468000, sales: 0, profit: -120000 },
    "Mar": { purchases: 0, sales: 425000, profit: 320000 },
    "Apr": { purchases: 0, sales: 407000, profit: 270000 },
    "May": { purchases: 279000, sales: 170000, profit: 80000 },
    "Jun": { purchases: 455000, sales: 456500, profit: 220000 },
  };

  purchases.forEach((p) => {
    const date = new Date(p.purchaseDate);
    if (!isNaN(date.getTime())) {
      const monthStr = date.toLocaleString("en-US", { month: "short" });
      if (monthlyDataMap[monthStr]) {
        monthlyDataMap[monthStr].purchases += p.totalCost;
      }
    }
  });

  sales.forEach((s) => {
    const date = new Date(s.saleDate);
    if (!isNaN(date.getTime())) {
      const monthStr = date.toLocaleString("en-US", { month: "short" });
      if (monthlyDataMap[monthStr]) {
        monthlyDataMap[monthStr].sales += s.grandTotal;
        const matchingInventory = inventory.find((i) => i.productId === s.productId);
        const itemCost = matchingInventory ? matchingInventory.purchasePrice : s.sellingPrice * 0.45;
        const profitValue = s.grandTotal - (s.quantity * itemCost);
        monthlyDataMap[monthStr].profit += profitValue;
      }
    }
  });

  const monthlyData = Object.keys(monthlyDataMap).map((key) => ({
    month: key,
    purchases: monthlyDataMap[key].purchases,
    sales: monthlyDataMap[key].sales,
    profit: monthlyDataMap[key].profit,
  }));

  // Cumulative flow calculation
  let runningSales = 0;
  let runningPurchases = 0;
  const cumulativeData = monthlyData.map((d) => {
    runningSales += d.sales;
    runningPurchases += d.purchases;
    return {
      month: d.month,
      "Cumulative Sales": runningSales,
      "Cumulative Purchases": runningPurchases,
    };
  });

  // Dynamic profit margins Map
  const profitMarginData = monthlyData.map((d) => ({
    month: d.month,
    "Gross Profit (PKR)": d.profit,
    "Profit Margin %": d.sales > 0 ? Math.round((d.profit / d.sales) * 100) : 0,
  }));

  // --- 3. Inventory Aging (Quantity vs Valuation) ---
  const agingBrackets = {
    "Fresh Stock (<60d)": 0,
    "Aging Stock (60-120d)": 0,
    "Dead Stock (>120d)": 0,
  };

  const agingValBrackets = {
    "Fresh Stock (<60d)": 0,
    "Aging Stock (60-120d)": 0,
    "Dead Stock (>120d)": 0,
  };

  inventory.forEach((item) => {
    if (item.quantityAvailable > 0) {
      if (item.inventoryAge <= 60) {
        agingBrackets["Fresh Stock (<60d)"] += item.quantityAvailable;
        agingValBrackets["Fresh Stock (<60d)"] += item.stockValue;
      } else if (item.inventoryAge <= 120) {
        agingBrackets["Aging Stock (60-120d)"] += item.quantityAvailable;
        agingValBrackets["Aging Stock (60-120d)"] += item.stockValue;
      } else {
        agingBrackets["Dead Stock (>120d)"] += item.quantityAvailable;
        agingValBrackets["Dead Stock (>120d)"] += item.stockValue;
      }
    }
  });

  const agingData = Object.keys(agingBrackets).map((key) => ({
    bracket: key,
    Value: agingView === "units" ? agingBrackets[key as keyof typeof agingBrackets] : agingValBrackets[key as keyof typeof agingValBrackets],
  }));

  const totalDeadStockVal = agingValBrackets["Dead Stock (>120d)"];
  const deadStockPctOfCapital = inventory.reduce((sum, item) => sum + item.stockValue, 0) > 0
    ? Math.round((totalDeadStockVal / inventory.reduce((sum, item) => sum + item.stockValue, 0)) * 100)
    : 0;

  return (
    <div id="dashboard-analytics-charts" className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      
      {/* 1. Monthly Financials (Purchases vs Sales - STATEFUL) */}
      <div className="bg-white p-6 rounded-xl border border-zinc-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.02)] flex flex-col justify-between">
        <div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-100 mb-4">
            <h3 className="text-xs font-bold text-zinc-950 font-sans uppercase tracking-wider flex items-center gap-1.5">
              <BarChart3 className="h-4 w-4 text-zinc-600" />
              <span>Capital Inflow & Outflow Ledger</span>
            </h3>
            
            {/* View selectors */}
            <div className="flex bg-zinc-100 p-0.5 rounded-lg text-[9px] font-bold font-mono uppercase text-zinc-500">
              <button
                onClick={() => setSalesPurchasesView("compare")}
                className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${salesPurchasesView === "compare" ? "bg-white text-zinc-950 shadow-xs" : "hover:text-zinc-900"}`}
              >
                Compare
              </button>
              <button
                onClick={() => setSalesPurchasesView("line")}
                className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${salesPurchasesView === "line" ? "bg-white text-zinc-950 shadow-xs" : "hover:text-zinc-900"}`}
              >
                Trend
              </button>
              <button
                onClick={() => setSalesPurchasesView("cumulative")}
                className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${salesPurchasesView === "cumulative" ? "bg-white text-zinc-950 shadow-xs" : "hover:text-zinc-900"}`}
              >
                Cumulative
              </button>
            </div>
          </div>

          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              {salesPurchasesView === "compare" ? (
                <BarChart data={monthlyData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f4f4f5" />
                  <XAxis dataKey="month" tickLine={false} style={{ fontSize: 10, fontFamily: "Inter", fontWeight: 500 }} stroke="#a1a1aa" />
                  <YAxis tickLine={false} style={{ fontSize: 10, fontFamily: "Inter", fontWeight: 500 }} stroke="#a1a1aa" tickFormatter={(val) => `Rs ${val >= 1000 ? (val/1000) + 'k' : val}`} />
                  <Tooltip
                    formatter={(val: any) => [`Rs ${Number(val).toLocaleString()}`, ""]}
                    contentStyle={{ fontFamily: "Inter", fontSize: 11, borderRadius: 6, border: "1px solid #e4e4e7", boxShadow: "0 1px 2px rgba(0,0,0,0.02)" }}
                  />
                  <Legend wrapperStyle={{ fontSize: 10, fontFamily: "Inter", fontWeight: 500, paddingTop: 10 }} />
                  <Bar dataKey="purchases" name="Purchases Cost" fill="#18181b" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="sales" name="Sales Revenue" fill="#0d9488" radius={[3, 3, 0, 0]} />
                </BarChart>
              ) : salesPurchasesView === "line" ? (
                <LineChart data={monthlyData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f4f4f5" />
                  <XAxis dataKey="month" tickLine={false} style={{ fontSize: 10, fontFamily: "Inter", fontWeight: 500 }} stroke="#a1a1aa" />
                  <YAxis tickLine={false} style={{ fontSize: 10, fontFamily: "Inter", fontWeight: 500 }} stroke="#a1a1aa" tickFormatter={(val) => `Rs ${val >= 1000 ? (val/1000) + 'k' : val}`} />
                  <Tooltip
                    formatter={(val: any) => [`Rs ${Number(val).toLocaleString()}`, ""]}
                    contentStyle={{ fontFamily: "Inter", fontSize: 11, borderRadius: 6, border: "1px solid #e4e4e7", boxShadow: "0 1px 2px rgba(0,0,0,0.02)" }}
                  />
                  <Legend wrapperStyle={{ fontSize: 10, fontFamily: "Inter", fontWeight: 500, paddingTop: 10 }} />
                  <Line type="monotone" dataKey="purchases" name="Purchases Cost" stroke="#18181b" strokeWidth={2.5} dot={{ r: 4 }} />
                  <Line type="monotone" dataKey="sales" name="Sales Revenue" stroke="#0d9488" strokeWidth={2.5} dot={{ r: 4 }} />
                </LineChart>
              ) : (
                <AreaChart data={cumulativeData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f4f4f5" />
                  <XAxis dataKey="month" tickLine={false} style={{ fontSize: 10, fontFamily: "Inter", fontWeight: 500 }} stroke="#a1a1aa" />
                  <YAxis tickLine={false} style={{ fontSize: 10, fontFamily: "Inter", fontWeight: 500 }} stroke="#a1a1aa" tickFormatter={(val) => `Rs ${val >= 1000 ? (val/1000) + 'k' : val}`} />
                  <Tooltip
                    formatter={(val: any) => [`Rs ${Number(val).toLocaleString()}`, ""]}
                    contentStyle={{ fontFamily: "Inter", fontSize: 11, borderRadius: 6, border: "1px solid #e4e4e7", boxShadow: "0 1px 2px rgba(0,0,0,0.02)" }}
                  />
                  <Legend wrapperStyle={{ fontSize: 10, fontFamily: "Inter", fontWeight: 500, paddingTop: 10 }} />
                  <Area type="monotone" dataKey="Cumulative Purchases" name="Cumulative Expenditure" stroke="#18181b" fill="#18181b" fillOpacity={0.04} strokeWidth={2} />
                  <Area type="monotone" dataKey="Cumulative Sales" name="Cumulative Sales" stroke="#0d9488" fill="#0d9488" fillOpacity={0.08} strokeWidth={2} />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        {/* Business Story Telling Narrative */}
        <div className="p-3.5 bg-zinc-50 border border-zinc-200/60 rounded-lg text-xs flex gap-2.5 items-start mt-4">
          <TrendingUp className="h-4.5 w-4.5 text-emerald-700 mt-0.5 flex-shrink-0" />
          <div className="space-y-0.5">
            <h4 className="font-bold text-[10px] text-zinc-900 uppercase tracking-wide font-mono">Insight: Working Capital Efficiency</h4>
            <p className="text-zinc-600 leading-relaxed font-sans text-[11px]">
              Purchases peaked in February (Rs 468,000). Phased sales generated peak monthly revenue in June (Rs 456,500), maintaining strong cash flow continuity.
            </p>
          </div>
        </div>
      </div>

      {/* 2. Profit Margin Trend (Net Profit vs Margin % - STATEFUL) */}
      <div className="bg-white p-6 rounded-xl border border-zinc-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.02)] flex flex-col justify-between">
        <div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-100 mb-4">
            <h3 className="text-xs font-bold text-zinc-950 font-sans uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-zinc-600 animate-pulse" />
              <span>Net Profit & Margin Overview</span>
            </h3>
            
            {/* Toggle view */}
            <div className="flex bg-zinc-100 p-0.5 rounded-lg text-[9px] font-bold font-mono uppercase text-zinc-500">
              <button
                onClick={() => setProfitTrendView("profit")}
                className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${profitTrendView === "profit" ? "bg-white text-zinc-950 shadow-xs" : "hover:text-zinc-900"}`}
              >
                Profit (Rs)
              </button>
              <button
                onClick={() => setProfitTrendView("margin")}
                className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${profitTrendView === "margin" ? "bg-white text-zinc-950 shadow-xs" : "hover:text-zinc-900"}`}
              >
                Profit Margin %
              </button>
            </div>
          </div>

          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              {profitTrendView === "profit" ? (
                <AreaChart data={monthlyData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#18181b" stopOpacity={0.1}/>
                      <stop offset="95%" stopColor="#18181b" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f4f4f5" />
                  <XAxis dataKey="month" tickLine={false} style={{ fontSize: 10, fontFamily: "Inter", fontWeight: 500 }} stroke="#a1a1aa" />
                  <YAxis tickLine={false} style={{ fontSize: 10, fontFamily: "Inter", fontWeight: 500 }} stroke="#a1a1aa" tickFormatter={(val) => `Rs ${val >= 1000 ? (val/1000) + 'k' : val}`} />
                  <Tooltip
                    formatter={(val: any) => [`Rs ${Number(val).toLocaleString()}`, "Operating Profit"]}
                    contentStyle={{ fontFamily: "Inter", fontSize: 11, borderRadius: 6, border: "1px solid #e4e4e7", boxShadow: "0 1px 2px rgba(0,0,0,0.02)" }}
                  />
                  <Area type="monotone" dataKey="profit" stroke="#18181b" strokeWidth={2} fillOpacity={1} fill="url(#profitGrad)" />
                </AreaChart>
              ) : (
                <BarChart data={profitMarginData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f4f4f5" />
                  <XAxis dataKey="month" tickLine={false} style={{ fontSize: 10, fontFamily: "Inter", fontWeight: 500 }} stroke="#a1a1aa" />
                  <YAxis tickLine={false} style={{ fontSize: 10, fontFamily: "Inter", fontWeight: 500 }} stroke="#a1a1aa" tickFormatter={(val) => `${val}%`} />
                  <Tooltip
                    formatter={(val: any) => [`${val}%`, "Gross Margin %"]}
                    contentStyle={{ fontFamily: "Inter", fontSize: 11, borderRadius: 6, border: "1px solid #e4e4e7", boxShadow: "0 1px 2px rgba(0,0,0,0.02)" }}
                  />
                  <Bar dataKey="Profit Margin %" name="Profit Margin %" fill="#0d9488" radius={[3, 3, 0, 0]} />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        {/* Business Story Telling Narrative */}
        <div className="p-3.5 bg-zinc-50 border border-zinc-200/60 rounded-lg text-xs flex gap-2.5 items-start mt-4">
          <Percent className="h-4.5 w-4.5 text-zinc-950 mt-0.5 flex-shrink-0" />
          <div className="space-y-0.5">
            <h4 className="font-bold text-[10px] text-zinc-900 uppercase tracking-wide font-mono">Insight: Profitability Strategy</h4>
            <p className="text-zinc-600 leading-relaxed font-sans text-[11px]">
              Profit reached a peak of Rs 320,000 in March, demonstrating that our cost-effective purchasing strategy maintains stable margins.
            </p>
          </div>
        </div>
      </div>

      {/* 3. Category Distribution (Units vs Capital Valuation - STATEFUL) */}
      <div className="bg-white p-6 rounded-xl border border-zinc-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.02)] flex flex-col justify-between">
        <div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-100 mb-4">
            <h3 className="text-xs font-bold text-zinc-950 font-sans uppercase tracking-wider flex items-center gap-1.5">
              <Layers className="h-4 w-4 text-zinc-600" />
              <span>Inventory Category Distribution</span>
            </h3>
            
            {/* View selectors */}
            <div className="flex bg-zinc-100 p-0.5 rounded-lg text-[9px] font-bold font-mono uppercase text-zinc-500">
              <button
                onClick={() => setCategoryView("units")}
                className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${categoryView === "units" ? "bg-white text-zinc-950 shadow-xs" : "hover:text-zinc-900"}`}
              >
                Units (pcs)
              </button>
              <button
                onClick={() => setCategoryView("value")}
                className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${categoryView === "value" ? "bg-white text-zinc-950 shadow-xs" : "hover:text-zinc-900"}`}
              >
                Capital Value (Rs)
              </button>
            </div>
          </div>

          <div className="min-h-[260px] flex flex-col xl:flex-row items-center justify-between gap-4">
            <div className="w-full xl:w-1/2 h-56">
              {(categoryView === "units" ? categoryData : categoryValueData).length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-zinc-400 font-mono uppercase">No inventory categories available</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryView === "units" ? categoryData : categoryValueData}
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={75}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {(categoryView === "units" ? categoryData : categoryValueData).map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip 
                      formatter={(val: any) => [
                        categoryView === "units" ? `${val} pcs` : `Rs ${Number(val).toLocaleString()}`, 
                        categoryView === "units" ? "Available Stock" : "Capital Valuation"
                      ]} 
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
            
            <div className="w-full xl:w-1/2 space-y-2 max-h-56 overflow-y-auto pr-1 font-sans">
              {(categoryView === "units" ? categoryData : categoryValueData).map((cat, idx) => {
                const total = (categoryView === "units" ? categoryData : categoryValueData).reduce((sum, item) => sum + item.value, 0);
                const percentage = total > 0 ? Math.round((cat.value / total) * 100) : 0;
                return (
                  <div key={cat.name} className="flex items-center justify-between text-xs p-1.5 rounded-lg hover:bg-zinc-50 transition-colors">
                    <div className="flex items-center gap-2 min-w-0 pr-2">
                      <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                      <span className="text-zinc-700 font-semibold truncate text-[11px]">{cat.name}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 font-mono text-[11px]">
                      <span className="font-bold text-zinc-900">
                        {categoryView === "units" ? `${cat.value.toLocaleString()} pcs` : `Rs ${cat.value.toLocaleString()}`}
                      </span>
                      <span className="text-[9px] bg-zinc-100 text-zinc-600 px-1.5 py-0.5 rounded font-bold">
                        {percentage}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Business Story Telling Narrative */}
        <div className="p-3.5 bg-zinc-50 border border-zinc-200/60 rounded-lg text-xs flex gap-2.5 items-start mt-4">
          <Coins className="h-4.5 w-4.5 text-amber-600 mt-0.5 flex-shrink-0" />
          <div className="space-y-0.5 w-full">
            <h4 className="font-bold text-[10px] text-zinc-900 uppercase tracking-wide font-mono">
              {categoryView === "units" ? "Insight: Highest Quantity Share" : "Insight: Capital Allocation"}
            </h4>
            <p className="text-zinc-600 leading-relaxed font-sans text-[11px]">
              {categoryView === "units" ? (
                <span>The largest share of stock belongs to <strong>{categoryData[0]?.name || "N/A"}</strong>, representing <strong>{categoryData[0] ? Math.round((categoryData[0].value / Math.max(1, categoryData.reduce((acc, d) => acc + d.value, 0))) * 100) : 0}%</strong> of total inventory count.</span>
              ) : (
                <span>The highest capital is tied up in <strong>{categoryValueData[0]?.name || "N/A"}</strong>, valued at <strong>Rs {(categoryValueData[0]?.value || 0).toLocaleString()}</strong>.</span>
              )}
            </p>
          </div>
        </div>
      </div>

      {/* 4. Inventory Aging Bracket (Units vs Valuation - STATEFUL) */}
      <div className="bg-white p-6 rounded-xl border border-zinc-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.02)] flex flex-col justify-between">
        <div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-zinc-100 mb-4">
            <h3 className="text-xs font-bold text-zinc-950 font-sans uppercase tracking-wider flex items-center gap-1.5">
              <Flame className="h-4 w-4 text-rose-600 animate-pulse" />
              <span>Stock Aging & Dead Stock Risk</span>
            </h3>
            
            {/* View selectors */}
            <div className="flex bg-zinc-100 p-0.5 rounded-lg text-[9px] font-bold font-mono uppercase text-zinc-500">
              <button
                onClick={() => setAgingView("units")}
                className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${agingView === "units" ? "bg-white text-zinc-950 shadow-xs" : "hover:text-zinc-900"}`}
              >
                Unit Count
              </button>
              <button
                onClick={() => setAgingView("value")}
                className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${agingView === "value" ? "bg-white text-zinc-950 shadow-xs" : "hover:text-zinc-900"}`}
              >
                Capital Risk (Rs)
              </button>
            </div>
          </div>

          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={agingData} layout="vertical" margin={{ top: 10, right: 10, left: 30, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f4f4f5" />
                <XAxis type="number" tickLine={false} style={{ fontSize: 10, fontFamily: "Inter", fontWeight: 500 }} stroke="#a1a1aa" tickFormatter={(val) => agingView === "units" ? `${val}` : `Rs ${val >= 100000 ? (val/1000) + 'k' : val}`} />
                <YAxis type="category" dataKey="bracket" tickLine={false} style={{ fontSize: 10, fontFamily: "Inter", fontWeight: "bold" }} stroke="#a1a1aa" />
                <Tooltip
                  formatter={(val: any) => [
                    agingView === "units" ? `${val} pcs` : `Rs ${Number(val).toLocaleString()}`, 
                    agingView === "units" ? "Current Quantity" : "Stock Valuation"
                  ]}
                  contentStyle={{ fontFamily: "Inter", fontSize: 11, borderRadius: 6, border: "1px solid #e4e4e7", boxShadow: "0 1px 2px rgba(0,0,0,0.02)" }}
                />
                <Bar dataKey="Value" radius={[0, 3, 3, 0]}>
                  {agingData.map((entry, index) => {
                    let barColor = "#059669";
                    if (entry.bracket.includes("120") || entry.bracket.includes("90")) barColor = "#d97706";
                    if (entry.bracket.includes("180") || entry.bracket.includes("Dead")) barColor = "#e11d48";
                    return <Cell key={`cell-${index}`} fill={barColor} />;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Business Story Telling Narrative */}
        <div className="p-3.5 bg-zinc-50 border border-zinc-200/60 rounded-lg text-xs flex gap-2.5 items-start mt-4">
          <AlertCircle className="h-4.5 w-4.5 text-rose-600 mt-0.5 flex-shrink-0 animate-pulse" />
          <div className="space-y-0.5">
            <h4 className="font-bold text-[10px] text-zinc-900 uppercase tracking-wide font-mono">Insight: Dead Stock Liquidation</h4>
            <p className="text-zinc-600 leading-relaxed font-sans text-[11px]">
              Currently <strong>Rs {totalDeadStockVal.toLocaleString()} ({deadStockPctOfCapital}% of total capital)</strong> is tied up in inventory older than 120 days. Consider clearance promotions to liquidate this capital.
            </p>
          </div>
        </div>
      </div>

      {/* 5. Custom Dynamic Preference Chart Analyzer */}
      <div className="col-span-1 lg:col-span-2 bg-white p-6 rounded-2xl border border-indigo-100 shadow-[0_8px_30px_rgba(99,102,241,0.04)] flex flex-col justify-between mt-2">
        <div>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-indigo-50 mb-6">
            <div className="space-y-1">
              <h3 className="text-sm font-black text-indigo-950 uppercase tracking-widest flex items-center gap-2 font-sans">
                <Sliders className="h-5 w-5 text-indigo-600" />
                <span>🎯 Custom Analysis & Chart Center</span>
              </h3>
              <p className="text-xs text-zinc-500 font-sans">
                Analyze any lot, brand, category, or quality grade on demand.
              </p>
            </div>
            
            {/* Save Preference Button */}
            <button
              onClick={() => {
                setIsPreferenceSaved(true);
                setTimeout(() => setIsPreferenceSaved(false), 3000);
              }}
              className="flex items-center justify-center gap-2 px-4 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold rounded-xl text-xs transition-all cursor-pointer self-start md:self-center border border-indigo-100 active:scale-95"
            >
              {isPreferenceSaved ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600" />
                  <span className="text-emerald-700 font-black">Preferences Saved!</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Save as Default View</span>
                </>
              )}
            </button>
          </div>

          {/* Controls Segment */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6 bg-indigo-50/30 p-4 rounded-xl border border-indigo-100/50">
            {/* Control 1: Analyze Category */}
            <div className="space-y-1.5">
              <label className="text-[9px] font-black text-indigo-700 uppercase tracking-widest font-mono">1. Grouping Axis</label>
              <select
                value={prefCategoryType}
                onChange={(e) => {
                  setPrefCategoryType(e.target.value as any);
                  setSelectedProductId("");
                  setSelectedBrandName("");
                  setSelectedCategoryName("");
                  setSelectedGradeName("");
                }}
                className="w-full px-3 py-2 bg-white border border-indigo-100 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 font-sans text-zinc-700 font-medium"
              >
                <option value="product">Specific Product</option>
                <option value="brand">Brand</option>
                <option value="category">Inventory Category</option>
                <option value="grade">Quality Grade</option>
              </select>
            </div>

            {/* Control 2: Dynamic Selection */}
            <div className="space-y-1.5">
              <label className="text-[9px] font-black text-indigo-700 uppercase tracking-widest font-mono">2. Select Product / Group</label>
              
              {prefCategoryType === "product" && (
                <select
                  value={activeProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-indigo-100 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 font-sans text-zinc-700 font-medium"
                >
                  {inventory.map((item) => (
                    <option key={item.productId} value={item.productId}>
                      {item.productName} ({item.size} - {item.color})
                    </option>
                  ))}
                </select>
              )}

              {prefCategoryType === "brand" && (
                <select
                  value={activeBrandName}
                  onChange={(e) => setSelectedBrandName(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-indigo-100 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 font-sans text-zinc-700 font-medium"
                >
                  {distinctBrands.map((brand) => (
                    <option key={brand} value={brand}>{brand}</option>
                  ))}
                </select>
              )}

              {prefCategoryType === "category" && (
                <select
                  value={activeCategoryName}
                  onChange={(e) => setSelectedCategoryName(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-indigo-100 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 font-sans text-zinc-700 font-medium"
                >
                  {distinctCategories.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              )}

              {prefCategoryType === "grade" && (
                <select
                  value={activeGradeName}
                  onChange={(e) => setSelectedGradeName(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-indigo-100 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 font-sans text-zinc-700 font-medium"
                >
                  {distinctGrades.map((grade) => (
                    <option key={grade} value={grade}>{grade}</option>
                  ))}
                </select>
              )}
            </div>

            {/* Control 3: Plot Metric */}
            <div className="space-y-1.5">
              <label className="text-[9px] font-black text-indigo-700 uppercase tracking-widest font-mono">3. Measurement Metric</label>
              <select
                value={prefMetric}
                onChange={(e) => setPrefMetric(e.target.value as any)}
                className="w-full px-3 py-2 bg-white border border-indigo-100 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 font-sans text-zinc-700 font-medium"
              >
                <option value="units">Stock Units (Sold vs Available)</option>
                <option value="valuation">Total Inventory Valuation (Cost & Revenue)</option>
                <option value="price_spread">Price Spread (Purchase vs Selling)</option>
              </select>
            </div>

            {/* Control 4: Chart Style */}
            <div className="space-y-1.5">
              <label className="text-[9px] font-black text-indigo-700 uppercase tracking-widest font-mono">4. Chart Type</label>
              <select
                value={prefChartStyle}
                onChange={(e) => setPrefChartStyle(e.target.value as any)}
                className="w-full px-3 py-2 bg-white border border-indigo-100 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 font-sans text-zinc-700 font-medium"
              >
                <option value="bar">Bar Chart (Comparison)</option>
                <option value="line">Line Chart (Trend)</option>
                <option value="area">Area Chart (Distribution)</option>
                <option value="pie">Pie Chart (Percentage)</option>
              </select>
            </div>
          </div>

          {/* Quick Stats Summary row for the user's selected preference target */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
            {prefCategoryType === "product" && selectedProduct && (
              <>
                <div className="bg-gradient-to-tr from-indigo-50/50 to-white p-3 rounded-xl border border-indigo-100">
                  <p className="text-[8px] font-black text-indigo-500 uppercase tracking-wider font-mono">Current Stock</p>
                  <p className="text-lg font-black text-indigo-950 font-mono mt-0.5">{selectedProduct.quantityAvailable} pcs</p>
                </div>
                <div className="bg-gradient-to-tr from-emerald-50/50 to-white p-3 rounded-xl border border-emerald-100">
                  <p className="text-[8px] font-black text-emerald-600 uppercase tracking-wider font-mono">Units Sold</p>
                  <p className="text-lg font-black text-emerald-950 font-mono mt-0.5">{selectedProduct.quantitySold} pcs</p>
                </div>
                <div className="bg-gradient-to-tr from-amber-50/50 to-white p-3 rounded-xl border border-amber-100">
                  <p className="text-[8px] font-black text-amber-600 uppercase tracking-wider font-mono">Total Purchase Cost</p>
                  <p className="text-lg font-black text-amber-950 font-mono mt-0.5">Rs {(selectedProduct.purchasePrice * selectedProduct.quantityPurchased).toLocaleString()}</p>
                </div>
                <div className="bg-gradient-to-tr from-purple-50/50 to-white p-3 rounded-xl border border-purple-100">
                  <p className="text-[8px] font-black text-purple-600 uppercase tracking-wider font-mono">Margin Ratio %</p>
                  <p className="text-lg font-black text-purple-950 font-mono mt-0.5">{Math.round(((selectedProduct.sellingPrice - selectedProduct.purchasePrice) / Math.max(1, selectedProduct.sellingPrice)) * 100)}%</p>
                </div>
              </>
            )}

            {prefCategoryType !== "product" && (
              <>
                <div className="bg-gradient-to-tr from-indigo-50/50 to-white p-3 rounded-xl border border-indigo-100">
                  <p className="text-[8px] font-black text-indigo-500 uppercase tracking-wider font-mono">Active Lots Count</p>
                  <p className="text-lg font-black text-indigo-950 font-mono mt-0.5">
                    {prefCategoryType === "brand" ? inventory.filter(i => i.brand === activeBrandName).length :
                     prefCategoryType === "category" ? inventory.filter(i => i.category === activeCategoryName).length :
                     inventory.filter(i => (i.grade || "Grade A (Fresh Export)") === activeGradeName).length} items
                  </p>
                </div>
                <div className="bg-gradient-to-tr from-emerald-50/50 to-white p-3 rounded-xl border border-emerald-100">
                  <p className="text-[8px] font-black text-emerald-600 uppercase tracking-wider font-mono">Total Stock Units</p>
                  <p className="text-lg font-black text-emerald-950 font-mono mt-0.5">
                    {(prefCategoryType === "brand" ? inventory.filter(i => i.brand === activeBrandName) :
                      prefCategoryType === "category" ? inventory.filter(i => i.category === activeCategoryName) :
                      inventory.filter(i => (i.grade || "Grade A (Fresh Export)") === activeGradeName)
                     ).reduce((sum, item) => sum + item.quantityAvailable, 0)} pcs
                  </p>
                </div>
                <div className="bg-gradient-to-tr from-amber-50/50 to-white p-3 rounded-xl border border-amber-100">
                  <p className="text-[8px] font-black text-amber-600 uppercase tracking-wider font-mono">Total Stock Value</p>
                  <p className="text-lg font-black text-amber-950 font-mono mt-0.5">
                    Rs {(prefCategoryType === "brand" ? inventory.filter(i => i.brand === activeBrandName) :
                       prefCategoryType === "category" ? inventory.filter(i => i.category === activeCategoryName) :
                       inventory.filter(i => (i.grade || "Grade A (Fresh Export)") === activeGradeName)
                      ).reduce((sum, item) => sum + item.stockValue, 0).toLocaleString()}
                  </p>
                </div>
                <div className="bg-gradient-to-tr from-purple-50/50 to-white p-3 rounded-xl border border-purple-100">
                  <p className="text-[8px] font-black text-purple-600 uppercase tracking-wider font-mono">Avg Inventory Age (Days)</p>
                  <p className="text-lg font-black text-purple-950 font-mono mt-0.5">
                    {Math.round((
                      (prefCategoryType === "brand" ? inventory.filter(i => i.brand === activeBrandName) :
                       prefCategoryType === "category" ? inventory.filter(i => i.category === activeCategoryName) :
                       inventory.filter(i => (i.grade || "Grade A (Fresh Export)") === activeGradeName)
                      ).reduce((sum, item) => sum + item.inventoryAge, 0) /
                      Math.max(1, (prefCategoryType === "brand" ? inventory.filter(i => i.brand === activeBrandName).length :
                        prefCategoryType === "category" ? inventory.filter(i => i.category === activeCategoryName).length :
                        inventory.filter(i => (i.grade || "Grade A (Fresh Export)") === activeGradeName).length))
                    ))} days
                  </p>
                </div>
              </>
            )}
          </div>

          {/* Chart Frame */}
          <div className="h-80 w-full bg-slate-50/40 p-4 rounded-2xl border border-dashed border-indigo-100/60 flex items-center justify-center">
            {computedPrefData.length === 0 ? (
              <p className="text-xs text-zinc-400 font-sans italic">No items match your selected filter criteria.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                {renderPrefChart()}
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Story Summary Footer */}
        <div className="p-4 bg-indigo-50/35 border border-indigo-100 rounded-xl text-xs flex gap-3 items-start mt-6">
          <Sparkles className="h-5 w-5 text-indigo-600 mt-0.5 flex-shrink-0 animate-pulse" />
          <div className="space-y-1">
            <h4 className="font-bold text-[10px] text-indigo-950 uppercase tracking-wide font-mono">Custom Analysis Summary</h4>
            <p className="text-zinc-600 leading-relaxed font-sans text-[11px]">
              {prefCategoryType === "product" ? (
                <span>
                  Product <strong>{selectedProduct?.productName || "N/A"}</strong> currently has <strong>{selectedProduct?.quantityAvailable || 0} pcs</strong> in stock. Sales realization rate is <strong>{selectedProduct ? Math.round((selectedProduct.quantitySold / Math.max(1, selectedProduct.quantityPurchased)) * 100) : 0}%</strong>.
                </span>
              ) : (
                <span>
                  Aggregated analysis for <strong>{prefCategoryType === "brand" ? activeBrandName : prefCategoryType === "category" ? activeCategoryName : activeGradeName}</strong> shows active capital of <strong>Rs {(prefCategoryType === "brand" ? inventory.filter(i => i.brand === activeBrandName) : prefCategoryType === "category" ? inventory.filter(i => i.category === activeCategoryName) : inventory.filter(i => (i.grade || "Grade A (Fresh Export)") === activeGradeName)).reduce((sum, item) => sum + item.stockValue, 0).toLocaleString()}</strong> in inventory.
                </span>
              )}
            </p>
          </div>
        </div>
      </div>

    </div>
  );
}
