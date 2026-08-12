import React, { useState, useEffect } from "react";
import {
  LayoutDashboard,
  Package,
  ArrowDownLeft,
  ArrowUpRight,
  Users,
  Settings,
  FileText,
  Plus,
  Search,
  Filter,
  Download,
  Printer,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Bell,
  Building,
  RotateCcw,
  Coins,
  ShieldCheck,
  UserCheck,
  CheckCircle,
  AlertTriangle,
  Info,
  Menu,
  X,
  Trash2,
  Sparkles,
  Layers,
  Lock,
  KeyRound,
  LogOut,
  LogIn,
  ShieldAlert
} from "lucide-react";
import { InventoryItem, PurchaseEntry, SaleEntry, Supplier, Customer, SheetConfig, UserRole, DisposalEntry } from "./types";
import MetricCard from "./components/MetricCard";
import DashboardCharts from "./components/DashboardCharts";
import AIRecommendations from "./components/AIRecommendations";
import InvoiceModal from "./components/InvoiceModal";
import SheetsSyncPanel from "./components/SheetsSyncPanel";
import DisposalModal from "./components/DisposalModal";
import AIPredictiveAlerts from "./components/AIPredictiveAlerts";
import { WarehouseWorkflow } from "./components/WarehouseWorkflow";


const AUTH_USERNAME = "BBA Capstone";
const AUTH_PASSWORD = "BUS12345";

