export interface InventoryItem {
  productId: string;
  productName: string;
  category: string;
  brand: string;
  size: string;
  color: string;
  purchaseDate: string;
  purchasePrice: number;
  sellingPrice: number;
  quantityPurchased: number;
  quantityAvailable: number;
  quantitySold: number;
  supplier: string;
  warehouseLocation: string;
  stockValue: number;
  inventoryAge: number;
  status: string;
  remarks: string;
  grade?: string;
}

export interface PurchaseEntry {
  purchaseId: string;
  invoiceNumber: string;
  purchaseDate: string;
  supplier: string;
  productName: string;
  quantity: number;
  purchasePrice: number;
  totalCost: number;
  expectedSellingPrice: number;
  grade?: string;
}

export interface SaleEntry {
  invoiceNumber: string;
  customerName: string;
  country: string;
  productName: string;
  productId: string;
  quantity: number;
  sellingPrice: number;
  discount: number;
  shippingCharges: number;
  grandTotal: number;
  saleDate: string;
  grade?: string;
}

export interface DisposalEntry {
  disposalId: string;
  productId: string;
  productName: string;
  category: string;
  brand: string;
  size: string;
  color: string;
  quantityDisposed: number;
  originalValue: number;
  purchasePrice: number;
  sellingPrice: number;
  supplier: string;
  purchaseDate: string;
  disposalDate: string;
  disposalReason: string;
}

export interface Supplier {
  supplierId: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  city: string;
  category: string;
}

export interface Customer {
  customerId: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  country: string;
  totalOrders: number;
  totalRevenue: number;
}

export interface SheetConfig {
  spreadsheetId: string;
  apiKey: string;
  autoSync: boolean;
  lastSynced: string | null;
}

export interface Recommendation {
  id: string;
  type: "danger" | "warning" | "info" | "alert" | "discount";
  title: string;
  description: string;
  action: string;
  impact: string;
}

export enum UserRole {
  ADMIN = "Admin",
  EMPLOYEE = "Employee",
}

export interface WarehouseProcessingEntry {
  id: string;
  entryDate: string;
  lotNumber: string;
  supplier: string;
  garmentCategory: string;
  unpackedBags: number;
  totalPcs: number; // unpackedBags * 400 pcs
  
  // Checking Distribution Channels
  checkingOkA: number;
  rafooPcs: number;
  washPcs: number;
  washType: "BW" | "InHouse" | "Both";
  altrPcs: number;
  clrPcs: number;
  rejPcs: number;
  
  // Post-Process Yield (Secondary Checking after Mending/Washing/Alteration)
  yieldedGradeA: number;
  yieldedGradeB: number; // Local term B (Export quality)
  yieldedReject: number;
  
  status: "In-Checking" | "In-Processing" | "Completed";
  remarks?: string;
}
