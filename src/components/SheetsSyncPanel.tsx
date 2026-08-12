import React, { useState } from "react";
import { Link2, Save, RefreshCw, HelpCircle, Table, CheckCircle2, AlertTriangle, FileSpreadsheet, Download, Upload } from "lucide-react";
import { SheetConfig } from "../types";

interface SheetsSyncPanelProps {
  config: SheetConfig;
  onConfigSaved: (newConfig: SheetConfig) => void;
  onSyncTriggered: () => Promise<void>;
  inventoryCount: number;
  disposals?: any[];
  onLocalDataImport?: (newDb: any) => void;
  isAuthenticated?: boolean;
}

export default function SheetsSyncPanel({
  config,
  onConfigSaved,
  onSyncTriggered,
  inventoryCount,
  disposals = [],
  onLocalDataImport,
  isAuthenticated = false,
}: SheetsSyncPanelProps) {
  const [spreadsheetId, setSpreadsheetId] = useState(config.spreadsheetId || "");
  const [apiKey, setApiKey] = useState(config.apiKey || "");
  const [autoSync, setAutoSync] = useState(config.autoSync || false);
  const [isEditingConfig, setIsEditingConfig] = useState(!config.spreadsheetId || !config.apiKey);
  
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [activeInstructionTab, setActiveInstructionTab] = useState<"setup" | "columns">("setup");

  const handleImportCSV = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!isAuthenticated) {
      setMessage({
        type: "error",
        text: "Access Denied: Authentication required to import data. Please log in at the top of the Home page first.",
      });
      return;
    }

    setImporting(true);
    setMessage(null);

    const reader = new FileReader();
    reader.onload = async (event) => {
      const csvText = event.target?.result as string;
      try {
        const response = await fetch("/api/import-csv", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ csvText, fileType: "inventory" }),
        });
        const data = await response.json();
        if (data.success) {
          if (onLocalDataImport) {
            onLocalDataImport(data.db);
          }
          setMessage({
            type: "success",
            text: `Successfully imported ${data.db.inventory?.length || 0} items from CSV! Calculations synchronized.`,
          });
        } else {
          setMessage({
            type: "error",
            text: data.message || "Failed to parse CSV file.",
          });
        }
      } catch (err) {
        setMessage({
          type: "error",
          text: "Communication error while importing CSV.",
        });
      } finally {
        setImporting(false);
        e.target.value = "";
      }
    };
    reader.readAsText(file);
  };

  const handleExportDisposals = () => {
    if (disposals.length === 0) return;
    const headers = Object.keys(disposals[0]);
    const rows = disposals.map((item) =>
      headers.map((header) => `"${item[header] !== undefined ? item[header] : ""}"`).join(",")
    );
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Raza_Disposal_Audit_Ledger_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);

    try {
      const response = await fetch("/api/sheets/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ spreadsheetId, apiKey, autoSync }),
      });
      const data = await response.json();
      if (data.success) {
        onConfigSaved(data.config);
        setMessage({
          type: "success",
          text: "Google Sheets connection parameters updated successfully!",
        });
        setIsEditingConfig(false);
      } else {
        setMessage({
          type: "error",
          text: data.message || "Failed to update configuration.",
        });
      }
    } catch (err) {
      setMessage({
        type: "error",
        text: "Server communication failed. Configuration not saved.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSyncNow = async () => {
    setSyncing(true);
    setMessage(null);
    try {
      await onSyncTriggered();
      setMessage({
        type: "success",
        text: "Bidirectional sync completed! Data merged with your active ledger sheets.",
      });
    } catch (err: any) {
      setMessage({
        type: "error",
        text: err.message || "Sync failed. Please double-check your Spreadsheet ID, API Key, and share settings.",
      });
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div id="google-sheets-integration-panel" className="bg-white rounded-xl border border-zinc-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.02)] p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-zinc-100">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-zinc-950 text-white rounded-lg">
            <FileSpreadsheet className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="text-xs font-bold text-zinc-950 font-sans uppercase tracking-wider">
              Google Sheets Integration
            </h2>
            <p className="text-[11px] text-zinc-500 mt-0.5">
              Real-time bidirectional data synchronization with Google Sheets
            </p>
          </div>
        </div>

        <button
          onClick={handleSyncNow}
          disabled={syncing || !spreadsheetId || !apiKey}
          className="flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-zinc-950 hover:bg-zinc-850 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
          {syncing ? "Syncing Sheets..." : "Sync Data Now"}
        </button>
      </div>

      {message && (
        <div
          className={`mb-5 p-4 rounded-xl border text-xs flex items-start gap-2.5 ${
            message.type === "success"
              ? "bg-emerald-50/50 border-emerald-100 text-emerald-900"
              : "bg-rose-50/50 border-rose-100 text-rose-900"
          }`}
        >
          {message.type === "success" ? (
            <CheckCircle2 className="h-4.5 w-4.5 text-emerald-600 mt-0.5 flex-shrink-0" />
          ) : (
            <AlertTriangle className="h-4.5 w-4.5 text-rose-600 mt-0.5 flex-shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Side: Sync form settings or saved configuration card */}
        <div className="lg:col-span-5 space-y-4">
          {!isEditingConfig ? (
            <div className="p-5 bg-emerald-50/45 border border-emerald-100 rounded-xl space-y-3 shadow-xs">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-emerald-100 text-emerald-800 rounded-lg">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
                <div>
                  <span className="text-[10px] font-bold text-emerald-800 tracking-wider uppercase font-mono block">
                    Status: Connected
                  </span>
                  <span className="text-xs font-bold text-zinc-900 font-sans">
                    Google Sheets integration is active
                  </span>
                </div>
              </div>

              <div className="space-y-2 text-xs font-mono text-zinc-600 bg-white border border-zinc-150 p-3 rounded-lg">
                <div className="flex flex-col">
                  <span className="text-[9px] text-zinc-400 uppercase tracking-widest font-mono">
                    Spreadsheet ID
                  </span>
                  <span className="truncate text-[11px] font-semibold text-zinc-800">
                    {spreadsheetId ? `${spreadsheetId.substring(0, 8)}...${spreadsheetId.substring(Math.max(0, spreadsheetId.length - 8))}` : "Not Configured"}
                  </span>
                </div>
                <div className="flex flex-col border-t border-zinc-100 pt-1.5 mt-1.5">
                  <span className="text-[9px] text-zinc-400 uppercase tracking-widest font-mono">
                    Google Cloud API Key
                  </span>
                  <span className="text-[11px] font-semibold text-zinc-800">••••••••••••••••</span>
                </div>
                <div className="flex items-center justify-between border-t border-zinc-100 pt-1.5 mt-1.5">
                  <span className="text-[9px] text-zinc-400 uppercase tracking-widest font-mono">
                    Auto-Sync
                  </span>
                  <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md uppercase ${autoSync ? "bg-indigo-50 text-indigo-700 border border-indigo-100" : "bg-zinc-100 text-zinc-500 border border-zinc-200"}`}>
                    {autoSync ? "Enabled" : "Disabled"}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsEditingConfig(true)}
                className="w-full py-2 border border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50 text-zinc-700 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer"
              >
                Edit Connection Details
              </button>
            </div>
          ) : (
            <form onSubmit={handleSaveConfig} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-zinc-400 tracking-wider uppercase font-mono flex items-center gap-1">
                  <span>Google Spreadsheet ID</span>
                  <HelpCircle className="h-3 w-3 text-zinc-400 cursor-help" title="Found in Google Sheet URL" />
                </label>
                <input
                  type="text"
                  placeholder="e.g. 1aBCDeFGhIJKlMnOpQRsTuVWxYz12345"
                  value={spreadsheetId}
                  onChange={(e) => setSpreadsheetId(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs bg-white border border-zinc-200 rounded-lg focus:outline-hidden focus:border-zinc-950 font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-zinc-400 tracking-wider uppercase font-mono flex items-center gap-1">
                  <span>Google Cloud API Key</span>
                  <HelpCircle className="h-3 w-3 text-zinc-400 cursor-help" title="Google Sheets API enabled key" />
                </label>
                <input
                  type="password"
                  placeholder="API Key AIza..."
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs bg-white border border-zinc-200 rounded-lg focus:outline-hidden focus:border-zinc-950 font-mono"
                />
              </div>

              <div className="flex items-center gap-2 py-1">
                <input
                  id="sheet-autosync-toggle"
                  type="checkbox"
                  checked={autoSync}
                  onChange={(e) => setAutoSync(e.target.checked)}
                  className="h-4 w-4 text-zinc-950 border-zinc-350 rounded-sm focus:ring-zinc-950 accent-zinc-950"
                />
                <label htmlFor="sheet-autosync-toggle" className="text-xs text-zinc-600 font-medium cursor-pointer select-none">
                  Enable automatic sync on transactions
                </label>
              </div>

              <div className="pt-2 flex gap-2">
                {config.spreadsheetId && config.apiKey && (
                  <button
                    type="button"
                    onClick={() => setIsEditingConfig(false)}
                    className="flex-1 py-2.5 border border-zinc-200 hover:bg-zinc-50 rounded-lg text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 bg-zinc-950 hover:bg-zinc-850 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 uppercase tracking-wider transition-colors cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" />
                  {saving ? "Saving..." : "Save Config"}
                </button>
              </div>
            </form>
          )}

          {config.lastSynced && (
            <p className="text-[10px] text-zinc-400 font-mono text-center">
              {`Last synced: ${new Date(config.lastSynced).toLocaleString()}`}
            </p>
          )}

          {/* Direct CSV/Excel Import Section */}
          <div className="pt-4 border-t border-zinc-150/80 mt-4 space-y-3">
            <div>
              <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider font-mono">
                Upload Excel / CSV File
              </p>
              <p className="text-[10px] text-zinc-500 leading-normal mt-0.5 font-sans">
                Upload your Excel or Google Sheet CSV file to immediately synchronize inventory and sales logs.
              </p>
            </div>
            
            <label className="flex flex-col items-center justify-center w-full h-24 border border-dashed border-zinc-300 rounded-xl cursor-pointer hover:border-zinc-500 hover:bg-zinc-50/50 transition-all">
              <div className="flex flex-col items-center justify-center text-center px-4">
                <Upload className={`h-5 w-5 mb-1 text-zinc-400 ${importing ? 'text-zinc-600 animate-bounce' : 'text-zinc-400'}`} />
                <p className="text-[10px] font-bold text-zinc-700 tracking-wide uppercase font-mono">
                  {importing ? "Importing CSV..." : "Select CSV File"}
                </p>
                <p className="text-[9px] text-zinc-400 font-sans mt-0.5">
                  Drag and drop or click to upload
                </p>
              </div>
              <input 
                type="file" 
                accept=".csv" 
                onChange={handleImportCSV} 
                disabled={importing} 
                className="hidden" 
              />
            </label>
          </div>

          {disposals && disposals.length > 0 && (
            <div className="pt-4 border-t border-zinc-150/80 mt-4 space-y-2">
              <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider font-mono">
                Garment Disposal Record
              </p>
              <button
                type="button"
                onClick={handleExportDisposals}
                className="w-full py-2.5 border border-rose-200 bg-rose-50/50 hover:bg-rose-100 text-rose-850 rounded-xl text-xs font-bold flex items-center justify-center gap-2 uppercase tracking-wider transition-all cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                {`Download Disposals CSV (${disposals.length})`}
              </button>
              <p className="text-[9px] text-zinc-400 text-center leading-normal font-sans">
                Keep this CSV backup for auditing disposed garment stock in your ledger.
              </p>
            </div>
          )}
        </div>

        {/* Right Side: Step instructions */}
        <div className="lg:col-span-7 bg-zinc-50/70 rounded-xl p-5 border border-zinc-200/60 flex flex-col justify-between">
          <div>
            <div className="flex border-b border-zinc-200/80 mb-4">
              <button
                type="button"
                onClick={() => setActiveInstructionTab("setup")}
                className={`pb-2 px-3 text-xs font-bold tracking-wide transition-colors uppercase border-b-2 cursor-pointer ${
                  activeInstructionTab === "setup"
                    ? "border-zinc-950 text-zinc-950"
                    : "border-transparent text-zinc-400 hover:text-zinc-600"
                }`}
              >
                1. Setup Instructions
              </button>
              <button
                type="button"
                onClick={() => setActiveInstructionTab("columns")}
                className={`pb-2 px-3 text-xs font-bold tracking-wide transition-colors uppercase border-b-2 cursor-pointer ${
                  activeInstructionTab === "columns"
                    ? "border-zinc-950 text-zinc-950"
                    : "border-transparent text-zinc-400 hover:text-zinc-600"
                }`}
              >
                2. Sheet Headers
              </button>
            </div>

            {activeInstructionTab === "setup" ? (
              <div className="text-xs text-zinc-600 space-y-3 font-sans leading-relaxed">
                <p className="font-bold text-zinc-800">3 Steps to connect Google Sheets:</p>
                <ol className="list-decimal pl-4 space-y-2">
                  <li>
                    Create a new Google Sheet named{" "}
                    <span className="font-bold text-zinc-900 font-mono">Raza Inventory Ledger</span>.
                  </li>
                  <li>
                    Create tabs named:{" "}
                    <span className="font-mono font-bold bg-white px-1.5 py-0.5 rounded-sm border text-zinc-850 text-[10px]">Inventory</span>,{" "}
                    <span className="font-mono font-bold bg-white px-1.5 py-0.5 rounded-sm border text-zinc-850 text-[10px]">Purchases</span>,{" "}
                    <span className="font-mono font-bold bg-white px-1.5 py-0.5 rounded-sm border text-zinc-850 text-[10px]">Sales</span>,{" "}
                    <span className="font-mono font-bold bg-white px-1.5 py-0.5 rounded-sm border text-zinc-850 text-[10px]">Suppliers</span>,{" "}
                    <span className="font-mono font-bold bg-white px-1.5 py-0.5 rounded-sm border text-zinc-850 text-[10px]">Customers</span>, and{" "}
                    <span className="font-mono font-bold bg-white px-1.5 py-0.5 rounded-sm border text-rose-800 text-[10px] bg-rose-50 border-rose-100">Disposals</span>.
                  </li>
                  <li>
                    Share the sheet with "Anyone with link can view" permissions.
                  </li>
                </ol>
                <p className="text-[10px] text-zinc-400 italic">
                  Note: System works fully offline with Express local database fallback if Google Sheets is not linked.
                </p>
              </div>
            ) : (
              <div className="text-xs text-zinc-600 space-y-2.5 max-h-48 overflow-y-auto pr-1 leading-relaxed">
                <p className="font-bold text-zinc-800">Required Sheet Header Names:</p>
                
                <div className="space-y-2">
                  <div>
                    <span className="font-bold text-zinc-900 font-mono">Inventory:</span>
                    <p className="text-[10px] font-mono text-zinc-500 bg-white p-1.5 rounded-sm border border-zinc-100 mt-0.5">
                      productId, productName, category, brand, size, color, purchaseDate, purchasePrice, sellingPrice, quantityPurchased, quantityAvailable, quantitySold, supplier, warehouseLocation, stockValue, inventoryAge, status, remarks
                    </p>
                  </div>
                  <div>
                    <span className="font-bold text-zinc-900 font-mono">Purchases:</span>
                    <p className="text-[10px] font-mono text-zinc-500 bg-white p-1.5 rounded-sm border border-zinc-100 mt-0.5">
                      purchaseId, invoiceNumber, purchaseDate, supplier, productName, quantity, purchasePrice, totalCost, expectedSellingPrice
                    </p>
                  </div>
                  <div>
                    <span className="font-bold text-zinc-900 font-mono">Sales:</span>
                    <p className="text-[10px] font-mono text-zinc-500 bg-white p-1.5 rounded-sm border border-zinc-100 mt-0.5">
                      invoiceNumber, customerName, country, productName, productId, quantity, sellingPrice, discount, shippingCharges, grandTotal, saleDate
                    </p>
                  </div>
                  <div>
                    <span className="font-bold text-rose-800 font-mono">Disposals:</span>
                    <p className="text-[10px] font-mono text-rose-700 bg-rose-50 p-1.5 rounded-sm border border-rose-100 mt-0.5">
                      disposalId, productId, productName, category, brand, size, color, quantityDisposed, originalValue, purchasePrice, sellingPrice, supplier, purchaseDate, disposalDate, disposalReason
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-zinc-200/60 flex items-center justify-between text-[10px] text-zinc-400 font-mono">
            <span>
              {`Current Records: ${inventoryCount} Lots`}
            </span>
            <div className="flex items-center gap-1 text-zinc-700 bg-zinc-100 px-2.5 py-1 rounded-md border border-zinc-200/50 font-bold uppercase font-mono">
              <Table className="h-3.5 w-3.5" /> {"Local Database: Active"}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
