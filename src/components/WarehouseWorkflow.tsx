import React, { useState, useEffect } from "react";
import {
  Package,
  Layers,
  CheckCircle2,
  Wrench,
  Shirt,
  Scissors,
  Tag,
  AlertTriangle,
  Sparkles,
  PlusCircle,
  Clock,
  Check,
  ArrowRight,
  TrendingUp,
  FileSpreadsheet,
  Filter,
  Search,
  ChevronDown,
  Info
} from "lucide-react";
import { WarehouseProcessingEntry, Supplier, InventoryItem } from "../types";

interface WarehouseWorkflowProps {
  suppliers: Supplier[];
  inventory: InventoryItem[];
  onAddInventoryItem?: (item: Partial<InventoryItem>) => void;
  showToast?: (type: "success" | "error" | "info", message: string) => void;
  isAuthenticated?: boolean;
}

const STORAGE_KEY = "raza_warehouse_processing_entries_v1";

const INITIAL_DEMO_ENTRIES: WarehouseProcessingEntry[] = [
  {
    id: "WH-2026-001",
    entryDate: "2026-08-11",
    lotNumber: "LOT-8842 (Export Oversized Hoodies)",
    supplier: "Al-Karam Textile Mills",
    garmentCategory: "Hoodies & Jackets",
    unpackedBags: 5,
    totalPcs: 2000, // 5 bags * 400 pcs
    checkingOkA: 1400,
    rafooPcs: 200,
    washPcs: 200,
    washType: "BW",
    altrPcs: 100,
    clrPcs: 60,
    rejPcs: 40,
    yieldedGradeA: 320,
    yieldedGradeB: 150,
    yieldedReject: 30,
    status: "Completed",
    remarks: "Bleach wash completed successfully with high A-grade yield."
  },
  {
    id: "WH-2026-002",
    entryDate: "2026-08-12",
    lotNumber: "LOT-9102 (Slim Denim Pants)",
    supplier: "Gul Ahmed Fabric Ltd",
    garmentCategory: "Denim & Trousers",
    unpackedBags: 3,
    totalPcs: 1200, // 3 bags * 400 pcs
    checkingOkA: 780,
    rafooPcs: 150,
    washPcs: 120,
    washType: "InHouse",
    altrPcs: 90,
    clrPcs: 40,
    rejPcs: 20,
    yieldedGradeA: 0,
    yieldedGradeB: 0,
    yieldedReject: 0,
    status: "In-Processing",
    remarks: "Currently in In-House wash & Rafoo mending process."
  }
];

