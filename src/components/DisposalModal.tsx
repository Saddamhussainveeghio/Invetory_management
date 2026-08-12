import React, { useState } from "react";
import { X, Trash2, AlertTriangle } from "lucide-react";
import { InventoryItem } from "../types";

interface DisposalModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: InventoryItem | null;
  onConfirm: (reason: string) => void;
}

export default function DisposalModal({
  isOpen,
  onClose,
  item,
  onConfirm,
}: DisposalModalProps) {
  const [reason, setReason] = useState("");
  const [customReason, setCustomReason] = useState("");
  const [error, setError] = useState("");

  if (!isOpen || !item) return null;

  const presetReasons = [
    "Severe Fabric Damage (Export Cancelled)",
    "Color Bleeding / Shade Mismatch",
    "Water / Moisture Damage in Warehouse",
    "Obsolete Design / Dead Stock",
    "Size Specification Variance",
    "Other Custom Reason"
  ];

  const customReasonLabel = "Other Custom Reason";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    
    const finalReason = reason === customReasonLabel ? customReason.trim() : reason;
    
    if (!finalReason) {
      setError("Please select or specify a reason for disposal.");
      return;
    }

    onConfirm(finalReason);
    setReason("");
    setCustomReason("");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white border border-zinc-200 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-scale-up">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-150 bg-rose-50/50">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 bg-rose-100 rounded-lg text-rose-700">
              <Trash2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-black uppercase tracking-wider text-zinc-900 font-sans">
                Confirm Stock Disposal
              </h3>
              <p className="text-[10px] text-rose-700 font-medium tracking-wide uppercase font-mono">
                Garment Disposal & Audit Log
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-zinc-700 rounded-lg transition-colors hover:bg-zinc-100 cursor-pointer"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Item details card */}
          <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-xl space-y-2 text-xs">
            <div className="flex justify-between text-[10px] text-zinc-400 font-mono uppercase tracking-wider">
              <span>Product SKU</span>
              <span className="font-bold text-zinc-800 bg-white border border-zinc-150 px-1.5 py-0.5 rounded">
                {item.productId}
              </span>
            </div>
            <div>
              <p className="font-bold text-zinc-900 text-sm">{item.productName}</p>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 mt-2.5 pt-2.5 border-t border-zinc-150 text-[11px] text-zinc-500 font-mono">
                <div>Category: <span className="font-sans font-semibold text-zinc-750">{item.category}</span></div>
                <div>Brand: <span className="font-sans font-semibold text-zinc-750">{item.brand}</span></div>
                <div>Size: <span className="font-bold text-zinc-800">{item.size}</span> | Color: <span className="font-bold text-zinc-800">{item.color}</span></div>
                <div>Available: <span className="font-bold text-rose-700">{item.quantityAvailable} pcs</span></div>
                <div className="col-span-2">Total Valuation: <span className="font-bold text-zinc-850">Rs {item.stockValue.toLocaleString()}</span></div>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-bold text-zinc-700 uppercase tracking-wider font-sans">
              Disposal Reason *
            </label>
            <p className="text-[11px] text-zinc-500 leading-normal">
              Select the reason for removing this garment stock lot.
            </p>

            {/* Presets Grid */}
            <div className="grid grid-cols-1 gap-2 mt-2">
              {presetReasons.map((r) => (
                <button
                  type="button"
                  key={r}
                  onClick={() => {
                    setReason(r);
                    setError("");
                  }}
                  className={`px-3 py-2.5 text-xs text-left rounded-xl border transition-all flex items-center justify-between cursor-pointer ${
                    reason === r
                      ? "bg-rose-50/50 border-rose-300 text-rose-900 font-semibold"
                      : "bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-50 hover:border-zinc-300"
                  }`}
                >
                  <span>{r}</span>
                  {reason === r && (
                    <div className="w-3.5 h-3.5 rounded-full bg-rose-600 flex items-center justify-center">
                      <div className="w-1.5 h-1.5 rounded-full bg-white" />
                    </div>
                  )}
                </button>
              ))}
            </div>

            {/* Custom Reason Field */}
            {reason === customReasonLabel && (
              <div className="space-y-1 animate-fade-in">
                <textarea
                  required
                  rows={2}
                  placeholder="Describe the reason in detail..."
                  value={customReason}
                  onChange={(e) => setCustomReason(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-zinc-200 rounded-xl focus:outline-hidden focus:border-zinc-950 font-sans"
                />
              </div>
            )}
          </div>

          {error && (
            <div className="p-3 bg-rose-50 text-rose-800 text-[11px] font-sans rounded-lg border border-rose-100 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Warning banner */}
          <div className="p-3 bg-amber-50 text-amber-900 text-[10px] font-mono uppercase tracking-wider rounded-lg border border-amber-100/70 flex gap-2.5">
            <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0" />
            <div>
              <p className="font-bold text-amber-800">Important Warning</p>
              <p className="text-[9px] text-amber-750 font-sans normal-case mt-0.5">
                This action will permanently purge this item from available inventory.
              </p>
            </div>
          </div>

          {/* Buttons */}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 border border-zinc-200 hover:bg-zinc-50 rounded-xl text-xs font-bold uppercase tracking-wider text-zinc-700 cursor-pointer transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 bg-rose-700 hover:bg-rose-850 text-white rounded-xl text-xs font-bold uppercase tracking-wider cursor-pointer shadow-md shadow-rose-100 transition-all"
            >
              Purge Stock
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