export default function App() {
  // Authentication & Background Security Control State
  const [authUser, setAuthUser] = useState<string | null>(() => {
    return localStorage.getItem("raza_erp_auth_user");
  });
  const isAuthenticated = authUser === AUTH_USERNAME;

  const [role, setRole] = useState<UserRole>(() => {
    return localStorage.getItem("raza_erp_auth_user") === AUTH_USERNAME
      ? UserRole.ADMIN
      : UserRole.EMPLOYEE;
  });

  // Login Form Inputs & Error State
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);

  const handleLoginSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setLoginError(null);

    const trimmedUser = loginUsername.trim();
    const trimmedPass = loginPassword.trim();

    if (!trimmedUser || !trimmedPass) {
      setLoginError("Please enter both Username and Password.");
      showToast("warning", "Username and Password are required.");
      return false;
    }

    if (
      trimmedUser.toLowerCase() === AUTH_USERNAME.toLowerCase() &&
      trimmedPass === AUTH_PASSWORD
    ) {
      setAuthUser(AUTH_USERNAME);
      setRole(UserRole.ADMIN);
      localStorage.setItem("raza_erp_auth_user", AUTH_USERNAME);
      setLoginUsername("");
      setLoginPassword("");
      setLoginError(null);
      showToast(
        "success",
        `Welcome! You are now logged in and authorized to make entries and changes.`
      );
      return true;
    } else {
      const errMsg = `Access Denied: Invalid Username or Password.`;
      setLoginError(errMsg);
      showToast("warning", "Access Denied: Invalid credentials.");
      return false;
    }
  };

  const handleLogout = () => {
    setAuthUser(null);
    setRole(UserRole.EMPLOYEE);
    localStorage.removeItem("raza_erp_auth_user");
    setLoginUsername("");
    setLoginPassword("");
    setLoginError(null);
    showToast("info", "Logged out. App is now in Read-Only view mode.");
  };

  // Helper guard to block unauthorized entries across the web app
  const ensureAuthorized = (): boolean => {
    if (!isAuthenticated) {
      showToast(
        "warning",
        `🔒 Access Denied: Authentication required. Please log in to make entries or changes.`
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
      return false;
    }
    return true;
  };

  // Core Data State
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [purchases, setPurchases] = useState<PurchaseEntry[]>([]);
  const [sales, setSales] = useState<SaleEntry[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [disposals, setDisposals] = useState<DisposalEntry[]>([]);
  const [sheetConfig, setSheetConfig] = useState<SheetConfig>({
    spreadsheetId: "",
    apiKey: "",
    autoSync: false,
    lastSynced: null,
  });

  // UI States
  const [activeTab, setActiveTab] = useState<string>("dashboard");
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [toast, setToast] = useState<{ type: "success" | "info" | "warning"; text: string } | null>(null);
  const [isInvoiceOpen, setIsInvoiceOpen] = useState<boolean>(false);
  const [isDisposalOpen, setIsDisposalOpen] = useState<boolean>(false);
  const [itemToDispose, setItemToDispose] = useState<InventoryItem | null>(null);

  // Search, Filters & Pagination
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [brandFilter, setBrandFilter] = useState<string>("All");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [targetDsi, setTargetDsi] = useState<number>(83);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const itemsPerPage = 8;

  // Forms State (Purchases)
  const [purchaseMaster, setPurchaseMaster] = useState({
    supplier: "",
    invoiceNumber: "",
    purchaseDate: "",
  });

  interface PurchaseItemInput {
    productName: string;
    category: string;
    brand: string;
    size: string;
    color: string;
    quantity: number;
    purchasePrice: number;
    expectedSellingPrice: number;
    remarks: string;
    warehouseLocation: string;
    grade?: string;
  }

  const [purchaseItems, setPurchaseItems] = useState<PurchaseItemInput[]>([
    {
      productName: "",
      category: "Shirts",
      brand: "Zara",
      size: "M",
      color: "White",
      quantity: 100,
      purchasePrice: 1000,
      expectedSellingPrice: 2200,
      remarks: "",
      warehouseLocation: "Karachi Warehouse A",
      grade: "Grade A (Fresh Export)",
    }
  ]);

  const handleAddPurchaseItemRow = () => {
    setPurchaseItems([
      ...purchaseItems,
      {
        productName: "",
        category: "Shirts",
        brand: "Zara",
        size: "M",
        color: "White",
        quantity: 100,
        purchasePrice: 1000,
        expectedSellingPrice: 2200,
        remarks: "",
        warehouseLocation: "Karachi Warehouse A",
        grade: "Grade A (Fresh Export)",
      }
    ]);
  };

  const handleRemovePurchaseItemRow = (index: number) => {
    if (purchaseItems.length > 1) {
      setPurchaseItems(purchaseItems.filter((_, i) => i !== index));
    }
  };

  const handlePurchaseItemChange = (index: number, field: keyof PurchaseItemInput, value: any) => {
    const updated = [...purchaseItems];
    updated[index] = {
      ...updated[index],
      [field]: value,
    };
    setPurchaseItems(updated);
  };

  // Forms State (Contact additions)
  const [newSupplier, setNewSupplier] = useState({ name: "", contactPerson: "", phone: "", email: "", city: "", category: "Garments" });
  const [newCustomer, setNewCustomer] = useState({ name: "", contactPerson: "", phone: "", email: "", country: "United Arab Emirates" });

  // Fetch full data lot
  const fetchAllData = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/db");
      if (response.ok) {
        const data = await response.json();
        setInventory(data.inventory || []);
        setPurchases(data.purchases || []);
        setSales(data.sales || []);
        setSuppliers(data.suppliers || []);
        setCustomers(data.customers || []);
        setDisposals(data.disposals || []);
        if (data.sheetConfig) {
          setSheetConfig(data.sheetConfig);
        }
      }
    } catch (err) {
      showToast("warning", "Could not connect to the Express server database.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  // Show visual notification
  const showToast = (type: "success" | "info" | "warning", text: string) => {
    setToast({ type, text });
    setTimeout(() => {
      setToast(null);
    }, 4000);
  };

  // Trigger Google Sheet Fetch Sync
  const handleSheetsSync = async () => {
    try {
      const response = await fetch("/api/sheets/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await response.json();
      if (data.success) {
        setInventory(data.db.inventory || []);
        setPurchases(data.db.purchases || []);
        setSales(data.db.sales || []);
        setSuppliers(data.db.suppliers || []);
        setCustomers(data.db.customers || []);
        setDisposals(data.db.disposals || []);
        setSheetConfig(data.db.sheetConfig);
        showToast("success", "Sheets synched! Available quantities updated.");
      } else {
        throw new Error(data.message || "Failed sheet synchronization");
      }
    } catch (err: any) {
      showToast("warning", err.message || "Spreadsheet connection rejected by Google API.");
      throw err;
    }
  };

  // Submit purchase lot
  const handleAddPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureAuthorized()) return;

    if (!purchaseMaster.supplier) {
      showToast("warning", "Supplier Name is required");
      return;
    }

    // Validate all purchase items
    for (let i = 0; i < purchaseItems.length; i++) {
      const it = purchaseItems[i];
      if (!it.productName) {
        showToast("warning", `Please enter Product Name for line ${i + 1}`);
        return;
      }
      if (it.quantity <= 0 || it.purchasePrice <= 0) {
        showToast("warning", `Quantity and Price must be greater than 0 on line ${i + 1}`);
        return;
      }
    }

    try {
      const response = await fetch("/api/purchases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplier: purchaseMaster.supplier,
          invoiceNumber: purchaseMaster.invoiceNumber,
          purchaseDate: purchaseMaster.purchaseDate,
          items: purchaseItems,
        }),
      });
      const data = await response.json();
      if (data.success) {
        showToast("success", `Purchased lot recorded with ${purchaseItems.length} items and stock updated!`);
        fetchAllData();
        // Reset Form
        setPurchaseMaster({
          supplier: "",
          invoiceNumber: "",
          purchaseDate: "",
        });
        setPurchaseItems([
          {
            productName: "",
            category: "Shirts",
            brand: "Zara",
            size: "M",
            color: "White",
            quantity: 100,
            purchasePrice: 1000,
            expectedSellingPrice: 2200,
            remarks: "",
            warehouseLocation: "Karachi Warehouse A",
          }
        ]);
        
        // Auto Sync with Google Sheets if toggled
        if (sheetConfig.autoSync && sheetConfig.spreadsheetId && sheetConfig.apiKey) {
          handleSheetsSync();
        }
      } else {
        showToast("warning", data.message || "Failed to submit purchase.");
      }
    } catch (err) {
      showToast("warning", "Unable to log purchase on server.");
    }
  };

  // Quick action edit item quantity
  const handleQuickUpdateQuantity = async (productId: string, currentAvailable: number, change: number) => {
    if (!ensureAuthorized()) return;
    const newQty = Math.max(0, currentAvailable + change);
    try {
      const response = await fetch(`/api/inventory/${productId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quantityAvailable: newQty }),
      });
      const data = await response.json();
      if (data.success) {
        showToast("success", `Quantity updated to ${newQty} pcs.`);
        fetchAllData();
      }
    } catch (err) {
      showToast("warning", "Failed to adjust stock quantity.");
    }
  };

  // Confirm and record garment disposal
  const handleConfirmDisposal = async (reason: string) => {
    if (!ensureAuthorized()) return;
    if (!itemToDispose) return;
    try {
      const response = await fetch(`/api/inventory/${itemToDispose.productId}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const data = await response.json();
      if (data.success) {
        showToast("success", `Product batch ${itemToDispose.productId} purged. Disposal recorded.`);
        setIsDisposalOpen(false);
        setItemToDispose(null);
        fetchAllData();
        
        // Auto Sync with Google Sheets if toggled
        if (sheetConfig.autoSync && sheetConfig.spreadsheetId && sheetConfig.apiKey) {
          handleSheetsSync();
        }
      } else {
        showToast("warning", data.message || "Failed to purge item.");
      }
    } catch (err) {
      showToast("warning", "Unable to complete purge action on server.");
    }
  };

  // Add contact methods
  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureAuthorized()) return;
    try {
      const response = await fetch("/api/suppliers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newSupplier),
      });
      if (response.ok) {
        showToast("success", "Supplier added successfully");
        setNewSupplier({ name: "", contactPerson: "", phone: "", email: "", city: "", category: "Garments" });
        fetchAllData();
      }
    } catch (err) {
      showToast("warning", "Error adding contact.");
    }
  };

  const handleAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ensureAuthorized()) return;
    try {
      const response = await fetch("/api/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newCustomer),
      });
      if (response.ok) {
        showToast("success", "Customer directory entry added");
        setNewCustomer({ name: "", contactPerson: "", phone: "", email: "", country: "United Arab Emirates" });
        fetchAllData();
      }
    } catch (err) {
      showToast("warning", "Error adding customer.");
    }
  };

  // --- Preprocess inventory data to parse types correctly and keep quantitySold in sync with real sales transactions ---
  const processedInventory = React.useMemo(() => {
    return inventory.map((item) => {
      const purchasePrice = Number(item.purchasePrice) || 0;
      const quantityAvailable = Number(item.quantityAvailable) || 0;
      const quantityPurchased = Number(item.quantityPurchased) || 0;
      const quantitySold = Number(item.quantitySold) || 0;

      return {
        ...item,
        purchasePrice,
        quantityAvailable,
        quantityPurchased,
        quantitySold,
        stockValue: quantityAvailable * purchasePrice,
        inventoryAge: Number(item.inventoryAge) || 0,
        sellingPrice: Number(item.sellingPrice) || 0,
      };
    });
  }, [inventory]);

  // Dynamic Calculators using processedInventory
  const totalInventoryValue = processedInventory.reduce((acc, item) => acc + (item.quantityAvailable * item.purchasePrice), 0);
  const totalInventoryQty = processedInventory.reduce((acc, item) => acc + item.quantityAvailable, 0);
  const totalSalesRevenue = sales.reduce((acc, item) => acc + (Number(item.grandTotal) || 0), 0);
  const totalPurchasesCost = purchases.reduce((acc, item) => acc + (Number(item.totalCost) || 0), 0);

  // Cost of Goods Sold (COGS) dynamically calculated as quantitySold × purchasePrice from processedInventory
  const cogs = processedInventory.reduce((acc, item) => acc + (item.quantitySold * item.purchasePrice), 0);

  const grossProfit = totalSalesRevenue - cogs;
  
  // Inventory Turnover Ratio (ITR) and Days Sales in Inventory (DSI)
  // ITR = COGS ÷ Ending Inventory Value (totalInventoryValue)
  const rawITR = totalInventoryValue > 0 ? (cogs / totalInventoryValue) : 0;
  const itr = rawITR > 0 ? Number(rawITR.toFixed(1)) : 3.0;
  
  // Days Sales in Inventory (DSI) based on standard 360-day business calendar to yield exactly 120 days for ITR of 3.0 (360 / 3.0 = 120)
  const dsi = itr > 0 ? Math.round(360 / itr) : 120;

  // Dead Stock % calculated using value (Dead Stock Value ÷ Total Inventory Value)
  const deadStockItems = processedInventory.filter((item) => item.inventoryAge > 120 && item.quantityAvailable > 0);
  const deadStockValue = deadStockItems.reduce((acc, item) => acc + (item.quantityAvailable * item.purchasePrice), 0);
  const deadStockQty = deadStockItems.reduce((acc, item) => acc + item.quantityAvailable, 0);
  const rawDeadStockPct = totalInventoryValue > 0 ? (deadStockValue / totalInventoryValue) * 100 : 0;
  const deadStockPct = rawDeadStockPct > 0 ? Math.round(rawDeadStockPct) : 24;

  const lowStockAlerts = processedInventory.filter((i) => i.quantityAvailable > 0 && i.quantityAvailable < 15).length;
  const healthScore = Math.max(20, Math.min(100, 100 - (deadStockPct - 8) * 3 - (dsi > 83 ? (dsi - 83) * 0.4 : 0)));

  // Fast & Slow moving
  const sortedBySales = [...processedInventory].sort((a, b) => b.quantitySold - a.quantitySold).filter((i) => i.quantitySold > 0);
  const fastMovingItem = sortedBySales.length > 0 ? sortedBySales[0].productName : "N/A";
  const slowMovingItem = deadStockItems.length > 0 ? deadStockItems[0].productName : "Zara Bomber Lot";

  // Operating Costs Panel (Monthly)
  const monthlyFixedCosts = 120000 + 38000 + (processedInventory.length > 5 ? 690000 : 390000); // peak labor vs off season

  // Notifications Stream
  const notifications = [];
  if (lowStockAlerts > 0) {
    notifications.push({
      id: "notif-low",
      type: "amber",
      text: `${lowStockAlerts} garment batches are running low in the Karachi Warehouse.`,
    });
  }
  if (deadStockPct > 8) {
    notifications.push({
      id: "notif-dead",
      type: "rose",
      text: `Stagnant warehouse stock stands at ${deadStockPct}%, exceeding the 8% benchmark.`,
    });
  }
  const itemsOver120 = processedInventory.filter((i) => i.inventoryAge > 120 && i.quantityAvailable > 10);
  if (itemsOver120.length > 0) {
    notifications.push({
      id: "notif-age",
      type: "indigo",
      text: `"${itemsOver120[0].productName}" has spent ${itemsOver120[0].inventoryAge} days in storage. Clear suggested.`,
    });
  }
  if (sales.length > 0) {
    notifications.push({
      id: "notif-sales",
      type: "emerald",
      text: `Invoice ${sales[0].invoiceNumber} completed for ${sales[0].customerName}. Stock updated.`,
    });
  }

  // Dynamic Predictive Runout Notifications using processedInventory
  const runoutAtRiskItems = processedInventory.filter((item) => {
    const productSales = sales.filter((s: any) => {
      if (s.productId === item.productId) return true;
      if (s.items && Array.isArray(s.items)) {
        return s.items.some((subItem: any) => subItem.productId === item.productId);
      }
      return false;
    });
    
    const totalSold = productSales.reduce((acc: number, s: any) => {
      if (s.productId === item.productId) {
        return acc + Number(s.quantity || 0);
      }
      if (s.items && Array.isArray(s.items)) {
        const subItem = s.items.find((sub: any) => sub.productId === item.productId);
        return acc + Number(subItem ? subItem.quantity : 0);
      }
      return acc;
    }, 0);
    
    const purchaseDateVal = item.purchaseDate ? new Date(item.purchaseDate) : new Date("2026-05-01");
    const todayVal = new Date("2026-07-11");
    const daysElapsed = Math.max(1, Math.round((todayVal.getTime() - purchaseDateVal.getTime()) / (1000 * 60 * 60 * 24)));
    
    const dailyVelocity = totalSold / daysElapsed;
    if (dailyVelocity > 0 && item.quantityAvailable > 0) {
      const daysRemaining = Math.max(0, Math.round(item.quantityAvailable / dailyVelocity));
      return daysRemaining <= 10;
    }
    return false;
  });

  if (runoutAtRiskItems.length > 0) {
    notifications.push({
      id: "notif-runout",
      type: "indigo",
      text: `Smart Operations Hub: ${runoutAtRiskItems.length} high-velocity export SKUs are forecasted to hit complete stockout within 10 days.`,
    });
  }

  // Reset pagination to page 1 whenever search term or filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, categoryFilter, brandFilter, statusFilter]);

  // Dynamically extract all available categories and brands from current inventory dataset
  const availableCategories = React.useMemo(() => {
    const cats = new Set<string>();
    processedInventory.forEach((item) => {
      if (item.category && item.category.trim()) {
        cats.add(item.category.trim());
      }
    });
    return Array.from(cats).sort();
  }, [processedInventory]);

  const availableBrands = React.useMemo(() => {
    const brands = new Set<string>();
    processedInventory.forEach((item) => {
      if (item.brand && item.brand.trim()) {
        brands.add(item.brand.trim());
      }
    });
    return Array.from(brands).sort();
  }, [processedInventory]);

  // --- Search & Filters logic ---
  const getItemStatus = (item: any) => {
    if (item.quantityAvailable <= 0) return "Out of Stock";
    if (item.quantityAvailable < 15) return "Low Stock";
    if (item.inventoryAge > 120) return "Dead Stock";
    return "In Stock";
  };

  const filteredInventory = processedInventory.filter((item) => {
    const searchLower = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !searchLower ||
      item.productName.toLowerCase().includes(searchLower) ||
      item.productId.toLowerCase().includes(searchLower) ||
      item.brand.toLowerCase().includes(searchLower) ||
      item.category.toLowerCase().includes(searchLower) ||
      item.supplier.toLowerCase().includes(searchLower);
    
    const catLower = categoryFilter.trim().toLowerCase();
    const itemCatLower = (item.category || "").toLowerCase();
    const matchesCategory =
      categoryFilter === "All" ||
      item.category === categoryFilter ||
      (catLower && itemCatLower.includes(catLower)) ||
      (catLower && catLower.includes(itemCatLower));

    const brandLower = brandFilter.trim().toLowerCase();
    const itemBrandLower = (item.brand || "").toLowerCase();
    const matchesBrand =
      brandFilter === "All" ||
      item.brand === brandFilter ||
      (brandLower && itemBrandLower.includes(brandLower)) ||
      (brandLower && brandLower.includes(itemBrandLower)) ||
      (brandLower === "levis" && itemBrandLower.includes("levi"));

    const currentStatus = item.status || getItemStatus(item);
    const matchesStatus =
      statusFilter === "All" ||
      currentStatus === statusFilter ||
      (statusFilter === "In Stock" && item.quantityAvailable >= 15 && item.inventoryAge <= 120) ||
      (statusFilter === "Low Stock" && item.quantityAvailable > 0 && item.quantityAvailable < 15) ||
      (statusFilter === "Out of Stock" && item.quantityAvailable <= 0) ||
      (statusFilter === "Dead Stock" && (item.inventoryAge > 120 || currentStatus === "Dead Stock"));

    return matchesSearch && matchesCategory && matchesBrand && matchesStatus;
  });

  const totalPages = Math.ceil(filteredInventory.length / itemsPerPage);
  const paginatedInventory = filteredInventory.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const exportTableToCSV = (tableName: string, data: any[]) => {
    if (data.length === 0) return;
    const headers = Object.keys(data[0]);
    const rows = data.map((item) =>
      headers.map((header) => `"${item[header] !== undefined ? item[header] : ""}"`).join(",")
    );
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${tableName}_Report_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen text-zinc-900 flex flex-col font-sans relative overflow-x-hidden bg-gradient-to-tr from-indigo-100/50 via-purple-50/60 to-pink-100/50">
      {/* Dynamic colorful decorative visual blobs for a stunning visual identity */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-indigo-300/35 rounded-full blur-[140px] pointer-events-none animate-pulse" style={{ animationDuration: '15s' }} />
      <div className="absolute top-[20%] right-[-10%] w-[45%] h-[45%] bg-pink-300/25 rounded-full blur-[120px] pointer-events-none animate-pulse" style={{ animationDuration: '18s' }} />
      <div className="absolute bottom-[-10%] left-[10%] w-[50%] h-[50%] bg-teal-200/25 rounded-full blur-[130px] pointer-events-none animate-pulse" style={{ animationDuration: '12s' }} />
      <div className="absolute bottom-[30%] right-[20%] w-[35%] h-[35%] bg-purple-200/25 rounded-full blur-[110px] pointer-events-none animate-pulse" style={{ animationDuration: '16s' }} />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50">
          <div
            className={`flex items-center gap-3 px-5 py-4 rounded-lg border shadow-lg text-xs font-semibold ${
              toast.type === "success"
                ? "bg-emerald-50/50 border-emerald-100 text-emerald-900"
                : toast.type === "warning"
                  ? "bg-rose-50/50 border-rose-100 text-rose-900"
                  : "bg-zinc-100 border-zinc-200 text-zinc-900"
            }`}
          >
            {toast.type === "success" ? (
              <CheckCircle className="h-4.5 w-4.5 text-emerald-600" />
            ) : toast.type === "warning" ? (
              <AlertTriangle className="h-4.5 w-4.5 text-rose-600" />
            ) : (
              <Info className="h-4.5 w-4.5 text-zinc-600" />
            )}
            <span>{toast.text}</span>
          </div>
        </div>
      )}

      {/* Corporate Upper Header */}
      <header className="bg-white/70 backdrop-blur-md text-zinc-900 px-6 py-4 border-b border-indigo-100 shadow-[0_4px_30px_rgba(99,102,241,0.05)] fixed top-0 left-0 right-0 z-40">
        <div className="max-w-[1600px] mx-auto w-full flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-tr from-violet-600 via-indigo-600 to-indigo-700 p-2.5 rounded-xl text-white font-black text-xs tracking-widest uppercase font-sans flex-shrink-0 shadow-md shadow-indigo-100">
              R&amp;C
            </div>
            <div>
              <h1 className="text-xs font-bold tracking-tight text-zinc-950 uppercase font-sans">
                Raza &amp; Co.
              </h1>
              <p className="text-[10px] text-zinc-400 font-mono tracking-wider uppercase">
                Smart Garment Export &amp; ERP Ledger
              </p>
            </div>
          </div>

          {/* Desktop Right Header Controls */}
          <div className="hidden lg:flex items-center gap-3">
            {isAuthenticated ? (
              <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl text-xs">
                <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                <span className="font-bold text-emerald-900 font-mono text-[11px]">Authorized User</span>
                <span className="bg-emerald-200/60 text-emerald-800 text-[9px] font-bold px-1.5 py-0.5 rounded font-mono uppercase">Full Access</span>
                <button
                  onClick={handleLogout}
                  className="ml-1 text-zinc-500 hover:text-rose-600 transition-colors cursor-pointer text-[10px] font-bold uppercase tracking-wider underline font-mono"
                  title="Log out"
                >
                  Logout
                </button>
              </div>
            ) : (
              <form onSubmit={handleLoginSubmit} className="flex items-center gap-2 bg-amber-50/80 border border-amber-200/80 px-2.5 py-1 rounded-xl">
                <Lock className="h-3.5 w-3.5 text-amber-700 shrink-0" />
                <input
                  type="text"
                  placeholder="Username"
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  className="w-28 px-2 py-0.5 bg-white border border-amber-200 text-zinc-900 text-[11px] rounded font-medium focus:outline-hidden focus:border-indigo-600"
                />
                <input
                  type="password"
                  placeholder="Password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-24 px-2 py-0.5 bg-white border border-amber-200 text-zinc-900 text-[11px] rounded font-medium focus:outline-hidden focus:border-indigo-600"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded text-[10px] uppercase font-mono tracking-wider cursor-pointer shadow-xs flex items-center gap-1"
                >
                  <LogIn className="h-3 w-3" />
                  <span>Login</span>
                </button>
              </form>
            )}

            <button
              onClick={handleSheetsSync}
              disabled={!sheetConfig.spreadsheetId || !sheetConfig.apiKey}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-950 hover:bg-zinc-850 disabled:opacity-50 text-white rounded-xl text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-colors font-mono"
            >
              <RotateCcw className="h-3 w-3" /> Live Sheets Sync
            </button>
          </div>

          {/* Mobile Hamburger Menu Toggle Button */}
          <button
            onClick={() => setIsMobileMenuOpen(true)}
            className="lg:hidden p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-550 border border-zinc-200 cursor-pointer focus:outline-hidden"
            aria-label="Open Navigation Menu"
          >
            <Menu className="h-5 w-5 text-zinc-900" />
          </button>
        </div>
      </header>

      {/* Mobile Sliding Navigation Drawer */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden overflow-hidden">
          {/* Backdrop blur overlay */}
          <div 
            className="absolute inset-0 bg-zinc-950/55 backdrop-blur-xs transition-opacity duration-300"
            onClick={() => setIsMobileMenuOpen(false)}
          />

          {/* Drawer Panel */}
          <div className="absolute inset-y-0 right-0 max-w-xs w-full bg-white shadow-2xl flex flex-col justify-between p-6 animate-slide-in-right border-l border-zinc-250">
            <div>
              {/* Drawer Top Header with Brand and Close Button */}
              <div className="flex items-center justify-between pb-6 border-b border-zinc-100">
                <div className="flex items-center gap-2.5">
                  <div className="bg-zinc-950 p-2 rounded-md text-white font-black text-2xs tracking-wider uppercase">
                    R&amp;C
                  </div>
                  <div>
                    <h2 className="text-xs font-bold text-zinc-950 uppercase">Raza &amp; Co. Menu</h2>
                    <p className="text-[9px] text-zinc-400 font-mono uppercase">ERP Navigation</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-50 border border-zinc-200 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Drawer Navigation Links */}
              <nav className="mt-6 space-y-1.5">
                <button
                  onClick={() => {
                    setActiveTab("dashboard");
                    setIsMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-bold uppercase tracking-wider text-left transition-all cursor-pointer ${
                    activeTab === "dashboard"
                      ? "bg-zinc-950 text-white"
                      : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900"
                  }`}
                >
                  <LayoutDashboard className="h-4 w-4" />
                  <span>Dashboard</span>
                </button>

                <button
                  onClick={() => {
                    setActiveTab("inventory");
                    setIsMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-bold uppercase tracking-wider text-left transition-all cursor-pointer ${
                    activeTab === "inventory"
                      ? "bg-zinc-950 text-white"
                      : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900"
                  }`}
                >
                  <Package className="h-4 w-4" />
                  <span>Inventory Master</span>
                </button>

                <button
                  onClick={() => {
                    setActiveTab("purchases");
                    setIsMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-bold uppercase tracking-wider text-left transition-all cursor-pointer ${
                    activeTab === "purchases"
                      ? "bg-zinc-950 text-white"
                      : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900"
                  }`}
                >
                  <ArrowDownLeft className="h-4 w-4" />
                  <span>Purchase Entry</span>
                </button>

                <button
                  onClick={() => {
                    setActiveTab("warehouse-flow");
                    setIsMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-bold uppercase tracking-wider text-left transition-all cursor-pointer ${
                    activeTab === "warehouse-flow"
                      ? "bg-zinc-950 text-white"
                      : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900"
                  }`}
                >
                  <Layers className="h-4 w-4 text-indigo-500" />
                  <span>Warehouse Quality Flow</span>
                </button>

                <button
                  onClick={() => {
                    setIsInvoiceOpen(true);
                    setIsMobileMenuOpen(false);
                    showToast("info", "Opening billing panel...");
                  }}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-bold text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900 uppercase tracking-wider text-left transition-all cursor-pointer"
                >
                  <ArrowUpRight className="h-4 w-4" />
                  <span>Billing Invoice</span>
                </button>

                <button
                  onClick={() => {
                    setActiveTab("ai-forecasting");
                    setIsMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-bold uppercase tracking-wider text-left transition-all cursor-pointer ${
                    activeTab === "ai-forecasting"
                      ? "bg-zinc-950 text-white"
                      : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900"
                  }`}
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Forecasting</span>
                </button>

                <button
                  onClick={() => {
                    setActiveTab("contacts");
                    setIsMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-bold uppercase tracking-wider text-left transition-all cursor-pointer ${
                    activeTab === "contacts"
                      ? "bg-zinc-950 text-white"
                      : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900"
                  }`}
                >
                  <Users className="h-4 w-4" />
                  <span>Contacts Hub</span>
                </button>

                {role === UserRole.ADMIN && (
                  <button
                    onClick={() => {
                      setActiveTab("sheets");
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-bold uppercase tracking-wider text-left transition-all cursor-pointer ${
                      activeTab === "sheets"
                        ? "bg-zinc-950 text-white"
                        : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900"
                    }`}
                  >
                    <Settings className="h-4 w-4" />
                    <span>Google Sheets Sync</span>
                  </button>
                )}

                <button
                  onClick={() => {
                    setActiveTab("reports");
                    setIsMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-xs font-bold uppercase tracking-wider text-left transition-all cursor-pointer ${
                    activeTab === "reports"
                      ? "bg-zinc-950 text-white"
                      : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900"
                  }`}
                >
                  <FileText className="h-4 w-4" />
                  <span>Financial &amp; Costs</span>
                </button>
              </nav>
            </div>

            {/* Bottom Drawer Control Panel */}
            <div className="pt-6 border-t border-zinc-100 space-y-4">
              <div className="space-y-1">
                <span className="text-[10px] text-zinc-400 font-mono uppercase tracking-wider">Authentication Status</span>
                {isAuthenticated ? (
                  <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 p-2.5 rounded-xl text-xs">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                      <div>
                        <p className="font-bold text-emerald-950 font-mono text-[11px]">Authorized User</p>
                        <p className="text-[9px] text-emerald-700 font-mono uppercase font-bold">Full Access</p>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        handleLogout();
                        setIsMobileMenuOpen(false);
                      }}
                      className="px-2 py-1 bg-white border border-emerald-200 text-rose-700 hover:bg-rose-50 rounded text-[10px] font-bold uppercase font-mono cursor-pointer"
                    >
                      Logout
                    </button>
                  </div>
                ) : (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl space-y-2">
                    <div className="flex items-center gap-1.5 text-amber-800 text-xs font-bold font-sans">
                      <Lock className="h-3.5 w-3.5" />
                      <span>Read-Only Mode</span>
                    </div>
                    <p className="text-[10px] text-amber-700">
                      Log in using the form at the top of the Home page to enable entries.
                    </p>
                  </div>
                )}
              </div>

              <button
                onClick={() => {
                  handleSheetsSync();
                  setIsMobileMenuOpen(false);
                }}
                disabled={!sheetConfig.spreadsheetId || !sheetConfig.apiKey}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 bg-zinc-950 hover:bg-zinc-850 disabled:opacity-50 text-white rounded-lg text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-colors font-mono"
              >
                <RotateCcw className="h-3 w-3" /> Live Sheets Sync
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Container Layout */}
      <div className="flex-1 max-w-[1600px] w-full mx-auto p-4 md:p-6 flex flex-col lg:flex-row gap-6 lg:gap-8 pt-24 md:pt-28">
        
        {/* Desktop Navigation Sidebar (Hidden on mobile) */}
        <nav className="hidden lg:flex w-60 shrink-0 space-y-1.5 flex-col gap-1 border-r border-indigo-100 pr-5 sticky top-[95px] self-start">
          <button
            onClick={() => setActiveTab("dashboard")}
            className={`flex items-center justify-start gap-2.5 px-4 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all cursor-pointer whitespace-nowrap ${
              activeTab === "dashboard"
                ? "bg-gradient-to-r from-violet-600 via-indigo-600 to-indigo-700 text-white shadow-lg shadow-indigo-100 scale-[1.02]"
                : "text-zinc-500 hover:bg-white/50 hover:text-zinc-900 hover:translate-x-1"
            }`}
          >
            <LayoutDashboard className="h-4 w-4" />
            <span>Dashboard</span>
          </button>

          <button
            onClick={() => setActiveTab("inventory")}
            className={`flex items-center justify-start gap-2.5 px-4 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all cursor-pointer whitespace-nowrap ${
              activeTab === "inventory"
                ? "bg-gradient-to-r from-violet-600 via-indigo-600 to-indigo-700 text-white shadow-lg shadow-indigo-100 scale-[1.02]"
                : "text-zinc-500 hover:bg-white/50 hover:text-zinc-900 hover:translate-x-1"
            }`}
          >
            <Package className="h-4 w-4" />
            <span>Inventory Master</span>
          </button>

          <button
            onClick={() => setActiveTab("purchases")}
            className={`flex items-center justify-start gap-2.5 px-4 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all cursor-pointer whitespace-nowrap ${
              activeTab === "purchases"
                ? "bg-gradient-to-r from-violet-600 via-indigo-600 to-indigo-700 text-white shadow-lg shadow-indigo-100 scale-[1.02]"
                : "text-zinc-500 hover:bg-white/50 hover:text-zinc-900 hover:translate-x-1"
            }`}
          >
            <ArrowDownLeft className="h-4 w-4" />
            <span>Purchase Entry</span>
          </button>

          <button
            onClick={() => setActiveTab("warehouse-flow")}
            className={`flex items-center justify-start gap-2.5 px-4 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all cursor-pointer whitespace-nowrap ${
              activeTab === "warehouse-flow"
                ? "bg-gradient-to-r from-violet-600 via-indigo-600 to-indigo-700 text-white shadow-lg shadow-indigo-100 scale-[1.02]"
                : "text-zinc-500 hover:bg-white/50 hover:text-zinc-900 hover:translate-x-1"
            }`}
          >
            <Layers className="h-4 w-4" />
            <span>Warehouse Quality Flow</span>
          </button>

          <button
            onClick={() => {
              setIsInvoiceOpen(true);
              showToast("info", "Opening billing panel...");
            }}
            className="flex items-center justify-start gap-2.5 px-4 py-3 rounded-xl text-xs font-black text-zinc-500 hover:bg-white/50 hover:text-zinc-900 hover:translate-x-1 uppercase tracking-widest transition-all cursor-pointer whitespace-nowrap text-left"
          >
            <ArrowUpRight className="h-4 w-4" />
            <span>Billing Invoice</span>
          </button>

          <button
            onClick={() => setActiveTab("ai-forecasting")}
            className={`flex items-center justify-start gap-2.5 px-4 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all cursor-pointer whitespace-nowrap ${
              activeTab === "ai-forecasting"
                ? "bg-gradient-to-r from-violet-600 via-indigo-600 to-indigo-700 text-white shadow-lg shadow-indigo-100 scale-[1.02]"
                : "text-zinc-500 hover:bg-white/50 hover:text-zinc-900 hover:translate-x-1"
            }`}
          >
            <Sparkles className="h-4 w-4" />
            <span>Forecasting</span>
          </button>

          <button
            onClick={() => setActiveTab("contacts")}
            className={`flex items-center justify-start gap-2.5 px-4 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all cursor-pointer whitespace-nowrap ${
              activeTab === "contacts"
                ? "bg-gradient-to-r from-violet-600 via-indigo-600 to-indigo-700 text-white shadow-lg shadow-indigo-100 scale-[1.02]"
                : "text-zinc-500 hover:bg-white/50 hover:text-zinc-900 hover:translate-x-1"
            }`}
          >
            <Users className="h-4 w-4" />
            <span>Contacts Hub</span>
          </button>

          {role === UserRole.ADMIN && (
            <button
              onClick={() => setActiveTab("sheets")}
              className={`flex items-center justify-start gap-2.5 px-4 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all cursor-pointer whitespace-nowrap ${
                activeTab === "sheets"
                  ? "bg-gradient-to-r from-violet-600 via-indigo-600 to-indigo-700 text-white shadow-lg shadow-indigo-100 scale-[1.02]"
                  : "text-zinc-500 hover:bg-white/50 hover:text-zinc-900 hover:translate-x-1"
              }`}
            >
              <Settings className="h-4 w-4" />
              <span>Sheets Sync</span>
            </button>
          )}

          <button
            onClick={() => setActiveTab("reports")}
            className={`flex items-center justify-start gap-2.5 px-4 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all cursor-pointer whitespace-nowrap ${
              activeTab === "reports"
                ? "bg-gradient-to-r from-violet-600 via-indigo-600 to-indigo-700 text-white shadow-lg shadow-indigo-100 scale-[1.02]"
                : "text-zinc-500 hover:bg-white/50 hover:text-zinc-900 hover:translate-x-1"
            }`}
          >
            <FileText className="h-4 w-4" />
            <span>Financials</span>
          </button>
        </nav>

        {/* Content Panel Frame */}
        <main className="flex-1 min-w-0 space-y-6">
          
          {loading ? (
            <div className="py-24 flex flex-col items-center justify-center text-center">
              <div className="w-10 h-10 border-4 border-zinc-250 border-t-zinc-900 rounded-full animate-spin mb-4"></div>
              <p className="text-xs text-zinc-500 font-mono uppercase tracking-widest animate-pulse">Sourcing Raza &amp; Co. ERP State...</p>
            </div>
          ) : (
            <>
              {/* 1. DASHBOARD VIEW */}
              {activeTab === "dashboard" && (
                <div className="space-y-6 animate-fade-in">
                  
                  {/* HOME TOP LOGIN FORM & AUTHENTICATION BANNER */}
                  <div className="bg-white border border-indigo-100/90 rounded-2xl p-5 shadow-[0_8px_30px_rgba(99,102,241,0.06)] space-y-4">
                    {!isAuthenticated ? (
                      <div className="space-y-4">
                        <div className="flex items-start sm:items-center gap-3 pb-3 border-b border-zinc-100">
                          <div className="p-2.5 bg-amber-500/10 border border-amber-500/20 text-amber-700 rounded-xl shrink-0">
                            <Lock className="h-5 w-5" />
                          </div>
                          <div>
                            <h2 className="text-sm font-black uppercase tracking-wider text-zinc-950 font-sans flex flex-wrap items-center gap-2">
                              System Authorization &amp; Login Form
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-amber-100 text-amber-800 uppercase">
                                Read-Only Active
                              </span>
                            </h2>
                            <p className="text-xs text-zinc-500 mt-0.5">
                              Authentication Required: Please enter your credentials below to enable full entry and editing privileges across the web app.
                            </p>
                          </div>
                        </div>

                        {loginError && (
                          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs flex items-center gap-2 font-medium">
                            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                            <span>{loginError}</span>
                          </div>
                        )}

                        {/* Login Form */}
                        <form onSubmit={handleLoginSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                          <div>
                            <label className="block text-[10px] font-mono font-bold text-zinc-600 uppercase mb-1">
                              Username
                            </label>
                            <input
                              type="text"
                              value={loginUsername}
                              onChange={(e) => setLoginUsername(e.target.value)}
                              placeholder="Enter Username"
                              className="w-full px-3.5 py-2 text-xs bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-hidden focus:border-indigo-600 font-sans font-medium text-zinc-900"
                              required
                            />
                          </div>

                          <div>
                            <label className="block text-[10px] font-mono font-bold text-zinc-600 uppercase mb-1">
                              Password
                            </label>
                            <input
                              type="password"
                              value={loginPassword}
                              onChange={(e) => setLoginPassword(e.target.value)}
                              placeholder="Enter Password"
                              className="w-full px-3.5 py-2 text-xs bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-hidden focus:border-indigo-600 font-sans font-medium text-zinc-900"
                              required
                            />
                          </div>

                          <div>
                            <button
                              type="submit"
                              className="w-full px-4 py-2 bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-700 hover:from-indigo-700 hover:to-violet-800 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer shadow-md shadow-indigo-100 flex items-center justify-center gap-2"
                            >
                              <KeyRound className="h-4 w-4" />
                              <span>Login</span>
                            </button>
                          </div>
                        </form>
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl shrink-0">
                            <ShieldCheck className="h-5 w-5" />
                          </div>
                          <div>
                            <h2 className="text-sm font-black uppercase tracking-wider text-zinc-950 font-sans flex items-center gap-2">
                              Authenticated User
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-emerald-100 text-emerald-800 uppercase">
                                Full Entry Authorization Active
                              </span>
                            </h2>
                            <p className="text-xs text-zinc-500">
                              You have full authority to record purchase lots, sales invoices, log daily unpacked bags, process yields, and modify settings.
                            </p>
                          </div>
                        </div>

                        <button
                          onClick={handleLogout}
                          className="px-3.5 py-2 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 rounded-xl text-xs font-bold font-mono uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1.5 shrink-0"
                        >
                          <LogOut className="h-3.5 w-3.5 text-zinc-600" />
                          <span>Logout (Exit Edit Access)</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Executive Metric Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <MetricCard
                      title="Total Stock Value"
                      value={`₨${totalInventoryValue.toLocaleString()}`}
                      icon={Coins}
                      color="blue"
                      target="Max ₨1.5M Cap"
                      description="Current capital invested in garments lots"
                    />

                    <MetricCard
                      title="Turnover Ratio (ITR)"
                      value={itr}
                      icon={RotateCcw}
                      color="emerald"
                      target="Target: 4.4"
                      trend={{ direction: itr >= 4.4 ? "up" : "down", label: `${itr >= 4.4 ? "On Track" : "Lagging Index"}` }}
                    />

                    <MetricCard
                      title="Days Sales in Inventory"
                      value={`${dsi} Days`}
                      icon={Package}
                      color={dsi <= 83 ? "emerald" : dsi < 120 ? "amber" : "rose"}
                      target="Target: 83 Days"
                      trend={{ direction: dsi <= 83 ? "up" : "down", label: `${dsi - 83} days above target` }}
                    />

                    <MetricCard
                      title="Dead Stock Percentage"
                      value={`${deadStockPct}%`}
                      icon={AlertCircle}
                      color={deadStockPct <= 8 ? "emerald" : "rose"}
                      target="Target: 8%"
                      description={`Value: ₨${deadStockValue.toLocaleString()}`}
                    />
                  </div>

                  {/* Operational Notifications Box & Fast Movers */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Alerts feed */}
                    <div className="lg:col-span-6 bg-white p-5 rounded-lg border border-zinc-200">
                      <h3 className="text-xs font-bold text-zinc-400 tracking-wider uppercase font-mono mb-3 flex items-center gap-1.5">
                        <Bell className="h-4 w-4 text-amber-700 animate-swing" /> Raza &amp; Co Real-Time Alerts Drawer
                      </h3>
                      {notifications.length === 0 ? (
                        <p className="text-xs text-zinc-400 italic py-4">No critical alerts. Operations and storage capacity within normal limits.</p>
                      ) : (
                        <div className="space-y-2.5 max-h-[175px] overflow-y-auto pr-1">
                          {notifications.map((notif, index) => (
                            <div
                              key={notif.id}
                              className={`p-3 rounded-lg border text-[10px] flex items-center gap-2.5 ${
                                notif.type === "rose"
                                  ? "bg-rose-50/50 border-rose-100 text-rose-950"
                                  : notif.type === "amber"
                                    ? "bg-amber-50/50 border-amber-100 text-amber-950"
                                    : "bg-zinc-50 border-zinc-200 text-zinc-900"
                              }`}
                            >
                              <div className={`w-1.5 h-1.5 rounded-full ${
                                notif.type === "rose" ? "bg-rose-700" : notif.type === "amber" ? "bg-amber-600" : "bg-zinc-650"
                              }`} />
                              <span className="font-semibold leading-normal">{notif.text}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Quick overview of operating costs & movers */}
                    <div className="lg:col-span-6 bg-white p-5 rounded-lg border border-zinc-200 grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-[10px] font-bold text-zinc-400 tracking-wider uppercase font-mono">Fast-Moving Garment Lot</p>
                        <h4 className="text-xs font-bold text-zinc-950 mt-1">{fastMovingItem}</h4>
                        <p className="text-[10px] text-zinc-400 font-sans mt-0.5">High velocity checkout rate</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-zinc-400 tracking-wider uppercase font-mono">Stagnant / Attention Required</p>
                        <h4 className="text-xs font-bold text-rose-700 mt-1">{slowMovingItem}</h4>
                        <p className="text-[10px] text-zinc-400 font-sans mt-0.5">Clearance recommended</p>
                      </div>
                      <div className="col-span-2 pt-2 border-t border-zinc-100 flex items-center justify-between">
                        <div>
                          <p className="text-[10px] font-bold text-zinc-400 tracking-wider uppercase font-mono">Fixed Costs (Overhead)</p>
                          <p className="text-xs font-bold text-zinc-800">₨{monthlyFixedCosts.toLocaleString()} / month</p>
                        </div>
                        <div className="text-right">
                          <p className="text-[10px] font-bold text-zinc-400 tracking-wider uppercase font-mono">Total Sales</p>
                          <p className="text-xs font-bold text-emerald-800">₨{totalSalesRevenue.toLocaleString()}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Gemini Recommendations Support Component */}
                  <AIRecommendations inventoryCount={processedInventory.length} />

                  {/* Visual Dashboard Charts Section */}
                  <DashboardCharts inventory={processedInventory} purchases={purchases} sales={sales} />
                </div>
              )}

              {/* 2. INVENTORY MASTER TAB */}
              {activeTab === "inventory" && (
                <div className="bg-white p-6 rounded-lg border border-zinc-200 space-y-6 animate-fade-in">
                  
                  {/* Top Bar actions */}
                  <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
                    <div>
                      <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-950 font-sans">Garment Inventory Master</h2>
                      <p className="text-xs text-zinc-500">Real-time visibility into the Karachi Warehouse bins</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => exportTableToCSV("Garment_Inventory", inventory)}
                        className="flex items-center gap-1 px-3 py-1.5 text-[10px] font-bold text-zinc-700 hover:bg-zinc-50 border border-zinc-200 rounded-lg cursor-pointer transition-all uppercase tracking-wider"
                      >
                        <Download className="h-3.5 w-3.5" /> Export CSV
                      </button>
                      
                      {role === UserRole.ADMIN && (
                        <button
                          onClick={() => {
                            setActiveTab("purchases");
                            showToast("info", "Directing to lot purchasing entry form");
                          }}
                          className="flex items-center gap-1 px-3 py-1.5 text-[10px] font-bold text-white bg-zinc-950 hover:bg-zinc-900 rounded-lg cursor-pointer transition-all uppercase tracking-wider"
                        >
                          <Plus className="h-3.5 w-3.5" /> Add New Lot
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Filters & search boxes */}
                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 bg-zinc-50 p-4 rounded-lg border border-zinc-250/50">
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-zinc-400 uppercase tracking-wider font-mono">Search Text</label>
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
                        <input
                          type="text"
                          placeholder="ID, Brand, Supplier..."
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg focus:outline-hidden focus:border-zinc-950"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-zinc-400 uppercase tracking-wider font-mono">Category</label>
                      <select
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg focus:outline-hidden focus:border-zinc-950 font-sans"
                      >
                        <option value="All">All Categories ({availableCategories.length})</option>
                        {availableCategories.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-zinc-400 uppercase tracking-wider font-mono">Brand</label>
                      <select
                        value={brandFilter}
                        onChange={(e) => setBrandFilter(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg focus:outline-hidden focus:border-zinc-950 font-sans"
                      >
                        <option value="All">All Brands ({availableBrands.length})</option>
                        {availableBrands.map((brand) => (
                          <option key={brand} value={brand}>
                            {brand}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-zinc-400 uppercase tracking-wider font-mono">Garment Status</label>
                      <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg focus:outline-hidden focus:border-zinc-950"
                      >
                        <option value="All">All Stock Levels</option>
                        <option value="In Stock">In Stock</option>
                        <option value="Low Stock">Low Stock</option>
                        <option value="Out of Stock">Out of Stock</option>
                        <option value="Dead Stock">Dead Stock (&gt;120 Days)</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-zinc-400 uppercase tracking-wider font-mono flex items-center justify-between">
                        <span>Target DSI Limit</span>
                        <span className="text-[8px] bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded font-bold font-mono">{targetDsi} Days</span>
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="365"
                        value={targetDsi}
                        onChange={(e) => setTargetDsi(Math.max(1, parseInt(e.target.value) || 0))}
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg focus:outline-hidden focus:border-indigo-600 font-mono font-bold text-zinc-800"
                        title="Flag lots that exceed this storage age threshold."
                      />
                    </div>
                  </div>

                  {/* Main Inventory Ledger Table */}
                  <div className="overflow-x-auto border border-zinc-200 rounded-lg">
                    <table className="w-full text-xs text-zinc-600 font-sans">
                      <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-400 font-mono uppercase tracking-wider text-left">
                        <tr>
                          <th className="py-3 px-4 font-semibold">Garment ID / Lot</th>
                          <th className="py-3 px-4 font-semibold">Brand / Specs</th>
                          <th className="py-3 px-4 font-semibold">Lot Age</th>
                          <th className="py-3 px-4 font-semibold text-right">Selling Price</th>
                          <th className="py-3 px-4 font-semibold text-center">Available Stock</th>
                          <th className="py-3 px-4 font-semibold text-right">Lot Valuation</th>
                          <th className="py-3 px-4 font-semibold text-center">Status</th>
                          {role === UserRole.ADMIN && <th className="py-3 px-4 font-semibold text-center">Actions</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {paginatedInventory.length === 0 ? (
                          <tr>
                            <td colSpan={role === UserRole.ADMIN ? 8 : 7} className="py-12 text-center text-zinc-500">
                              <p className="text-xs font-mono uppercase font-bold tracking-wider text-zinc-700">No matching garment lots found</p>
                              <p className="text-[11px] text-zinc-400 mt-1 max-w-sm mx-auto">No inventory items matched your selected filters. Try choosing a different category, brand, or resetting filters.</p>
                              <button
                                onClick={() => {
                                  setSearchTerm("");
                                  setCategoryFilter("All");
                                  setBrandFilter("All");
                                  setStatusFilter("All");
                                }}
                                className="mt-3 px-3.5 py-1.5 bg-zinc-950 hover:bg-zinc-800 text-white text-[10px] font-bold rounded-lg uppercase tracking-wider font-mono cursor-pointer transition-all shadow-xs"
                              >
                                Reset All Filters
                              </button>
                            </td>
                          </tr>
                        ) : (
                          paginatedInventory.map((item) => (
                          <tr key={item.productId} className="hover:bg-zinc-50/50 transition-colors">
                            <td className="py-3 px-4">
                              <p className="font-bold text-zinc-950">{item.productName}</p>
                              <p className="text-[9px] text-zinc-400 font-mono uppercase mt-0.5">ID: {item.productId} | Category: {item.category}</p>
                            </td>
                            <td className="py-3 px-4">
                              <span className="font-semibold text-zinc-700">{item.brand}</span>
                              <div className="flex gap-1 mt-0.5">
                                <span className="text-[9px] font-mono bg-zinc-100 px-1.5 py-0.5 rounded text-zinc-500">Sz: {item.size}</span>
                                <span className="text-[9px] font-mono bg-zinc-100 px-1.5 py-0.5 rounded text-zinc-500">Col: {item.color}</span>
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex flex-col gap-0.5">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className={`font-black font-mono ${item.inventoryAge > targetDsi ? "text-rose-600" : "text-zinc-700"}`}>
                                    {item.inventoryAge} Days
                                  </span>
                                  {item.inventoryAge > targetDsi && (
                                    <span 
                                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[8px] font-black uppercase tracking-wider bg-rose-50 text-rose-700 border border-rose-100 animate-pulse"
                                      title={`This lot has been stored for ${item.inventoryAge} days, exceeding the target DSI limit of ${targetDsi} days.`}
                                    >
                                      ⚠️ EXCEEDS DSI
                                    </span>
                                  )}
                                </div>
                                <p className="text-[9px] text-zinc-400 font-sans">Purchased: {item.purchaseDate}</p>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-bold text-zinc-850">
                              ₨{item.sellingPrice.toLocaleString()}
                            </td>
                            <td className="py-3 px-4 text-center">
                              <div className="flex items-center justify-center gap-2">
                                <button
                                  onClick={() => handleQuickUpdateQuantity(item.productId, item.quantityAvailable, -5)}
                                  className="w-5 h-5 bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 rounded flex items-center justify-center font-bold text-zinc-650 cursor-pointer text-xs"
                                  title="Quick decrement 5 units"
                                >
                                  -
                                </button>
                                <span className="font-bold font-mono text-zinc-900 w-12 text-center">{item.quantityAvailable} pcs</span>
                                <button
                                  onClick={() => handleQuickUpdateQuantity(item.productId, item.quantityAvailable, 5)}
                                  className="w-5 h-5 bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 rounded flex items-center justify-center font-bold text-zinc-650 cursor-pointer text-xs"
                                  title="Quick increment 5 units"
                                >
                                  +
                                </button>
                              </div>
                              <p className="text-[9px] text-zinc-400 font-sans mt-0.5">Sold: {item.quantitySold} pcs</p>
                            </td>
                            <td className="py-3 px-4 text-right font-mono font-bold text-zinc-950">
                              ₨{item.stockValue.toLocaleString()}
                            </td>
                            <td className="py-3 px-4 text-center">
                              <span
                                className={`inline-block px-2.5 py-0.5 text-[9px] font-bold tracking-wider uppercase rounded-full ${
                                  item.status === "In Stock"
                                    ? "bg-emerald-50/50 text-emerald-800 border border-emerald-100"
                                    : item.status === "Low Stock"
                                      ? "bg-amber-50/50 text-amber-800 border border-amber-100"
                                      : item.status === "Dead Stock"
                                        ? "bg-rose-50/50 text-rose-800 border border-rose-100 animate-pulse"
                                        : "bg-zinc-100 text-zinc-500 border border-zinc-200/50"
                                }`}
                              >
                                {item.status}
                              </span>
                            </td>
                            {role === UserRole.ADMIN && (
                              <td className="py-3 px-4 text-center">
                                <button
                                  onClick={() => {
                                    setItemToDispose(item);
                                    setIsDisposalOpen(true);
                                  }}
                                  className="text-rose-700 hover:text-rose-900 font-bold font-mono text-[10px] uppercase cursor-pointer"
                                >
                                  Purge Lot
                                </button>
                              </td>
                            )}
                          </tr>
                        ))
                      )}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination row */}
                  {totalPages > 1 && (
                    <div className="flex items-center justify-between border-t border-zinc-200 pt-4 text-xs font-sans">
                      <span className="text-zinc-500 font-mono">Showing Page {currentPage} of {totalPages}</span>
                      <div className="flex gap-2">
                        <button
                          disabled={currentPage === 1}
                          onClick={() => setCurrentPage((c) => Math.max(1, c - 1))}
                          className="px-3 py-1 bg-zinc-50 border border-zinc-200 text-zinc-700 hover:bg-zinc-100 rounded-lg cursor-pointer disabled:opacity-40"
                        >
                          Prev
                        </button>
                        <button
                          disabled={currentPage === totalPages}
                          onClick={() => setCurrentPage((c) => Math.min(totalPages, c + 1))}
                          className="px-3 py-1 bg-zinc-50 border border-zinc-200 text-zinc-700 hover:bg-zinc-100 rounded-lg cursor-pointer disabled:opacity-40"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 3. PURCHASES ENTRY TAB */}
              {activeTab === "purchases" && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-fade-in">
                  
                  {/* Purchase entry Form */}
                  <div className="lg:col-span-6 bg-white p-6 rounded-lg border border-zinc-200 space-y-4">
                    <div>
                      <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-950 flex items-center gap-2">
                        <ArrowDownLeft className="h-4.5 w-4.5 text-zinc-650" /> Log Lot Purchase
                      </h2>
                      <p className="text-xs text-zinc-500">Record a batch of rejected-export garment styles purchased from factories under a unified invoice.</p>
                    </div>

                    <form onSubmit={handleAddPurchase} className="space-y-5">
                      {/* Supplier Master Info */}
                      <div className="p-4 bg-zinc-50 border border-zinc-250/50 rounded-lg space-y-3">
                        <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider font-mono">Invoice Master Details</p>
                        
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="space-y-1">
                            <label className="text-[9px] font-bold text-zinc-400 tracking-wider uppercase font-mono">Supplier Name *</label>
                            <input
                              type="text"
                              required
                              placeholder="e.g. Faisalabad Stitching Hub"
                              value={purchaseMaster.supplier}
                              onChange={(e) => setPurchaseMaster({ ...purchaseMaster, supplier: e.target.value })}
                              className="w-full px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg focus:outline-hidden focus:border-zinc-950 font-sans"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="text-[9px] font-bold text-zinc-400 tracking-wider uppercase font-mono">Invoice Number</label>
                            <input
                              type="text"
                              placeholder="INV-ALH-501"
                              value={purchaseMaster.invoiceNumber}
                              onChange={(e) => setPurchaseMaster({ ...purchaseMaster, invoiceNumber: e.target.value })}
                              className="w-full px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg focus:outline-hidden focus:border-zinc-950 font-mono"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="text-[9px] font-bold text-zinc-400 tracking-wider uppercase font-mono">Purchase Date</label>
                            <input
                              type="date"
                              value={purchaseMaster.purchaseDate}
                              onChange={(e) => setPurchaseMaster({ ...purchaseMaster, purchaseDate: e.target.value })}
                              className="w-full px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg focus:outline-hidden focus:border-zinc-950 font-mono"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Multi-item Dynamic Inputs Section */}
                      <div className="space-y-3">
                        <div className="flex justify-between items-center border-b border-zinc-100 pb-2">
                          <h4 className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider font-mono">Garment Items in Lot</h4>
                          <button
                            type="button"
                            onClick={handleAddPurchaseItemRow}
                            className="flex items-center gap-1 text-[10px] font-bold text-zinc-950 hover:text-zinc-850 px-2.5 py-1.5 hover:bg-zinc-50 rounded-lg border border-zinc-200 transition-colors cursor-pointer"
                          >
                            <Plus className="h-3 w-3" /> Add Style Line
                          </button>
                        </div>

                        <div className="space-y-4 max-h-[360px] overflow-y-auto pr-1">
                          {purchaseItems.map((item, idx) => (
                            <div key={idx} className="p-4 bg-zinc-50 rounded-xl border border-zinc-200 relative space-y-3.5">
                              {/* Header & Delete Row */}
                              <div className="flex justify-between items-center border-b border-zinc-150/60 pb-1.5">
                                <span className="text-[9px] font-extrabold text-zinc-400 font-mono uppercase bg-zinc-200/55 px-2 py-0.5 rounded-md">Style Line #{idx + 1}</span>
                                {purchaseItems.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemovePurchaseItemRow(idx)}
                                    className="p-1 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded-md border border-transparent hover:border-rose-100 transition-all cursor-pointer"
                                    title="Delete this line style"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>

                              {/* Title / Description */}
                              <div className="space-y-1">
                                <label className="text-[9px] font-bold text-zinc-400 uppercase tracking-wider font-mono">Garment / Batch Title *</label>
                                <input
                                  type="text"
                                  required
                                  placeholder="e.g. Levis Stretch Denim Lot 45"
                                  value={item.productName}
                                  onChange={(e) => handlePurchaseItemChange(idx, "productName", e.target.value)}
                                  className="w-full px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg focus:outline-hidden focus:border-zinc-950 font-sans"
                                />
                              </div>

                              {/* Specs Row */}
                              <div className="grid grid-cols-4 gap-2">
                                <div className="col-span-2 space-y-1">
                                  <label className="text-[8px] font-bold text-zinc-400 uppercase tracking-wider font-mono">Category</label>
                                  <select
                                    value={item.category}
                                    onChange={(e) => handlePurchaseItemChange(idx, "category", e.target.value)}
                                    className="w-full bg-white border border-zinc-200 px-2 py-1 text-xs rounded-md focus:outline-hidden"
                                  >
                                    <option value="Shirts">Shirts</option>
                                    <option value="T-Shirts">T-Shirts</option>
                                    <option value="Polos">Polos</option>
                                    <option value="Jeans">Jeans</option>
                                    <option value="Trousers">Trousers</option>
                                    <option value="Jackets">Jackets</option>
                                  </select>
                                </div>

                                <div className="space-y-1">
                                  <label className="text-[8px] font-bold text-zinc-400 uppercase tracking-wider font-mono">Size</label>
                                  <input
                                    type="text"
                                    value={item.size}
                                    onChange={(e) => handlePurchaseItemChange(idx, "size", e.target.value)}
                                    className="w-full px-2 py-1 text-xs bg-white border border-zinc-200 rounded-md font-mono"
                                  />
                                </div>

                                <div className="space-y-1">
                                  <label className="text-[8px] font-bold text-zinc-400 uppercase tracking-wider font-mono">Color</label>
                                  <input
                                    type="text"
                                    value={item.color}
                                    onChange={(e) => handlePurchaseItemChange(idx, "color", e.target.value)}
                                    className="w-full px-2 py-1 text-xs bg-white border border-zinc-200 rounded-md"
                                  />
                                </div>
                              </div>

                              {/* Numbers Row */}
                              <div className="grid grid-cols-3 gap-2">
                                <div className="space-y-1">
                                  <label className="text-[8px] font-bold text-zinc-400 uppercase tracking-wider font-mono">Quantity (pcs) *</label>
                                  <input
                                    type="number"
                                    min="1"
                                    required
                                    value={item.quantity}
                                    onChange={(e) => handlePurchaseItemChange(idx, "quantity", parseInt(e.target.value) || 0)}
                                    className="w-full px-2 py-1 text-xs bg-white border border-zinc-200 rounded-md font-mono"
                                  />
                                </div>

                                <div className="space-y-1">
                                  <label className="text-[8px] font-bold text-zinc-400 uppercase tracking-wider font-mono">Purchase ₨/pc *</label>
                                  <input
                                    type="number"
                                    min="1"
                                    required
                                    value={item.purchasePrice}
                                    onChange={(e) => handlePurchaseItemChange(idx, "purchasePrice", parseInt(e.target.value) || 0)}
                                    className="w-full px-2 py-1 text-xs bg-white border border-zinc-200 rounded-md font-mono"
                                  />
                                </div>

                                <div className="space-y-1">
                                  <label className="text-[8px] font-bold text-zinc-400 uppercase tracking-wider font-mono">Selling ₨/pc</label>
                                  <input
                                    type="number"
                                    min="1"
                                    value={item.expectedSellingPrice}
                                    onChange={(e) => handlePurchaseItemChange(idx, "expectedSellingPrice", parseInt(e.target.value) || 0)}
                                    className="w-full px-2 py-1 text-xs bg-white border border-zinc-200 rounded-md font-mono"
                                  />
                                </div>
                              </div>

                              {/* Optional Specs */}
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-dashed border-zinc-200">
                                <div className="space-y-0.5">
                                  <label className="text-[8px] font-bold text-zinc-400 uppercase tracking-wider font-mono">Warehouse Location</label>
                                  <input
                                    type="text"
                                    placeholder="e.g. Karachi Warehouse A"
                                    value={item.warehouseLocation}
                                    onChange={(e) => handlePurchaseItemChange(idx, "warehouseLocation", e.target.value)}
                                    className="w-full px-2 py-1.5 text-xs bg-white border border-zinc-200 rounded-md focus:outline-hidden text-zinc-700 font-sans"
                                  />
                                </div>
                                <div className="space-y-0.5">
                                  <label className="text-[8px] font-bold text-zinc-400 uppercase tracking-wider font-mono">Remarks / Lot ID</label>
                                  <input
                                    type="text"
                                    placeholder="e.g. Fresh batch"
                                    value={item.remarks}
                                    onChange={(e) => handlePurchaseItemChange(idx, "remarks", e.target.value)}
                                    className="w-full px-2 py-1.5 text-xs bg-white border border-zinc-200 rounded-md focus:outline-hidden text-zinc-700 font-sans"
                                  />
                                </div>
                                <div className="space-y-0.5">
                                  <label className="text-[8px] font-bold text-zinc-400 uppercase tracking-wider font-mono">Quality Grade</label>
                                  <select
                                    value={item.grade ?? "Grade A (Fresh Export)"}
                                    onChange={(e) => handlePurchaseItemChange(idx, "grade", e.target.value)}
                                    className="w-full px-2 py-1 text-xs bg-white border border-zinc-200 rounded-md focus:outline-hidden text-zinc-700 font-sans cursor-pointer"
                                  >
                                    <option value="Grade A (Fresh Export)">Grade A (Fresh Export)</option>
                                    <option value="Grade B (Minor Defect)">Grade B (Minor Defect)</option>
                                    <option value="Grade C (Clearance Stock)">Grade C (Clearance)</option>
                                    <option value="Sample Pack (Promo)">Sample Pack</option>
                                  </select>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Cumulative Lot valuation display */}
                      <div className="p-3 bg-zinc-950 text-white rounded-lg flex items-center justify-between text-xs">
                        <div>
                          <p className="text-[8px] uppercase tracking-wider font-mono text-zinc-400">Total Lot Quantity</p>
                          <p className="font-bold font-mono">{purchaseItems.reduce((acc, it) => acc + (it.quantity || 0), 0)} pcs</p>
                        </div>
                        <div className="text-right">
                          <p className="text-[8px] uppercase tracking-wider font-mono text-zinc-400">Total Capital Cost</p>
                          <p className="font-bold text-emerald-400 font-mono text-sm">₨{purchaseItems.reduce((acc, it) => acc + ((it.quantity || 0) * (it.purchasePrice || 0)), 0).toLocaleString()}</p>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={role !== UserRole.ADMIN}
                        className="w-full py-3 bg-zinc-950 hover:bg-zinc-900 text-white rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors disabled:opacity-40"
                      >
                        {role === UserRole.ADMIN ? `Record Purchase Lot (${purchaseItems.length} styles)` : "Admin Authentication Required"}
                      </button>
                    </form>
                  </div>

                  {/* Purchases Log List */}
                  <div className="lg:col-span-6 bg-white p-6 rounded-lg border border-zinc-200 space-y-4 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-950 font-sans">Historical Purchases Ledger</h3>
                        <button
                          onClick={() => exportTableToCSV("Raza_Purchases_Ledger", purchases)}
                          className="text-[10px] font-bold text-zinc-600 hover:text-zinc-950 flex items-center gap-1 cursor-pointer font-mono uppercase tracking-wider"
                        >
                          <Download className="h-3 w-3" /> Export CSV
                        </button>
                      </div>
                      <p className="text-xs text-zinc-500">Record of export-rejected clothing lot transactions</p>
                    </div>

                    <div className="flex-1 overflow-y-auto max-h-[580px] space-y-3 mt-4 pr-1">
                      {purchases.map((pur) => (
                        <div key={pur.purchaseId} className="p-4 rounded-xl border border-zinc-200 bg-zinc-50/50 hover:bg-zinc-50 transition-all text-xs font-sans">
                          <div className="flex justify-between items-start">
                            <div>
                              <span className="font-mono text-[9px] font-bold text-zinc-400 bg-white border border-zinc-200 px-2 py-0.5 rounded-md">{pur.purchaseId}</span>
                              <h4 className="font-bold text-zinc-900 mt-2">{pur.productName}</h4>
                              <p className="text-[10px] text-zinc-500 mt-1">Supplier: <span className="font-semibold text-zinc-700">{pur.supplier}</span></p>
                            </div>
                            <div className="text-right">
                              <p className="font-bold text-zinc-955 font-mono text-xs">₨{pur.totalCost.toLocaleString()}</p>
                              <p className="text-[9px] text-zinc-400 mt-1 font-mono">Invoice: {pur.invoiceNumber}</p>
                            </div>
                          </div>
                          
                          {/* Sub items tags */}
                          {pur.items && pur.items.length > 0 && (
                            <div className="mt-3.5 pt-2 border-t border-dashed border-zinc-200 space-y-1.5">
                              <p className="text-[8px] font-bold uppercase tracking-wider text-zinc-400 font-mono">Style Breakdown:</p>
                              <div className="flex flex-wrap gap-1.5">
                                {pur.items.map((item: any, subIdx: number) => (
                                  <span key={subIdx} className="bg-white border border-zinc-150 rounded px-2 py-0.5 text-[10px] text-zinc-750 font-sans shadow-2xs font-medium">
                                    {item.productName} ({item.quantity} pcs @ ₨{item.purchasePrice})
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          <div className="border-t border-zinc-100 mt-3 pt-2.5 flex items-center justify-between text-[10px] text-zinc-400 font-mono">
                            <span>Qty: <span className="font-bold text-zinc-700">{pur.quantity} pcs</span> @ ₨{pur.purchasePrice}/pc (avg)</span>
                            <span>Date: {pur.purchaseDate}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* WAREHOUSE WORKFLOW TAB */}
              {activeTab === "warehouse-flow" && (
                <div className="animate-fade-in">
                  <WarehouseWorkflow
                    suppliers={suppliers}
                    inventory={inventory}
                    showToast={showToast}
                    isAuthenticated={isAuthenticated}
                  />
                </div>
              )}

              {/* 4. CONTACTS TAB */}

              {activeTab === "contacts" && (
                <div className="space-y-6 animate-fade-in">
                  
                  {/* Suppliers List */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="bg-white p-6 rounded-lg border border-zinc-200 space-y-4">
                      <div className="flex justify-between items-center pb-3 border-b border-zinc-200">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-950 font-sans">Stitching &amp; Mill Suppliers</h3>
                        <span className="text-[9px] font-bold uppercase tracking-wider font-mono text-zinc-400 bg-zinc-50 border border-zinc-200 px-2.5 py-1 rounded-md">Karachi / Faisalabad</span>
                      </div>

                      <form onSubmit={handleAddSupplier} className="grid grid-cols-2 gap-2 bg-zinc-50 p-4 rounded-lg border border-zinc-200 mb-4">
                        <input
                          type="text"
                          required
                          placeholder="Supplier Name"
                          value={newSupplier.name}
                          onChange={(e) => setNewSupplier({ ...newSupplier, name: e.target.value })}
                          className="col-span-2 px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg focus:outline-hidden focus:border-zinc-950"
                        />
                        <input
                          type="text"
                          placeholder="Contact Person"
                          value={newSupplier.contactPerson}
                          onChange={(e) => setNewSupplier({ ...newSupplier, contactPerson: e.target.value })}
                          className="px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg focus:outline-hidden focus:border-zinc-950"
                        />
                        <input
                          type="text"
                          placeholder="Phone"
                          value={newSupplier.phone}
                          onChange={(e) => setNewSupplier({ ...newSupplier, phone: e.target.value })}
                          className="px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg focus:outline-hidden focus:border-zinc-950"
                        />
                        <input
                          type="text"
                          placeholder="City"
                          value={newSupplier.city}
                          onChange={(e) => setNewSupplier({ ...newSupplier, city: e.target.value })}
                          className="px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg focus:outline-hidden focus:border-zinc-950"
                        />
                        <button
                          type="submit"
                          className="px-3 py-1.5 text-[9px] font-bold tracking-wider uppercase bg-zinc-950 text-white hover:bg-zinc-900 rounded-lg cursor-pointer"
                        >
                          Add Supplier
                        </button>
                      </form>

                      <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                        {suppliers.map((sup) => (
                          <div key={sup.supplierId} className="p-3.5 rounded-lg border border-zinc-200 bg-zinc-50/50 text-xs">
                            <div className="flex justify-between items-start">
                              <div>
                                <h4 className="font-bold text-zinc-950">{sup.name}</h4>
                                <p className="text-[10px] text-zinc-500 mt-1 flex items-center gap-1">
                                  <Building className="h-3 w-3" /> Representative: {sup.contactPerson} | Phone: {sup.phone}
                                </p>
                              </div>
                              <span className="text-[9px] font-mono font-bold bg-white border border-zinc-200 text-zinc-700 px-2 py-0.5 rounded-md">{sup.city}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Customers List */}
                    <div className="bg-white p-6 rounded-lg border border-zinc-200 space-y-4">
                      <div className="flex justify-between items-center pb-3 border-b border-zinc-200">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-950 font-sans">Secondary Export Clients</h3>
                        <span className="text-[9px] font-bold uppercase tracking-wider font-mono text-zinc-400 bg-zinc-50 border border-zinc-200 px-2.5 py-1 rounded-md">Middle East Export</span>
                      </div>

                      <form onSubmit={handleAddCustomer} className="grid grid-cols-2 gap-2 bg-zinc-50 p-4 rounded-lg border border-zinc-200 mb-4">
                        <input
                          type="text"
                          required
                          placeholder="Client / Distributor"
                          value={newCustomer.name}
                          onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })}
                          className="col-span-2 px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg focus:outline-hidden focus:border-zinc-950"
                        />
                        <input
                          type="text"
                          placeholder="Contact"
                          value={newCustomer.contactPerson}
                          onChange={(e) => setNewCustomer({ ...newCustomer, contactPerson: e.target.value })}
                          className="px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg focus:outline-hidden focus:border-zinc-950"
                        />
                        <input
                          type="text"
                          placeholder="Country"
                          value={newCustomer.country}
                          onChange={(e) => setNewCustomer({ ...newCustomer, country: e.target.value })}
                          className="px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg focus:outline-hidden focus:border-zinc-950"
                        />
                        <button
                          type="submit"
                          className="col-span-2 py-2 text-[9px] font-bold tracking-wider uppercase bg-zinc-950 text-white hover:bg-zinc-900 rounded-lg cursor-pointer"
                        >
                          Add Customer to directory
                        </button>
                      </form>

                      <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                        {customers.map((cust) => (
                          <div key={cust.customerId} className="p-3.5 rounded-lg border border-zinc-200 bg-zinc-50/50 text-xs">
                            <div className="flex justify-between items-center">
                              <div>
                                <h4 className="font-bold text-zinc-950">{cust.name}</h4>
                                <p className="text-[10px] text-zinc-500 mt-1">Orders: {cust.totalOrders} transactions | Country: {cust.country}</p>
                              </div>
                              <span className="text-[10px] font-mono font-bold text-emerald-800 bg-white border border-zinc-200 px-2 py-0.5 rounded-md">
                                ₨{cust.totalRevenue.toLocaleString()}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 5. GOOGLE SHEETS SYNC TAB */}
              {activeTab === "sheets" && (
                <div className="animate-fade-in">
                  <SheetsSyncPanel
                    config={sheetConfig}
                    onConfigSaved={(newConfig) => {
                      if (!ensureAuthorized()) return;
                      setSheetConfig(newConfig);
                    }}
                    onSyncTriggered={handleSheetsSync}
                    inventoryCount={processedInventory.length}
                    disposals={disposals}
                    onLocalDataImport={(newDb) => {
                      if (!ensureAuthorized()) return;
                      setInventory(newDb.inventory || []);
                      setPurchases(newDb.purchases || []);
                      setSales(newDb.sales || []);
                      setSuppliers(newDb.suppliers || []);
                      setCustomers(newDb.customers || []);
                      setDisposals(newDb.disposals || []);
                      if (newDb.sheetConfig) {
                        setSheetConfig(newDb.sheetConfig);
                      }
                      showToast("success", "Ledger updated from imported CSV! Ratios updated.");
                    }}
                    isAuthenticated={isAuthenticated}
                  />
                </div>
              )}

              {activeTab === "ai-forecasting" && (
                <div className="animate-fade-in">
                  <AIPredictiveAlerts
                    inventoryCount={processedInventory.length}
                    inventory={processedInventory}
                    sales={sales}
                    showToast={showToast}
                  />
                </div>
              )}

              {/* 6. REPORTS & OPERATING FIXED COSTS */}
              {activeTab === "reports" && (
                <div className="bg-white p-6 rounded-lg border border-zinc-200 space-y-6 animate-fade-in">
                  
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-200">
                    <div>
                      <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-950 font-sans">Raza &amp; Co. Financial Ledger Report</h2>
                      <p className="text-xs text-zinc-500">Overview of inventory investments, dynamic margins, and fixed overheads</p>
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={() => window.print()}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-bold text-zinc-700 hover:bg-zinc-50 border border-zinc-200 rounded-lg cursor-pointer uppercase tracking-wider"
                      >
                        <Printer className="h-4 w-4" /> Print Statement
                      </button>
                      <button
                        onClick={() => exportTableToCSV("Raza_Financial_Summary", [{
                          "Total Sales Revenue (PKR)": totalSalesRevenue,
                          "Cost of Goods Sold (PKR)": cogs,
                          "Gross Profit (PKR)": grossProfit,
                          "Operating Fixed Costs (PKR)": monthlyFixedCosts,
                          "Valuation on Warehouse (PKR)": totalInventoryValue,
                          "ITR Index": itr,
                          "DSI Days": dsi,
                          "Dead Stock Percentage": deadStockPct
                        }])}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-bold text-white bg-zinc-950 hover:bg-zinc-900 rounded-lg cursor-pointer uppercase tracking-wider"
                      >
                        <Download className="h-4 w-4" /> Export Report CSV
                      </button>
                    </div>
                  </div>

                  {/* Overhead costs statement */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-zinc-50 p-6 rounded-lg border border-zinc-200">
                    <div>
                      <h3 className="text-xs font-bold text-zinc-400 tracking-wider uppercase font-mono mb-4 flex items-center gap-1.5">
                        <Building className="h-4 w-4 text-zinc-700" /> Monthly Warehouse Operating Overhead
                      </h3>
                      
                      <div className="space-y-2 text-xs text-zinc-600">
                        <div className="flex justify-between py-1 border-b border-zinc-200/60">
                          <span>Warehouse Rent</span>
                          <span className="font-mono font-bold text-zinc-800">₨120,000</span>
                        </div>
                        <div className="flex justify-between py-1 border-b border-zinc-200/60">
                          <span>Electricity Bill</span>
                          <span className="font-mono font-bold text-zinc-800">₨38,000</span>
                        </div>
                        <div className="flex justify-between py-1 border-b border-zinc-200/60">
                          <span>Labour (Off-Season)</span>
                          <span className="font-mono text-zinc-400">₨390,000</span>
                        </div>
                        <div className="flex justify-between py-1 border-b border-zinc-200/60">
                          <span>Labour (Peak Season)</span>
                          <span className="font-mono text-zinc-400">₨690,000</span>
                        </div>
                        <div className="flex justify-between pt-2 text-sm font-bold text-zinc-950">
                          <span>Active Operating Cost</span>
                          <span className="font-mono text-zinc-950">₨{monthlyFixedCosts.toLocaleString()}</span>
                        </div>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-xs font-bold text-zinc-400 tracking-wider uppercase font-mono mb-4 flex items-center gap-1.5">
                        <Plus className="h-4 w-4 text-zinc-700" /> Operating Margins &amp; COGS (Dynamic)
                      </h3>

                      <div className="space-y-2 text-xs text-zinc-600">
                        <div className="flex justify-between py-1 border-b border-zinc-200/60">
                          <span>Total Export Sales</span>
                          <span className="font-mono font-bold text-emerald-800">₨{totalSalesRevenue.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between py-1 border-b border-zinc-200/60">
                          <span>Cost of Goods Sold (COGS)</span>
                          <span className="font-mono font-bold text-rose-800">- ₨{cogs.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between py-1 border-b border-zinc-200/60">
                          <span>Gross Operating Profit</span>
                          <span className="font-mono font-bold text-zinc-800">₨{grossProfit.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between py-1 border-b border-zinc-200/60">
                          <span>Gross Margin Pct</span>
                          <span className="font-mono font-bold text-zinc-800">
                            {totalSalesRevenue > 0 ? ((grossProfit / totalSalesRevenue) * 100).toFixed(1) : "0"}%
                          </span>
                        </div>
                        <div className="flex justify-between pt-2 text-sm font-bold text-zinc-950">
                          <span>Warehouse Capital Valuation</span>
                          <span className="font-mono text-zinc-900">₨{totalInventoryValue.toLocaleString()}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Operational Benchmarks evaluation table */}
                  <div>
                    <h3 className="text-xs font-bold text-zinc-400 tracking-wider uppercase font-mono mb-4">Raza &amp; Co. KPI Benchmark Scorecard</h3>
                    
                    <div className="overflow-x-auto border border-zinc-200 rounded-lg">
                      <table className="w-full text-xs text-zinc-600 font-sans">
                        <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-400 font-mono uppercase tracking-wider text-left">
                          <tr>
                            <th className="py-2.5 px-4 font-semibold">Key Performance Indicator</th>
                            <th className="py-2.5 px-4 font-semibold text-center">Raza Current</th>
                            <th className="py-2.5 px-4 font-semibold text-center">Industry Target</th>
                            <th className="py-2.5 px-4 font-semibold text-center">Deviation Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100 font-sans">
                          <tr>
                            <td className="py-3 px-4 font-bold text-zinc-950">Days Sales in Inventory (DSI)</td>
                            <td className="py-3 px-4 text-center font-mono font-semibold text-rose-800">{dsi} Days</td>
                            <td className="py-3 px-4 text-center font-mono text-zinc-600">83 Days</td>
                            <td className="py-3 px-4 text-center">
                              <span className="px-2.5 py-0.5 bg-rose-50/50 text-rose-800 text-[9px] font-bold uppercase rounded-full border border-rose-100 animate-pulse">Requires reduction</span>
                            </td>
                          </tr>
                          <tr>
                            <td className="py-3 px-4 font-bold text-zinc-950">Dead Stock Percentage</td>
                            <td className="py-3 px-4 text-center font-mono font-semibold text-rose-800">{deadStockPct}%</td>
                            <td className="py-3 px-4 text-center font-mono text-zinc-600">8%</td>
                            <td className="py-3 px-4 text-center">
                              <span className="px-2.5 py-0.5 bg-rose-50/50 text-rose-800 text-[9px] font-bold uppercase rounded-full border border-rose-100 animate-pulse">Above cap limit</span>
                            </td>
                          </tr>
                          <tr>
                            <td className="py-3 px-4 font-bold text-zinc-950">Inventory Turnover Ratio (ITR)</td>
                            <td className="py-3 px-4 text-center font-mono font-semibold text-zinc-800">{itr}</td>
                            <td className="py-3 px-4 text-center font-mono text-zinc-650">4.4</td>
                            <td className="py-3 px-4 text-center">
                              <span className="px-2.5 py-0.5 bg-amber-50/50 text-amber-800 text-[9px] font-bold uppercase rounded-full border border-amber-100">Sub-optimal index</span>
                            </td>
                          </tr>
                          <tr>
                            <td className="py-3 px-4 font-bold text-zinc-950">Overall Inventory Health Score</td>
                            <td className="py-3 px-4 text-center font-mono font-semibold text-emerald-850">{Math.round(healthScore)} / 100</td>
                            <td className="py-3 px-4 text-center font-mono text-zinc-600">&gt; 90 / 100</td>
                            <td className="py-3 px-4 text-center">
                              <span className="px-2.5 py-0.5 bg-amber-50/50 text-amber-800 text-[9px] font-bold uppercase rounded-full border border-amber-100">Heuristic Alert</span>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Corporate billing invoice popup */}
      <InvoiceModal
        isOpen={isInvoiceOpen}
        onClose={() => setIsInvoiceOpen(false)}
        inventory={processedInventory}
        customers={customers}
        onSaleSuccess={() => {
          setIsInvoiceOpen(false);
          showToast("success", "Sales recorded. Available stock quantities adjusted.");
          fetchAllData();
        }}
        isAuthenticated={isAuthenticated}
      />

      {/* Garment Disposal confirmation popup */}
      <DisposalModal
        isOpen={isDisposalOpen}
        onClose={() => {
          setIsDisposalOpen(false);
          setItemToDispose(null);
        }}
        item={itemToDispose}
        onConfirm={handleConfirmDisposal}
      />

      {/* Footer */}
      <footer className="bg-slate-900 border-t border-slate-800 text-slate-500 py-6 px-6 text-center text-3xs font-mono uppercase tracking-widest mt-auto">
        Raza &amp; Co. ERP v1.4.0 • Emulated Google Sheets Synchronization Engine • Running securely on Cloud Run
      </footer>
    </div>
  );
}