export const WarehouseWorkflow: React.FC<WarehouseWorkflowProps> = ({
  suppliers,
  inventory,
  showToast,
  isAuthenticated = false
}) => {
  const [entries, setEntries] = useState<WarehouseProcessingEntry[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error("Failed to load warehouse processing entries", e);
    }
    return INITIAL_DEMO_ENTRIES;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch (e) {
      console.error("Failed to save warehouse entries", e);
    }
  }, [entries]);

  // Modal Control State
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [selectedEntryForYield, setSelectedEntryForYield] = useState<WarehouseProcessingEntry | null>(null);
  const [activeTab, setActiveTab] = useState<"diagram" | "daily-entries" | "processing-yield">("diagram");

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("ALL");

  // New Daily Unpacked Bag Entry Form State
  const [lotNumber, setLotNumber] = useState("");
  const [supplierName, setSupplierName] = useState(suppliers[0]?.name || "Al-Karam Textile Mills");
  const [category, setCategory] = useState("Denim & Trousers");
  const [unpackedBags, setUnpackedBags] = useState<number>(2); // Default 2 bags = 800 pcs
  const [checkingOkA, setCheckingOkA] = useState<number>(500);
  const [rafooPcs, setRafooPcs] = useState<number>(100);
  const [washPcs, setWashPcs] = useState<number>(100);
  const [washType, setWashType] = useState<"BW" | "InHouse" | "Both">("BW");
  const [altrPcs, setAltrPcs] = useState<number>(50);
  const [clrPcs, setClrPcs] = useState<number>(30);
  const [rejPcs, setRejPcs] = useState<number>(20);
  const [remarks, setRemarks] = useState("");

  // Post-Process Yield Modal Form State
  const [yieldA, setYieldA] = useState<number>(0);
  const [yieldB, setYieldB] = useState<number>(0);
  const [yieldRej, setYieldRej] = useState<number>(0);

  const totalCalculatedPcs = unpackedBags * 400;
  const currentAllocatedPcs = checkingOkA + rafooPcs + washPcs + altrPcs + clrPcs + rejPcs;
  const isAllocationValid = currentAllocatedPcs === totalCalculatedPcs;

  // Handle Form Submission for New Daily Unpacked Entry
  const handleCreateEntry = (e: React.FormEvent) => {
    e.preventDefault();

    if (!isAuthenticated) {
      if (showToast) {
        showToast("error", "Access Denied: Authentication required to log daily unpacked bags.");
      }
      return;
    }

    if (!isAllocationValid) {
      if (showToast) {
        showToast("error", `Allocation total (${currentAllocatedPcs} pcs) must match Unpacked Bags total (${totalCalculatedPcs} pcs @ 400 pcs/bag).`);
      }
      return;
    }

    const newEntry: WarehouseProcessingEntry = {
      id: `WH-2026-${String(entries.length + 1).padStart(3, "0")}`,
      entryDate: new Date().toISOString().split("T")[0],
      lotNumber: lotNumber || `LOT-${Math.floor(1000 + Math.random() * 9000)} (Unpacked Garments)`,
      supplier: supplierName,
      garmentCategory: category,
      unpackedBags,
      totalPcs: totalCalculatedPcs,
      checkingOkA,
      rafooPcs,
      washPcs,
      washType,
      altrPcs,
      clrPcs,
      rejPcs,
      yieldedGradeA: 0,
      yieldedGradeB: 0,
      yieldedReject: 0,
      status: (rafooPcs > 0 || washPcs > 0 || altrPcs > 0) ? "In-Processing" : "Completed",
      remarks
    };

    setEntries([newEntry, ...entries]);
    setIsNewModalOpen(false);
    resetForm();
    if (showToast) {
      showToast("success", `Unpacked entry logged successfully for ${totalCalculatedPcs} pcs (${unpackedBags} bags).`);
    }
  };

  const resetForm = () => {
    setLotNumber("");
    setUnpackedBags(2);
    setCheckingOkA(500);
    setRafooPcs(100);
    setWashPcs(100);
    setWashType("BW");
    setAltrPcs(50);
    setClrPcs(30);
    setRejPcs(20);
    setRemarks("");
  };

  // Handle Recording Yield from Mending / Washing / Alteration
  const handleSaveYield = (e: React.FormEvent) => {
    e.preventDefault();

    if (!isAuthenticated) {
      if (showToast) {
        showToast("error", "Access Denied: Authentication required to record warehouse yields.");
      }
      return;
    }

    if (!selectedEntryForYield) return;

    const inProcessTotal = selectedEntryForYield.rafooPcs + selectedEntryForYield.washPcs + selectedEntryForYield.altrPcs;
    const userYieldTotal = yieldA + yieldB + yieldRej;

    if (userYieldTotal > inProcessTotal) {
      if (showToast) {
        showToast("error", `Total yield (${userYieldTotal} pcs) cannot exceed items sent to processing (${inProcessTotal} pcs).`);
      }
      return;
    }

    setEntries(
      entries.map((item) =>
        item.id === selectedEntryForYield.id
          ? {
              ...item,
              yieldedGradeA: yieldA,
              yieldedGradeB: yieldB,
              yieldedReject: yieldRej,
              status: "Completed"
            }
          : item
      )
    );

    setSelectedEntryForYield(null);
    if (showToast) {
      showToast("success", `Secondary checking yield recorded for ${selectedEntryForYield.id}. Status updated to Completed.`);
    }
  };

  // Analytics Summaries
  const totalUnpackedBagsCount = entries.reduce((acc, curr) => acc + curr.unpackedBags, 0);
  const totalUnpackedPcsCount = entries.reduce((acc, curr) => acc + curr.totalPcs, 0);
  const totalStraightOkAPcs = entries.reduce((acc, curr) => acc + curr.checkingOkA, 0);
  const totalInProcessPcs = entries.reduce(
    (acc, curr) => (curr.status === "In-Processing" ? acc + curr.rafooPcs + curr.washPcs + curr.altrPcs : acc),
    0
  );
  const totalYieldedGradeA = entries.reduce((acc, curr) => acc + curr.yieldedGradeA, 0);
  const totalYieldedGradeB = entries.reduce((acc, curr) => acc + curr.yieldedGradeB, 0); // Local term B (export quality)
  const totalExportReadyPcs = totalStraightOkAPcs + totalYieldedGradeA + totalYieldedGradeB;

  // Filtered List
  const filteredEntries = entries.filter((e) => {
    const matchesSearch =
      e.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.lotNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.supplier.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.garmentCategory.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = filterStatus === "ALL" || e.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Upper Module Title Bar */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-3xl p-6 shadow-xl border border-indigo-900/40 relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-96 bg-[radial-gradient(circle_at_30%_30%,rgba(99,102,241,0.15),transparent)] pointer-events-none" />
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <span className="px-2.5 py-1 bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 rounded-lg text-[10px] font-mono font-bold uppercase tracking-wider">
                Raza &amp; Co Warehouse SOP
              </span>
              <span className="px-2.5 py-1 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-lg text-[10px] font-mono font-bold uppercase tracking-wider flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3" /> Standard 400 Pcs / Bag
              </span>
            </div>
            <h1 className="text-xl md:text-2xl font-black tracking-tight text-white font-sans">
              Warehouse Quality &amp; Inventory Receiving Flow
            </h1>
            <p className="text-xs text-slate-300 max-w-2xl font-sans leading-relaxed">
              Track daily unpacked bags arriving at warehouse checking station, 6-channel quality distribution, secondary mending/washing/alteration, and Grade A / Grade B yields.
            </p>
          </div>

          <button
            onClick={() => setIsNewModalOpen(true)}
            className="px-5 py-3 bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 text-white text-xs font-black rounded-2xl shadow-lg shadow-indigo-500/25 flex items-center justify-center gap-2 transition-all scale-100 hover:scale-[1.02] cursor-pointer shrink-0 font-sans uppercase tracking-wider"
          >
            <PlusCircle className="h-4 w-4" />
            <span>Log Daily Unpacked Bags</span>
          </button>
        </div>

        {/* Top Summary KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6 pt-6 border-t border-slate-800/80">
          <div className="bg-slate-800/60 backdrop-blur-md border border-slate-700/60 p-3.5 rounded-2xl space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Unpacked Bags Logged</span>
            <div className="flex items-baseline justify-between">
              <span className="text-xl font-black text-white font-mono">{totalUnpackedBagsCount.toLocaleString()} <span className="text-xs text-indigo-300">Bags</span></span>
              <span className="text-[10px] text-indigo-400 font-mono font-bold bg-indigo-900/50 px-1.5 py-0.5 rounded">400 pcs/bag</span>
            </div>
            <p className="text-[10px] text-slate-400 font-sans">{totalUnpackedPcsCount.toLocaleString()} Total Pcs</p>
          </div>

          <div className="bg-slate-800/60 backdrop-blur-md border border-slate-700/60 p-3.5 rounded-2xl space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Straight OK (Grade A)</span>
            <div className="flex items-baseline justify-between">
              <span className="text-xl font-black text-emerald-400 font-mono">{totalStraightOkAPcs.toLocaleString()} <span className="text-xs text-emerald-300">pcs</span></span>
              <span className="text-[10px] text-emerald-400 font-mono font-bold bg-emerald-900/50 px-1.5 py-0.5 rounded">
                {totalUnpackedPcsCount > 0 ? Math.round((totalStraightOkAPcs / totalUnpackedPcsCount) * 100) : 0}% Yield
              </span>
            </div>
            <p className="text-[10px] text-slate-400 font-sans">Passed primary checking directly</p>
          </div>

          <div className="bg-slate-800/60 backdrop-blur-md border border-slate-700/60 p-3.5 rounded-2xl space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">In-Process (Rafoo/Wash/ALTR)</span>
            <div className="flex items-baseline justify-between">
              <span className="text-xl font-black text-amber-400 font-mono">{totalInProcessPcs.toLocaleString()} <span className="text-xs text-amber-300">pcs</span></span>
              <span className="text-[10px] text-amber-400 font-mono font-bold bg-amber-900/50 px-1.5 py-0.5 rounded">Active</span>
            </div>
            <p className="text-[10px] text-slate-400 font-sans">Undergoing secondary treatment</p>
          </div>

          <div className="bg-slate-800/60 backdrop-blur-md border border-slate-700/60 p-3.5 rounded-2xl space-y-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Total Export Ready (A + B)</span>
            <div className="flex items-baseline justify-between">
              <span className="text-xl font-black text-indigo-300 font-mono">{totalExportReadyPcs.toLocaleString()} <span className="text-xs text-indigo-200">pcs</span></span>
              <span className="text-[10px] text-indigo-300 font-mono font-bold bg-indigo-900/50 px-1.5 py-0.5 rounded">Grade A &amp; B</span>
            </div>
            <p className="text-[10px] text-slate-400 font-sans">Local warehouse term Grade B = Export quality</p>
          </div>
        </div>
      </div>

      {/* View Selector Tabs */}
      <div className="flex items-center justify-between border-b border-zinc-200 pb-2">
        <div className="flex items-center gap-2 overflow-x-auto">
          <button
            onClick={() => setActiveTab("diagram")}
            className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === "diagram"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-100"
                : "bg-white text-zinc-600 hover:bg-zinc-100 border border-zinc-200"
            }`}
          >
            <Layers className="h-4 w-4" />
            <span>Interactive Process Flow Chart</span>
          </button>

          <button
            onClick={() => setActiveTab("daily-entries")}
            className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === "daily-entries"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-100"
                : "bg-white text-zinc-600 hover:bg-zinc-100 border border-zinc-200"
            }`}
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Daily Receiving Ledger ({entries.length})</span>
          </button>
        </div>

        <span className="hidden sm:flex items-center gap-1.5 text-xs text-zinc-500 font-mono font-bold">
          <Info className="h-3.5 w-3.5 text-indigo-600" /> Fixed Rule: 1 Unpacked Bag = 400 Pcs
        </span>
      </div>

      {/* TAB 1: INTERACTIVE PROCESS FLOW CHART */}
      {activeTab === "diagram" && (
        <div className="bg-white border border-zinc-200 rounded-3xl p-6 shadow-xs space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-100 pb-4">
            <div>
              <h2 className="text-sm font-black text-zinc-900 uppercase tracking-wide font-sans">
                Raza &amp; Co Warehouse Operational Architecture
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Visual breakdown from Lot arrival → Bag Unpacking (400 pcs/bag) → Primary Checking → 6 Category Channels → Secondary Mending/Washing/Alteration → Grade A, B &amp; Reject.
              </p>
            </div>
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 px-3 py-1.5 rounded-xl shrink-0">
              <Sparkles className="h-3.5 w-3.5" /> Digitized Process Tree Map
            </div>
          </div>

          {/* Graphical Tree Map - Fluid & Responsive across all screen sizes */}
          <div className="space-y-6 w-full">
            {/* Step 1: Lot Arrival & Unpacked Bags */}
            <div className="flex flex-col items-center w-full">
              <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-4 sm:p-5 rounded-2xl border border-slate-800 shadow-md max-w-lg w-full text-center space-y-1 relative">
                <span className="text-[9px] font-mono font-bold text-indigo-300 uppercase tracking-widest bg-indigo-900/60 px-2.5 py-0.5 rounded">
                  STEP 1: IN WAREHOUSE RECEIVING
                </span>
                <h3 className="text-sm sm:text-base font-black uppercase tracking-wide font-sans">Lot Arrival &amp; Unpacking Station</h3>
                <p className="text-xs text-slate-300 font-sans">
                  Daily unpacked bags logged @ <strong className="text-amber-300 font-mono">400 Pcs Fixed Per Bag</strong>
                </p>
              </div>

              {/* Connector */}
              <div className="h-6 w-0.5 bg-indigo-400 my-1 relative">
                <div className="absolute -bottom-1 -left-1 w-2.5 h-2.5 border-b-2 border-r-2 border-indigo-600 transform rotate-45" />
              </div>

              {/* Step 2: CHKing (Checking Station) */}
              <div className="bg-indigo-600 text-white p-4 rounded-2xl shadow-lg max-w-md w-full text-center space-y-1 relative">
                <span className="text-[9px] font-mono font-bold text-indigo-200 uppercase tracking-widest bg-indigo-800/60 px-2.5 py-0.5 rounded">
                  STEP 2: PRIMARY INSPECTION
                </span>
                <h3 className="text-sm sm:text-base font-black uppercase tracking-wider font-sans flex items-center justify-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-indigo-200" />
                  CHKing (Checking Station)
                </h3>
                <p className="text-xs text-indigo-100 font-sans">
                  Initial sorting of unpacked garment pieces into 6 primary quality streams
                </p>
              </div>

              {/* Horizontal Spreader Bar */}
              <div className="w-full max-w-5xl my-4 px-2">
                <div className="h-0.5 bg-zinc-300 w-full relative">
                  <div className="absolute left-1/2 -top-1.5 transform -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-indigo-600 border-2 border-white shadow-xs" />
                </div>
              </div>
            </div>

            {/* Step 3: The 6 Primary Channels - Fluid grid scaling from 1 to 6 cols */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5 w-full">
              
              {/* Channel 1: OK (A) */}
              <div className="bg-emerald-50 border-2 border-emerald-200 p-4 rounded-2xl space-y-3 flex flex-col justify-between shadow-xs hover:border-emerald-300 transition-colors">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-mono font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded uppercase">01. STREAM</span>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  </div>
                  <h4 className="font-black text-sm text-emerald-950 uppercase tracking-wide mt-2 font-sans">OK (A)</h4>
                  <p className="text-[11px] text-emerald-800 mt-1 leading-relaxed">Straight Grade A export-ready garments. Passed checking with zero defects.</p>
                </div>
                <div className="pt-3 border-t border-emerald-200/60 text-center">
                  <span className="text-[10px] font-mono font-bold text-emerald-900 bg-white px-2 py-1 rounded-lg border border-emerald-200 block truncate">
                    → Direct Grade A Inventory
                  </span>
                </div>
              </div>

              {/* Channel 2: Rafoo */}
              <div className="bg-amber-50 border-2 border-amber-200 p-4 rounded-2xl space-y-3 flex flex-col justify-between shadow-xs hover:border-amber-300 transition-colors">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-mono font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded uppercase">02. STREAM</span>
                    <Wrench className="h-4 w-4 text-amber-600 shrink-0" />
                  </div>
                  <h4 className="font-black text-sm text-amber-950 uppercase tracking-wide mt-2 font-sans">Rafoo</h4>
                  <p className="text-[11px] text-amber-800 mt-1 leading-relaxed">Mending &amp; stitch repair required. Sent to specialized mending tailors.</p>
                </div>
                <div className="pt-2 text-center space-y-1">
                  <span className="text-[9px] font-mono font-bold text-amber-800 uppercase block">Process → Re-Checking</span>
                  <div className="flex justify-center gap-1 font-mono text-[9px] font-bold text-amber-950">
                    <span className="bg-white border border-amber-200 px-1.5 py-0.5 rounded">A</span>
                    <span className="bg-white border border-amber-200 px-1.5 py-0.5 rounded">B</span>
                    <span className="bg-white border border-amber-200 px-1.5 py-0.5 rounded text-rose-600">Rej</span>
                  </div>
                </div>
              </div>

              {/* Channel 3: Wash */}
              <div className="bg-sky-50 border-2 border-sky-200 p-4 rounded-2xl space-y-3 flex flex-col justify-between shadow-xs hover:border-sky-300 transition-colors">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-mono font-bold text-sky-800 bg-sky-100 px-2 py-0.5 rounded uppercase">03. STREAM</span>
                    <Shirt className="h-4 w-4 text-sky-600 shrink-0" />
                  </div>
                  <h4 className="font-black text-sm text-sky-950 uppercase tracking-wide mt-2 font-sans">Wash</h4>
                  <p className="text-[11px] text-sky-800 mt-1 leading-relaxed">Garment washing / treatment station.</p>
                  <div className="mt-2 flex flex-col gap-1 text-[10px] font-mono font-bold">
                    <span className="bg-sky-100 text-sky-900 px-1.5 py-0.5 rounded truncate">• B.W (Back Wash / Bleach)</span>
                    <span className="bg-sky-100 text-sky-900 px-1.5 py-0.5 rounded truncate">• In-House Wash</span>
                  </div>
                </div>
                <div className="pt-2 text-center space-y-1">
                  <span className="text-[9px] font-mono font-bold text-sky-800 uppercase block">Process → Re-Checking</span>
                  <div className="flex justify-center gap-1 font-mono text-[9px] font-bold text-sky-950">
                    <span className="bg-white border border-sky-200 px-1.5 py-0.5 rounded">A</span>
                    <span className="bg-white border border-sky-200 px-1.5 py-0.5 rounded">B</span>
                    <span className="bg-white border border-sky-200 px-1.5 py-0.5 rounded text-rose-600">Rej</span>
                  </div>
                </div>
              </div>

              {/* Channel 4: ALTR */}
              <div className="bg-purple-50 border-2 border-purple-200 p-4 rounded-2xl space-y-3 flex flex-col justify-between shadow-xs hover:border-purple-300 transition-colors">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-mono font-bold text-purple-800 bg-purple-100 px-2 py-0.5 rounded uppercase">04. STREAM</span>
                    <Scissors className="h-4 w-4 text-purple-600 shrink-0" />
                  </div>
                  <h4 className="font-black text-sm text-purple-950 uppercase tracking-wide mt-2 font-sans">ALTR</h4>
                  <p className="text-[11px] text-purple-800 mt-1 leading-relaxed">Sizing &amp; fitting alteration process required.</p>
                </div>
                <div className="pt-2 text-center space-y-1">
                  <span className="text-[9px] font-mono font-bold text-purple-800 uppercase block">Process → Re-Checking</span>
                  <div className="flex justify-center gap-1 font-mono text-[9px] font-bold text-purple-950">
                    <span className="bg-white border border-purple-200 px-1.5 py-0.5 rounded">A</span>
                    <span className="bg-white border border-purple-200 px-1.5 py-0.5 rounded">B</span>
                    <span className="bg-white border border-purple-200 px-1.5 py-0.5 rounded text-rose-600">Rej</span>
                  </div>
                </div>
              </div>

              {/* Channel 5: CLR */}
              <div className="bg-indigo-50 border-2 border-indigo-200 p-4 rounded-2xl space-y-3 flex flex-col justify-between shadow-xs hover:border-indigo-300 transition-colors">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-mono font-bold text-indigo-800 bg-indigo-100 px-2 py-0.5 rounded uppercase">05. STREAM</span>
                    <Tag className="h-4 w-4 text-indigo-600 shrink-0" />
                  </div>
                  <h4 className="font-black text-sm text-indigo-950 uppercase tracking-wide mt-2 font-sans">CLR</h4>
                  <p className="text-[11px] text-indigo-800 mt-1 leading-relaxed">Clearance / Local market garments.</p>
                </div>
                <div className="pt-3 border-t border-indigo-200/60 text-center">
                  <span className="text-[10px] font-mono font-bold text-indigo-900 bg-white px-2 py-1 rounded-lg border border-indigo-200 block truncate">
                    → Local INV (Local Inventory)
                  </span>
                </div>
              </div>

              {/* Channel 6: Rej */}
              <div className="bg-rose-50 border-2 border-rose-200 p-4 rounded-2xl space-y-3 flex flex-col justify-between shadow-xs hover:border-rose-300 transition-colors">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-mono font-bold text-rose-800 bg-rose-100 px-2 py-0.5 rounded uppercase">06. STREAM</span>
                    <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
                  </div>
                  <h4 className="font-black text-sm text-rose-950 uppercase tracking-wide mt-2 font-sans">Rej</h4>
                  <p className="text-[11px] text-rose-800 mt-1 leading-relaxed">Unrecoverable fabric or construction defects.</p>
                </div>
                <div className="pt-3 border-t border-rose-200/60 text-center">
                  <span className="text-[10px] font-mono font-bold text-rose-900 bg-white px-2 py-1 rounded-lg border border-rose-200 block truncate">
                    → Rej INV (Scrap Inventory)
                  </span>
                </div>
              </div>

            </div>

            {/* Final Destination Outputs Banner */}
            <div className="bg-zinc-900 text-white rounded-2xl p-5 border border-zinc-800 space-y-3 mt-6">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                <span className="text-xs font-black uppercase tracking-wider text-indigo-300 font-sans">
                  Final Quality Output Classification
                </span>
                <span className="text-[10px] font-mono text-zinc-400">Raza &amp; Co Warehouse Terminology Rule</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-zinc-800/80 p-3.5 rounded-xl border border-zinc-700/80 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-emerald-400 font-mono">GRADE A</span>
                    <span className="text-[9px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded font-mono uppercase font-bold">Export Prime</span>
                  </div>
                  <p className="text-[11px] text-zinc-300 leading-relaxed">
                    Flawless garments ready for direct international shipment or prime export fulfillment.
                  </p>
                </div>

                <div className="bg-zinc-800/80 p-3.5 rounded-xl border border-zinc-700/80 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-indigo-300 font-mono">GRADE B</span>
                    <span className="text-[9px] bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded font-mono uppercase font-bold">Local Warehouse Term B</span>
                  </div>
                  <p className="text-[11px] text-zinc-300 leading-relaxed">
                    High quality export equivalent (functionally Grade A, but designated as B in local warehouse records).
                  </p>
                </div>

                <div className="bg-zinc-800/80 p-3.5 rounded-xl border border-zinc-700/80 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-rose-400 font-mono">REJECT / REJ</span>
                    <span className="text-[9px] bg-rose-500/20 text-rose-300 px-2 py-0.5 rounded font-mono uppercase font-bold">Scrap / Disposal</span>
                  </div>
                  <p className="text-[11px] text-zinc-300 leading-relaxed">
                    Defective garments moved to disposal, scrap recycling, or rags lot.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DAILY RECEIVING LEDGER TABLE */}
      {activeTab === "daily-entries" && (
        <div className="bg-white border border-zinc-200 rounded-3xl p-6 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-black text-zinc-900 uppercase tracking-wide font-sans">
                Warehouse Unpacked Bag Daily Ledger
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                History of unpacked bag entries (400 pcs/bag), primary checking splits, and mending/wash yields.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="h-3.5 w-3.5 absolute left-3 top-3 text-zinc-400" />
                <input
                  type="text"
                  placeholder="Search lot, supplier, category..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 pr-3 py-1.5 border border-zinc-200 rounded-xl text-xs w-48 sm:w-60 focus:outline-hidden focus:border-indigo-500"
                />
              </div>

              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="px-3 py-1.5 border border-zinc-200 rounded-xl text-xs font-mono font-bold bg-white focus:outline-hidden focus:border-indigo-500 cursor-pointer"
              >
                <option value="ALL">All Statuses</option>
                <option value="In-Processing">In-Processing</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
          </div>

          {/* Ledger Table - Properly structured with min-widths & no text overlaps in full screen */}
          <div className="overflow-x-auto border border-zinc-200 rounded-2xl w-full">
            <table className="w-full text-left border-collapse min-w-[900px]">
              <thead>
                <tr className="bg-zinc-50 border-b border-zinc-200 text-[10px] font-black uppercase tracking-wider text-zinc-500 font-mono">
                  <th className="py-3 px-4 min-w-[130px] whitespace-nowrap">Entry ID / Date</th>
                  <th className="py-3 px-4 min-w-[200px]">Lot &amp; Supplier</th>
                  <th className="py-3 px-4 text-center min-w-[110px] whitespace-nowrap">Unpacked Bags</th>
                  <th className="py-3 px-4 text-center min-w-[100px] whitespace-nowrap">Total Pcs</th>
                  <th className="py-3 px-4 min-w-[240px]">Checking Breakdown</th>
                  <th className="py-3 px-4 min-w-[160px]">Yields (A / B / Rej)</th>
                  <th className="py-3 px-4 text-center min-w-[110px] whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 text-right min-w-[120px] whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-xs align-top">
                {filteredEntries.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-zinc-400 text-xs font-mono uppercase">
                      No daily receiving entries found matching filter.
                    </td>
                  </tr>
                ) : (
                  filteredEntries.map((item) => (
                    <tr key={item.id} className="hover:bg-zinc-50/80 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-zinc-900 whitespace-nowrap">
                        <div>{item.id}</div>
                        <div className="text-[10px] font-normal text-zinc-500 mt-0.5">{item.entryDate}</div>
                      </td>

                      <td className="py-3.5 px-4 font-sans">
                        <div className="font-black text-zinc-900 text-xs leading-snug">{item.lotNumber}</div>
                        <div className="text-[11px] text-zinc-500 mt-0.5">
                          {item.supplier} • <span className="font-mono text-indigo-600 font-bold">{item.garmentCategory}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-center font-mono font-bold text-indigo-900 whitespace-nowrap">
                        <span className="inline-block px-2.5 py-1 bg-indigo-50 border border-indigo-100 rounded-lg">
                          {item.unpackedBags} Bags
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center font-mono font-bold text-zinc-900 whitespace-nowrap">
                        {item.totalPcs.toLocaleString()} pcs
                      </td>

                      <td className="py-3.5 px-4 font-mono text-[11px]">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-zinc-500 font-sans">OK (A):</span>
                            <strong className="text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                              {item.checkingOkA.toLocaleString()} pcs
                            </strong>
                          </div>
                          <div className="text-zinc-600 text-[10px] leading-normal">
                            Rafoo: <span className="font-bold text-zinc-900">{item.rafooPcs}</span> | Wash ({item.washType}): <span className="font-bold text-zinc-900">{item.washPcs}</span> | ALTR: <span className="font-bold text-zinc-900">{item.altrPcs}</span>
                          </div>
                          <div className="text-zinc-500 text-[10px]">
                            CLR: <span className="font-bold text-zinc-800">{item.clrPcs}</span> | Rej: <span className="font-bold text-rose-600">{item.rejPcs}</span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 font-mono text-[11px]">
                        {item.status === "Completed" ? (
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-zinc-500 font-sans">Grade A:</span>
                              <strong className="text-emerald-700 font-bold">{item.yieldedGradeA.toLocaleString()} pcs</strong>
                            </div>
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-zinc-500 font-sans">Grade B:</span>
                              <strong className="text-indigo-700 font-bold">{item.yieldedGradeB.toLocaleString()} pcs</strong>
                            </div>
                            <div className="flex items-center justify-between text-[10px] text-rose-600">
                              <span className="font-sans">Reject:</span>
                              <span className="font-bold">{item.yieldedReject.toLocaleString()} pcs</span>
                            </div>
                          </div>
                        ) : (
                          <span className="inline-block text-amber-700 font-bold bg-amber-50 px-2 py-1 rounded-lg border border-amber-200 text-[10px] font-mono">
                            Pending Yield
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-center font-mono whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            item.status === "Completed"
                              ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                              : "bg-amber-100 text-amber-800 border border-amber-200"
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {item.status === "In-Processing" ? (
                          <button
                            onClick={() => {
                              setSelectedEntryForYield(item);
                              setYieldA(0);
                              setYieldB(0);
                              setYieldRej(0);
                            }}
                            className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer shadow-xs"
                          >
                            Record Yield
                          </button>
                        ) : (
                          <span className="text-[10px] font-mono font-bold text-zinc-400">Settled</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL 1: NEW DAILY UNPACKED BAG ENTRY */}
      {isNewModalOpen && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full border border-zinc-200 shadow-2xl p-6 space-y-6 relative max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
              <div>
                <span className="text-[10px] font-mono font-bold text-indigo-600 uppercase tracking-widest bg-indigo-50 px-2 py-0.5 rounded">
                  Daily Warehouse Receiving Log
                </span>
                <h3 className="text-base font-black text-zinc-900 uppercase tracking-wide font-sans mt-0.5">
                  Log Unpacked Bags &amp; Initial Checking Split
                </h3>
              </div>
              <button
                onClick={() => setIsNewModalOpen(false)}
                className="w-8 h-8 rounded-full bg-zinc-100 text-zinc-500 hover:bg-zinc-200 flex items-center justify-center font-bold text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateEntry} className="space-y-5">
              {/* Row 1: Lot & Supplier */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-zinc-700 uppercase font-mono">Lot Number / Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. LOT-9201 (Cotton Oversized Tees)"
                    value={lotNumber}
                    onChange={(e) => setLotNumber(e.target.value)}
                    className="w-full px-3 py-2 border border-zinc-200 rounded-xl text-xs font-sans focus:outline-hidden focus:border-indigo-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-zinc-700 uppercase font-mono">Supplier</label>
                  <select
                    value={supplierName}
                    onChange={(e) => setSupplierName(e.target.value)}
                    className="w-full px-3 py-2 border border-zinc-200 rounded-xl text-xs font-sans focus:outline-hidden focus:border-indigo-500 cursor-pointer"
                  >
                    {suppliers.map((s) => (
                      <option key={s.supplierId} value={s.name}>
                        {s.name} ({s.category})
                      </option>
                    ))}
                    <option value="Al-Karam Textile Mills">Al-Karam Textile Mills</option>
                    <option value="Gul Ahmed Fabric Ltd">Gul Ahmed Fabric Ltd</option>
                  </select>
                </div>
              </div>

              {/* Row 2: Category & Fixed Unpacked Bag Calculator */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-indigo-50/50 p-4 rounded-2xl border border-indigo-100">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-indigo-950 uppercase font-mono">Garment Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 border border-zinc-200 rounded-xl text-xs font-sans bg-white focus:outline-hidden focus:border-indigo-500 cursor-pointer"
                  >
                    <option value="Denim & Trousers">Denim &amp; Trousers</option>
                    <option value="T-Shirts & Polo">T-Shirts &amp; Polo</option>
                    <option value="Dress Shirts">Dress Shirts</option>
                    <option value="Hoodies & Jackets">Hoodies &amp; Jackets</option>
                    <option value="Outerwear & Coats">Outerwear &amp; Coats</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-indigo-950 uppercase font-mono flex items-center justify-between">
                    <span>Unpacked Bags (400 Pcs/Bag)</span>
                    <span className="text-indigo-600 font-black">{totalCalculatedPcs.toLocaleString()} Pcs</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={unpackedBags}
                      onChange={(e) => setUnpackedBags(Math.max(1, parseInt(e.target.value) || 1))}
                      className="w-24 px-3 py-2 border border-indigo-200 rounded-xl text-xs font-mono font-bold bg-white text-center focus:outline-hidden focus:border-indigo-500"
                    />
                    <span className="text-xs text-indigo-800 font-sans font-medium">
                      Bags × 400 pcs = <strong className="text-indigo-950 font-mono font-black">{totalCalculatedPcs.toLocaleString()} Pcs Total</strong>
                    </span>
                  </div>
                </div>
              </div>

              {/* Row 3: Checking Channel Distribution Inputs */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black text-zinc-900 uppercase tracking-wider font-sans">
                    Primary Checking Distribution (CHKing Split)
                  </label>
                  <span
                    className={`text-xs font-mono font-bold px-2.5 py-1 rounded-lg ${
                      isAllocationValid
                        ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                        : "bg-rose-100 text-rose-800 border border-rose-200"
                    }`}
                  >
                    Allocated: {currentAllocatedPcs} / {totalCalculatedPcs} Pcs
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {/* OK (A) */}
                  <div className="bg-emerald-50/60 border border-emerald-200 p-3 rounded-xl space-y-1">
                    <label className="text-[10px] font-bold text-emerald-900 uppercase font-mono block">
                      01. OK (A) Straight
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={checkingOkA}
                      onChange={(e) => setCheckingOkA(parseInt(e.target.value) || 0)}
                      className="w-full px-2.5 py-1.5 border border-emerald-300 rounded-lg text-xs font-mono font-bold bg-white focus:outline-hidden"
                    />
                  </div>

                  {/* Rafoo */}
                  <div className="bg-amber-50/60 border border-amber-200 p-3 rounded-xl space-y-1">
                    <label className="text-[10px] font-bold text-amber-900 uppercase font-mono block">
                      02. Rafoo (Mending)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={rafooPcs}
                      onChange={(e) => setRafooPcs(parseInt(e.target.value) || 0)}
                      className="w-full px-2.5 py-1.5 border border-amber-300 rounded-lg text-xs font-mono font-bold bg-white focus:outline-hidden"
                    />
                  </div>

                  {/* Wash */}
                  <div className="bg-sky-50/60 border border-sky-200 p-3 rounded-xl space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-bold text-sky-900 uppercase font-mono block">
                        03. Wash
                      </label>
                      <select
                        value={washType}
                        onChange={(e) => setWashType(e.target.value as any)}
                        className="text-[9px] font-mono font-bold bg-white border border-sky-300 rounded px-1 py-0.5"
                      >
                        <option value="BW">B.W (Bleach)</option>
                        <option value="InHouse">In-House</option>
                      </select>
                    </div>
                    <input
                      type="number"
                      min={0}
                      value={washPcs}
                      onChange={(e) => setWashPcs(parseInt(e.target.value) || 0)}
                      className="w-full px-2.5 py-1.5 border border-sky-300 rounded-lg text-xs font-mono font-bold bg-white focus:outline-hidden"
                    />
                  </div>

                  {/* ALTR */}
                  <div className="bg-purple-50/60 border border-purple-200 p-3 rounded-xl space-y-1">
                    <label className="text-[10px] font-bold text-purple-900 uppercase font-mono block">
                      04. ALTR (Alteration)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={altrPcs}
                      onChange={(e) => setAltrPcs(parseInt(e.target.value) || 0)}
                      className="w-full px-2.5 py-1.5 border border-purple-300 rounded-lg text-xs font-mono font-bold bg-white focus:outline-hidden"
                    />
                  </div>

                  {/* CLR */}
                  <div className="bg-indigo-50/60 border border-indigo-200 p-3 rounded-xl space-y-1">
                    <label className="text-[10px] font-bold text-indigo-900 uppercase font-mono block">
                      05. CLR (Clearance)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={clrPcs}
                      onChange={(e) => setClrPcs(parseInt(e.target.value) || 0)}
                      className="w-full px-2.5 py-1.5 border border-indigo-300 rounded-lg text-xs font-mono font-bold bg-white focus:outline-hidden"
                    />
                  </div>

                  {/* Rej */}
                  <div className="bg-rose-50/60 border border-rose-200 p-3 rounded-xl space-y-1">
                    <label className="text-[10px] font-bold text-rose-900 uppercase font-mono block">
                      06. Rej (Scrap)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={rejPcs}
                      onChange={(e) => setRejPcs(parseInt(e.target.value) || 0)}
                      className="w-full px-2.5 py-1.5 border border-rose-300 rounded-lg text-xs font-mono font-bold bg-white focus:outline-hidden"
                    />
                  </div>
                </div>
              </div>

              {/* Remarks */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-zinc-700 uppercase font-mono">Process Remarks</label>
                <input
                  type="text"
                  placeholder="e.g. Mending sent to Unit 2. Bleach wash outsourced."
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  className="w-full px-3 py-2 border border-zinc-200 rounded-xl text-xs font-sans focus:outline-hidden focus:border-indigo-500"
                />
              </div>

              {/* Submit Buttons */}
              <div className="pt-3 border-t border-zinc-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsNewModalOpen(false)}
                  className="px-4 py-2 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-bold rounded-xl transition-all cursor-pointer font-sans uppercase"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!isAllocationValid}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black rounded-xl shadow-md transition-all cursor-pointer font-sans uppercase tracking-wider disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Save Daily Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: SECONDARY RE-CHECKING YIELD RECORDING */}
      {selectedEntryForYield && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full border border-zinc-200 shadow-2xl p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <div>
                <span className="text-[10px] font-mono font-bold text-amber-600 uppercase tracking-widest bg-amber-50 px-2 py-0.5 rounded">
                  Secondary Checking Settlement
                </span>
                <h3 className="text-base font-black text-zinc-900 uppercase tracking-wide font-sans mt-0.5">
                  Record Yield: {selectedEntryForYield.id}
                </h3>
              </div>
              <button
                onClick={() => setSelectedEntryForYield(null)}
                className="w-8 h-8 rounded-full bg-zinc-100 text-zinc-500 hover:bg-zinc-200 flex items-center justify-center font-bold text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="bg-amber-50/70 border border-amber-200 p-3.5 rounded-2xl text-xs space-y-1 font-sans">
              <div className="font-bold text-amber-950">
                {selectedEntryForYield.lotNumber} ({selectedEntryForYield.supplier})
              </div>
              <div className="text-amber-800 font-mono text-[11px]">
                Items Sent to Processing: Rafoo ({selectedEntryForYield.rafooPcs} pcs) + Wash ({selectedEntryForYield.washPcs} pcs) + ALTR ({selectedEntryForYield.altrPcs} pcs) ={" "}
                <strong className="text-amber-950 font-black">
                  {selectedEntryForYield.rafooPcs + selectedEntryForYield.washPcs + selectedEntryForYield.altrPcs} Pcs Total
                </strong>
              </div>
            </div>

            <form onSubmit={handleSaveYield} className="space-y-4">
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-emerald-950 uppercase font-mono">Yielded Grade A (Export Prime)</label>
                  <input
                    type="number"
                    min={0}
                    value={yieldA}
                    onChange={(e) => setYieldA(parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-2 border border-emerald-300 rounded-xl text-xs font-mono font-bold focus:outline-hidden"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-indigo-950 uppercase font-mono">
                    Yielded Grade B (Local term B = Export Quality)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={yieldB}
                    onChange={(e) => setYieldB(parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-2 border border-indigo-300 rounded-xl text-xs font-mono font-bold focus:outline-hidden"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-rose-950 uppercase font-mono">Yielded Rejects (Scrap)</label>
                  <input
                    type="number"
                    min={0}
                    value={yieldRej}
                    onChange={(e) => setYieldRej(parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-2 border border-rose-300 rounded-xl text-xs font-mono font-bold focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-zinc-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedEntryForYield(null)}
                  className="px-4 py-2 bg-zinc-100 text-zinc-700 text-xs font-bold rounded-xl uppercase"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black rounded-xl uppercase tracking-wider shadow-md"
                >
                  Complete Settlement
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
