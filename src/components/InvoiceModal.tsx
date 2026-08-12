import React, { useState } from "react";
import { X, Printer, Download, CheckCircle, AlertCircle, FileText, ShoppingBag, Globe, Percent, Truck, Plus, Trash2 } from "lucide-react";
import { InventoryItem, Customer } from "../types";

interface InvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  inventory: InventoryItem[];
  customers: Customer[];
  onSaleSuccess: () => void;
  isAuthenticated?: boolean;
}

interface InvoiceItemInput {
  productId: string;
  quantity: number;
  customSellingPrice?: number;
  selectedSize?: string;
  selectedColor?: string;
  grade?: string;
}

export default function InvoiceModal({
  isOpen,
  onClose,
  inventory,
  customers,
  onSaleSuccess,
  isAuthenticated = false,
}: InvoiceModalProps) {
  // Form fields
  const [customerName, setCustomerName] = useState("");
  const [country, setCountry] = useState("United Arab Emirates");
  const [items, setItems] = useState<InvoiceItemInput[]>([{ productId: "", quantity: 1 }]);
  const [discount, setDiscount] = useState(0);
  const [shippingCharges, setShippingCharges] = useState(0);

  // Statuses
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedInvoice, setGeneratedInvoice] = useState<any>(null);

  if (!isOpen) return null;

  const handleAddItem = () => {
    setItems([...items, { productId: "", quantity: 1 }]);
  };

  const handleRemoveItem = (index: number) => {
    if (items.length > 1) {
      setItems(items.filter((_, i) => i !== index));
    }
  };

  const handleItemChange = (index: number, field: keyof InvoiceItemInput, value: any) => {
    const updated = [...items];
    updated[index] = {
      ...updated[index],
      [field]: value,
    };
    if (field === "productId") {
      const prod = inventory.find((p) => p.productId === value);
      if (prod) {
        updated[index].customSellingPrice = prod.sellingPrice;
        updated[index].selectedSize = prod.size;
        updated[index].selectedColor = prod.color;
        updated[index].grade = prod.grade || "Grade A (Fresh Export)";
      }
    }
    setItems(updated);
  };

  const calculateSubtotal = () => {
    return items.reduce((sum, item) => {
      const prod = inventory.find((p) => p.productId === item.productId);
      const price = item.customSellingPrice !== undefined ? item.customSellingPrice : (prod ? prod.sellingPrice : 0);
      return sum + (price * item.quantity);
    }, 0);
  };

  const subtotalVal = calculateSubtotal();
  const grandTotalVal = Math.max(0, subtotalVal - discount + shippingCharges);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isAuthenticated) {
      setError("Access Denied: Authentication required to record sales. Please log in first.");
      return;
    }

    if (!customerName) {
      setError("Please fill out the Customer Name.");
      return;
    }

    // Validate each line item
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!it.productId) {
        setError(`Please select a garment lot for line ${i + 1}.`);
        return;
      }
      if (it.quantity <= 0) {
        setError(`Quantity for line ${i + 1} must be greater than zero.`);
        return;
      }
      const prod = inventory.find((p) => p.productId === it.productId);
      if (prod && prod.quantityAvailable < it.quantity) {
        setError(`Insufficient Stock on line ${i + 1}. Only ${prod.quantityAvailable} units of "${prod.productName}" are available.`);
        return;
      }
    }

    setSubmitting(true);

    try {
      const response = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          country,
          items,
          discount,
          shippingCharges,
        }),
      });

      const data = await response.json();
      if (data.success) {
        setGeneratedInvoice(data.sale);
        onSaleSuccess();
      } else {
        setError(data.message || "Failed to generate sales entry.");
      }
    } catch (err) {
      setError("Server connection failed. Could not register sale.");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrint = () => {
    const printContent = document.getElementById("printable-invoice-element");
    if (!printContent) return;

    const originalContent = document.body.innerHTML;
    const printArea = printContent.innerHTML;

    document.body.innerHTML = `
      <html>
        <head>
          <title>Invoice - ${generatedInvoice?.invoiceNumber}</title>
          <style>
            body { font-family: 'Inter', sans-serif; padding: 40px; color: #1e293b; background: white; }
            table { width: 100%; border-collapse: collapse; margin: 20px 0; }
            th, td { border-bottom: 1px solid #e2e8f0; padding: 12px; text-align: left; }
            th { background-color: #f8fafc; font-weight: bold; }
            .text-right { text-align: right; }
            .header-grid { display: grid; grid-template-columns: 1fr 1fr; margin-bottom: 40px; }
            .total-box { margin-left: auto; width: 300px; padding: 15px; border: 1px solid #e2e8f0; background: #f8fafc; border-radius: 8px; }
            .badge { font-weight: bold; font-family: monospace; }
          </style>
        </head>
        <body>
          ${printArea}
        </body>
      </html>
    `;

    window.print();
    document.body.innerHTML = originalContent;
    window.location.reload();
  };

  const exportAsCSV = () => {
    if (!generatedInvoice) return;
    const headers = ["Invoice Number", "Customer", "Country", "Product Name", "Quantity", "Grand Total (PKR)", "Date"];
    const row = [
      generatedInvoice.invoiceNumber,
      generatedInvoice.customerName,
      generatedInvoice.country,
      generatedInvoice.productName,
      generatedInvoice.quantity,
      generatedInvoice.grandTotal,
      generatedInvoice.saleDate,
    ];

    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(","), row.map(val => `"${val}"`).join(",")].join("\n");
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Invoice_${generatedInvoice.invoiceNumber}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="fixed inset-0 bg-zinc-950/40 backdrop-blur-[2px] flex items-center justify-center p-4 z-50 overflow-y-auto">
      <div className="bg-white rounded-xl max-w-2xl w-full border border-zinc-200 shadow-xl overflow-hidden my-8 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-white border-b border-zinc-200 text-zinc-900 flex-shrink-0">
          <div className="flex items-center gap-2">
            <FileText className="h-4.5 w-4.5 text-zinc-500" />
            <h3 className="text-xs font-bold text-zinc-950 uppercase tracking-wider font-sans">
              {generatedInvoice ? "Sales Invoice Ready" : "Create Sales Invoice"}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="text-zinc-400 hover:text-zinc-950 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content Area */}
        <div className="overflow-y-auto p-6 flex-1">
          {error && (
            <div className="mb-4 p-4 bg-rose-50/50 border border-rose-100 text-rose-900 rounded-lg text-xs flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 text-rose-600 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {!generatedInvoice ? (
            /* Sales Form */
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="bg-zinc-50 p-4 rounded-lg border border-zinc-200/60 flex items-center gap-3 mb-2">
                <div className="p-2 bg-zinc-100 text-zinc-800 border border-zinc-200/50 rounded-lg">
                  <ShoppingBag className="h-4 w-4" />
                </div>
                <div className="text-xs">
                  <p className="font-bold text-zinc-850">Sales & Export Invoice</p>
                  <p className="text-zinc-500">Select multiple garment lots to generate an invoice.</p>
                </div>
              </div>

              {/* Customer Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-zinc-400 tracking-wider uppercase font-mono">
                    Customer / Buyer Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ali Imran Distributors"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    list="invoice-customers"
                    className="w-full px-3.5 py-2 text-xs bg-white border border-zinc-200 rounded-lg focus:outline-hidden focus:border-zinc-950 font-sans"
                  />
                  <datalist id="invoice-customers">
                    {customers.map((c) => (
                      <option key={c.customerId} value={c.name} />
                    ))}
                  </datalist>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-zinc-400 tracking-wider uppercase font-mono">
                    Destination / Country *
                  </label>
                  <div className="relative">
                    <Globe className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
                    <input
                      type="text"
                      required
                      placeholder="e.g. United Arab Emirates"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="w-full pl-9 pr-3.5 py-2 text-xs bg-white border border-zinc-200 rounded-lg focus:outline-hidden focus:border-zinc-950 font-sans"
                    />
                  </div>
                </div>
              </div>

              {/* Dynamic Line Items Section */}
              <div className="space-y-3">
                <div className="flex justify-between items-center pb-1 border-b border-zinc-100">
                  <h4 className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider font-mono">Item Details</h4>
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="flex items-center gap-1 text-[10px] font-bold text-zinc-950 hover:text-zinc-850 px-2 py-1 hover:bg-zinc-50 rounded-md border border-zinc-200 transition-colors cursor-pointer"
                  >
                    <Plus className="h-3 w-3" /> Add Product Item
                  </button>
                </div>

                <div className="space-y-4 max-h-[40vh] overflow-y-auto pr-1">
                  {items.map((item, idx) => {
                    const selProd = inventory.find((p) => p.productId === item.productId);
                    const linePrice = item.customSellingPrice !== undefined ? item.customSellingPrice : (selProd ? selProd.sellingPrice : 0);
                    return (
                      <div key={idx} className="p-4 bg-white rounded-xl border border-zinc-200/80 shadow-[0_1px_3px_rgba(0,0,0,0.03)] space-y-3.5 relative">
                        {/* Row 1: Product Selector and Delete */}
                        <div className="flex items-start gap-3">
                          <div className="flex-1 space-y-1">
                            <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider font-mono flex items-center gap-1.5">
                              <span>Product Item {idx + 1}</span>
                              {selProd && <span className="bg-zinc-100 text-zinc-600 px-2 py-0.5 rounded text-[8px] font-mono font-bold">In Stock: {selProd.quantityAvailable} pcs</span>}
                            </label>
                            <select
                              required
                              value={item.productId}
                              onChange={(e) => handleItemChange(idx, "productId", e.target.value)}
                              className="w-full bg-zinc-50 hover:bg-zinc-100/70 border border-zinc-200 px-3 py-2 text-xs rounded-lg focus:outline-hidden focus:bg-white focus:border-zinc-950 transition-all font-sans"
                            >
                              <option value="">-- Select Product Lot --</option>
                              {inventory
                                .filter((invItem) => invItem.quantityAvailable > 0 || invItem.productId === item.productId)
                                .map((invItem) => (
                                  <option key={invItem.productId} value={invItem.productId}>
                                    {invItem.productName} ({invItem.brand}) [ID: {invItem.productId}] - Stock: {invItem.quantityAvailable} pcs
                                  </option>
                                ))}
                            </select>
                          </div>

                          {items.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(idx)}
                              className="mt-6 p-2 text-rose-600 hover:text-rose-850 hover:bg-rose-50 border border-zinc-100 hover:border-rose-200 rounded-lg transition-all cursor-pointer flex-shrink-0"
                              title="Delete Line"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>

                        {/* Row 2 (Visible when product selected): Multi-Option Specifications */}
                        {selProd && (
                          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2.5 border-t border-dashed border-zinc-100 animate-fade-in">
                            {/* Qty field */}
                            <div className="space-y-1">
                              <label className="text-[9px] font-bold text-zinc-400 uppercase tracking-wider font-mono">Quantity (pcs)</label>
                              <input
                                type="number"
                                min="1"
                                required
                                max={selProd.quantityAvailable}
                                value={item.quantity}
                                onChange={(e) => handleItemChange(idx, "quantity", Math.max(1, parseInt(e.target.value) || 0))}
                                className="w-full bg-white border border-zinc-200 px-2.5 py-1.5 text-xs rounded-lg focus:outline-hidden focus:border-zinc-950 font-mono"
                              />
                            </div>

                            {/* Custom Price field */}
                            <div className="space-y-1">
                              <label className="text-[9px] font-bold text-zinc-400 uppercase tracking-wider font-mono">Wholesale Price (Rs)</label>
                              <input
                                type="number"
                                min="0"
                                required
                                value={item.customSellingPrice ?? selProd.sellingPrice}
                                onChange={(e) => handleItemChange(idx, "customSellingPrice", Math.max(0, parseInt(e.target.value) || 0))}
                                className="w-full bg-white border border-zinc-200 px-2.5 py-1.5 text-xs rounded-lg focus:outline-hidden focus:border-zinc-950 font-mono text-zinc-800 font-bold"
                              />
                            </div>

                            {/* Overridden Specs field */}
                            <div className="space-y-1">
                              <label className="text-[9px] font-bold text-zinc-400 uppercase tracking-wider font-mono">Size / Color</label>
                              <div className="flex gap-1.5">
                                <input
                                  type="text"
                                  placeholder="Size"
                                  value={item.selectedSize ?? selProd.size}
                                  onChange={(e) => handleItemChange(idx, "selectedSize", e.target.value)}
                                  className="w-1/2 bg-white border border-zinc-200 px-2.5 py-1.5 text-xs rounded-lg focus:outline-hidden focus:border-zinc-950 font-sans font-medium"
                                />
                                <input
                                  type="text"
                                  placeholder="Color"
                                  value={item.selectedColor ?? selProd.color}
                                  onChange={(e) => handleItemChange(idx, "selectedColor", e.target.value)}
                                  className="w-1/2 bg-white border border-zinc-200 px-2.5 py-1.5 text-xs rounded-lg focus:outline-hidden focus:border-zinc-950 font-sans font-medium"
                                />
                              </div>
                            </div>

                            {/* Grade field */}
                            <div className="space-y-1">
                              <label className="text-[9px] font-bold text-zinc-400 uppercase tracking-wider font-mono">Quality Grade</label>
                              <select
                                value={item.grade ?? (selProd.grade || "Grade A (Fresh Export)")}
                                onChange={(e) => handleItemChange(idx, "grade", e.target.value)}
                                className="w-full bg-white border border-zinc-200 px-2.5 py-1.5 text-xs rounded-lg focus:outline-hidden focus:border-zinc-950 font-sans text-zinc-700"
                              >
                                <option value="Grade A (Fresh Export)">Grade A (Fresh Export)</option>
                                <option value="Grade B (Minor Defect)">Grade B (Minor Defect)</option>
                                <option value="Grade C (Clearance Stock)">Grade C (Clearance Stock)</option>
                                <option value="Sample Pack (Promo)">Sample Pack (Promo)</option>
                              </select>
                            </div>
                          </div>
                        )}

                        {/* Row 3: Totals summary for this line */}
                        {selProd && (
                          <div className="flex justify-between items-center text-[10px] bg-zinc-50 p-2.5 rounded-lg border border-zinc-150/40 text-zinc-500 font-sans">
                            <div className="flex gap-3">
                              <span>Catalog Price: <strong className="text-zinc-600 font-mono">Rs {selProd.sellingPrice.toLocaleString()}</strong></span>
                              <span>Grade: <strong className="text-zinc-600">{item.grade || selProd.grade || "Grade A"}</strong></span>
                            </div>
                            <div>
                              <span>Total: <strong className="text-zinc-950 text-xs font-mono font-black">Rs {(linePrice * item.quantity).toLocaleString()}</strong></span>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Discount, Shipping */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-zinc-400 tracking-wider uppercase font-mono">
                    Discount
                  </label>
                  <div className="relative">
                    <Percent className="absolute left-3 top-1/2 -translate-y-1/2 h-3 w-3 text-zinc-400" />
                    <input
                      type="number"
                      min="0"
                      value={discount}
                      onChange={(e) => setDiscount(Math.max(0, parseInt(e.target.value) || 0))}
                      className="w-full pl-8 pr-3 px-2 py-2 text-xs bg-white border border-zinc-200 rounded-lg focus:outline-hidden focus:border-zinc-950 font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-zinc-400 tracking-wider uppercase font-mono">
                    Delivery / Shipping Charges
                  </label>
                  <div className="relative">
                    <Truck className="absolute left-3 top-1/2 -translate-y-1/2 h-3 w-3 text-zinc-400" />
                    <input
                      type="number"
                      min="0"
                      value={shippingCharges}
                      onChange={(e) => setShippingCharges(Math.max(0, parseInt(e.target.value) || 0))}
                      className="w-full pl-8 pr-3 px-2 py-2 text-xs bg-white border border-zinc-200 rounded-lg focus:outline-hidden focus:border-zinc-950 font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Total Summary */}
              {subtotalVal > 0 && (
                <div className="bg-zinc-50 p-4 rounded-lg border border-zinc-200/60 flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs text-zinc-500">
                    <span>Items Subtotal</span>
                    <span className="font-mono font-bold">Rs {subtotalVal.toLocaleString()}</span>
                  </div>
                  {discount > 0 && (
                    <div className="flex justify-between text-xs text-rose-700 font-medium">
                      <span>Discount</span>
                      <span className="font-mono">- Rs {discount.toLocaleString()}</span>
                    </div>
                  )}
                  {shippingCharges > 0 && (
                    <div className="flex justify-between text-xs text-zinc-500">
                      <span>Shipping Charges</span>
                      <span className="font-mono">+ Rs {shippingCharges.toLocaleString()}</span>
                    </div>
                  )}
                  <div className="border-t border-zinc-200 pt-2 flex justify-between text-xs font-bold text-zinc-950 uppercase tracking-wide">
                    <span>Grand Total</span>
                    <span className="font-sans text-sm">Rs {grandTotalVal.toLocaleString()}</span>
                  </div>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-zinc-950 hover:bg-zinc-900 text-white rounded-lg text-xs font-bold tracking-wide uppercase transition-colors cursor-pointer disabled:opacity-50"
              >
                {submitting ? "Processing Invoice..." : "Generate Invoice & Record Sale"}
              </button>
            </form>
          ) : (
            /* Printable Invoice Result */
            <div className="space-y-6">
              <div className="flex items-center gap-2 text-emerald-800 bg-emerald-50/50 border border-emerald-100 p-4 rounded-xl text-xs">
                <CheckCircle className="h-5 w-5 flex-shrink-0" />
                <div>
                  <p className="font-bold">Sale Recorded Successfully!</p>
                  <p>Inventory stock updated and logged in central database.</p>
                </div>
              </div>

              {/* Invoice Container for printing */}
              <div
                id="printable-invoice-element"
                className="border border-zinc-200 rounded-lg p-6 bg-zinc-50/50 font-sans"
              >
                {/* Header Letterhead */}
                <div className="flex justify-between items-start border-b border-zinc-200 pb-5 mb-5">
                  <div>
                    <h1 className="text-sm font-black tracking-wider text-zinc-900 uppercase font-sans">
                      Raza & Co.
                    </h1>
                    <p className="text-[9px] text-zinc-400 font-mono uppercase tracking-wider">Garment Processing & Export Specialists</p>
                    <p className="text-[10px] text-zinc-500 mt-1">Plot 45-C, Industrial Area, Karachi, Pakistan</p>
                    <p className="text-[10px] text-zinc-500">Phone: +92-21-3456789 | support@raza.com.pk</p>
                  </div>
                  <div className="text-right">
                    <span className="text-[9px] font-extrabold px-2.5 py-1 bg-zinc-950 text-white rounded-md font-mono">
                      OFFICIAL INVOICE
                    </span>
                    <p className="text-xs font-bold text-zinc-800 mt-3 font-mono"># {generatedInvoice.invoiceNumber}</p>
                    <p className="text-[10px] text-zinc-500 font-mono">Date: {generatedInvoice.saleDate}</p>
                  </div>
                </div>

                {/* Bill To */}
                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div>
                    <p className="text-[9px] font-extrabold text-zinc-400 tracking-wider uppercase font-mono mb-1">
                      CUSTOMER / BUYER
                    </p>
                    <p className="text-xs font-bold text-zinc-800">{generatedInvoice.customerName}</p>
                    <p className="text-[10px] text-zinc-500 flex items-center gap-1 mt-1">
                      <Globe className="h-3 w-3" /> {generatedInvoice.country}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[9px] font-extrabold text-zinc-400 tracking-wider uppercase font-mono mb-1">
                      PAYMENT STATUS
                    </p>
                    <p className="text-xs font-bold text-emerald-800">Payment Received / Cash On Delivery</p>
                    <p className="text-[10px] text-zinc-500">Garment Export Lot</p>
                  </div>
                </div>

                {/* Items Table */}
                <table className="w-full text-xs text-zinc-600 mb-6 font-sans">
                  <thead>
                    <tr className="border-b border-zinc-200 text-zinc-400 uppercase tracking-wider text-left font-mono">
                      <th className="py-2.5 font-semibold">Product Name</th>
                      <th className="py-2.5 font-semibold text-center">Quantity</th>
                      <th className="py-2.5 font-semibold text-right">Price</th>
                      <th className="py-2.5 font-semibold text-right">Total Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {generatedInvoice.items ? (
                      generatedInvoice.items.map((item: any, idx: number) => (
                        <tr key={idx} className="border-b border-zinc-100">
                          <td className="py-3">
                            <p className="font-bold text-zinc-800">{item.productName}</p>
                            <p className="text-[10px] text-zinc-400 font-mono">Product ID: {item.productId} | Brand: {item.brand}</p>
                          </td>
                          <td className="py-3 text-center font-mono">{item.quantity} pcs</td>
                          <td className="py-3 text-right font-mono">Rs {item.sellingPrice.toLocaleString()}</td>
                          <td className="py-3 text-right font-mono">Rs {(item.quantity * item.sellingPrice).toLocaleString()}</td>
                        </tr>
                      ))
                    ) : (
                      <tr className="border-b border-zinc-100">
                        <td className="py-3">
                          <p className="font-bold text-zinc-800">{generatedInvoice.productName}</p>
                          <p className="text-[10px] text-zinc-400 font-mono">Product ID: {generatedInvoice.productId}</p>
                        </td>
                        <td className="py-3 text-center font-mono">{generatedInvoice.quantity} pcs</td>
                        <td className="py-3 text-right font-mono">Rs {generatedInvoice.sellingPrice.toLocaleString()}</td>
                        <td className="py-3 text-right font-mono">Rs {(generatedInvoice.quantity * generatedInvoice.sellingPrice).toLocaleString()}</td>
                      </tr>
                    )}
                  </tbody>
                </table>

                {/* Totals */}
                <div className="border-t border-zinc-200 pt-4 flex flex-col gap-1.5 ml-auto w-64 text-xs">
                  <div className="flex justify-between text-zinc-500">
                    <span>Subtotal:</span>
                    <span className="font-mono">
                      Rs {(
                        generatedInvoice.items
                          ? generatedInvoice.items.reduce((sum: number, it: any) => sum + (it.quantity * it.sellingPrice), 0)
                          : generatedInvoice.quantity * generatedInvoice.sellingPrice
                      ).toLocaleString()}
                    </span>
                  </div>
                  {generatedInvoice.discount > 0 && (
                    <div className="flex justify-between text-rose-700 font-medium">
                      <span>Discount:</span>
                      <span className="font-mono">- Rs {generatedInvoice.discount.toLocaleString()}</span>
                    </div>
                  )}
                  {generatedInvoice.shippingCharges > 0 && (
                    <div className="flex justify-between text-zinc-500">
                      <span>Shipping Charges:</span>
                      <span className="font-mono">+ Rs {generatedInvoice.shippingCharges.toLocaleString()}</span>
                    </div>
                  )}
                  <div className="border-t border-zinc-300 pt-2 flex justify-between font-bold text-xs text-zinc-950 uppercase tracking-wider">
                    <span>Grand Total:</span>
                    <span className="font-sans text-sm">Rs {generatedInvoice.grandTotal.toLocaleString()}</span>
                  </div>
                </div>

                {/* Stamp */}
                <div className="mt-8 pt-4 border-t border-zinc-200/60 flex justify-between items-end text-[10px] text-zinc-400">
                  <div>
                    <p className="font-bold text-zinc-500 uppercase font-mono">CERTIFICATION</p>
                    <p>1. Certified premium quality garment stock.</p>
                    <p>2. Compliant with all export trade regulations.</p>
                  </div>
                  <div className="text-right">
                    <div className="inline-block border border-dashed border-zinc-350 px-4 py-2 rounded-lg font-mono uppercase font-bold text-zinc-400 text-center">
                      Raza & Co.
                      <p className="text-[8px] normal-case font-normal">Official Stamp</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  onClick={handlePrint}
                  className="flex-1 py-3 bg-zinc-950 hover:bg-zinc-900 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-2 uppercase tracking-wide cursor-pointer transition-colors"
                >
                  <Printer className="h-4 w-4" />
                  Print Invoice
                </button>
                <button
                  onClick={exportAsCSV}
                  className="py-3 px-5 border border-zinc-200 hover:bg-zinc-50 text-zinc-700 rounded-lg text-xs font-bold flex items-center justify-center gap-2 uppercase tracking-wide cursor-pointer transition-colors"
                >
                  <Download className="h-4 w-4" />
                  Download CSV
                </button>
                <button
                  onClick={() => {
                    setGeneratedInvoice(null);
                    setCustomerName("");
                    setItems([{ productId: "", quantity: 1 }]);
                    setDiscount(0);
                    setShippingCharges(0);
                    onClose();
                  }}
                  className="py-3 px-5 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 rounded-lg text-xs font-bold uppercase tracking-wide cursor-pointer transition-colors"
                >
                  Close Invoice
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
