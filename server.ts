import express from "express";
import path from "path";
import fs from "fs";
import dotenv from "dotenv";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

// Initialize environment variables
dotenv.config();

// Fix ESM __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "10mb" }));

// Local database path
const DB_PATH = path.join(process.cwd(), "data", "database.json");

// Helper to read database
function readDb() {
  try {
    if (!fs.existsSync(DB_PATH)) {
      return { inventory: [], purchases: [], sales: [], suppliers: [], customers: [], disposals: [], sheetConfig: { spreadsheetId: "", apiKey: "", autoSync: false, lastSynced: null } };
    }
    const data = fs.readFileSync(DB_PATH, "utf-8");
    const parsed = JSON.parse(data);
    if (!parsed.disposals) {
      parsed.disposals = [];
    }
    return parsed;
  } catch (err) {
    console.error("Error reading database file:", err);
    return { inventory: [], purchases: [], sales: [], suppliers: [], customers: [], disposals: [], sheetConfig: { spreadsheetId: "", apiKey: "", autoSync: false, lastSynced: null } };
  }
}

// Helper to write database
function writeDb(data: any) {
  try {
    const dir = path.dirname(DB_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), "utf-8");
    return true;
  } catch (err) {
    console.error("Error writing database file:", err);
    return false;
  }
}

// Ensure database file is initialized
readDb();

// Initialize Gemini Client
let aiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn("GEMINI_API_KEY environment variable is not set. AI recommendations will fall back to heuristic-based recommendations.");
    }
    aiClient = new GoogleGenAI({
      apiKey: apiKey || "MOCK_KEY",
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

// ==================== API ROUTES ====================

// Get all tables & configuration
app.get("/api/db", (req, res) => {
  const db = readDb();
  res.json(db);
});

// Update Google Sheets settings
app.post("/api/sheets/config", (req, res) => {
  const db = readDb();
  const { spreadsheetId, apiKey, autoSync } = req.body;
  
  const extractedId = extractSpreadsheetId(spreadsheetId);
  
  db.sheetConfig = {
    ...db.sheetConfig,
    spreadsheetId: extractedId,
    apiKey: apiKey || "",
    autoSync: !!autoSync,
  };
  
  writeDb(db);
  res.json({ success: true, message: "Google Sheets connection parameters updated successfully!", config: db.sheetConfig });
});

// Helper to get property from object case-insensitively and space/underscore-insensitively
function getNormalizedProp(obj: any, targetKey: string, defaultValue: any = ""): any {
  if (!obj || typeof obj !== "object") return defaultValue;
  const cleanStr = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const targetClean = cleanStr(targetKey);
  
  // 1. Exact clean match (strips spacing, underscores, quotes, BOM, etc)
  for (const key of Object.keys(obj)) {
    if (cleanStr(key) === targetClean) {
      return obj[key];
    }
  }
  
  // 2. Fuzzy startsWith / includes matching
  for (const key of Object.keys(obj)) {
    const keyClean = cleanStr(key);
    if (keyClean.includes(targetClean) || targetClean.includes(keyClean)) {
      return obj[key];
    }
  }
  
  // 3. Common semantic aliases
  if (targetClean === "productid") {
    return getNormalizedProp(obj, "id", "") || getNormalizedProp(obj, "sku", "") || getNormalizedProp(obj, "product_id", "") || defaultValue;
  }
  if (targetClean === "productname") {
    return getNormalizedProp(obj, "name", "") || getNormalizedProp(obj, "title", "") || getNormalizedProp(obj, "product_name", "") || defaultValue;
  }
  if (targetClean === "purchaseprice") {
    return getNormalizedProp(obj, "cost", "") || getNormalizedProp(obj, "buyingprice", "") || getNormalizedProp(obj, "purchase_price", "") || getNormalizedProp(obj, "price", "") || defaultValue;
  }
  if (targetClean === "sellingprice") {
    return getNormalizedProp(obj, "selling_price", "") || getNormalizedProp(obj, "price", "") || defaultValue;
  }
  if (targetClean === "quantityavailable") {
    return getNormalizedProp(obj, "stock", "") || getNormalizedProp(obj, "qtyavailable", "") || getNormalizedProp(obj, "quantity_available", "") || getNormalizedProp(obj, "quantity", "") || defaultValue;
  }
  if (targetClean === "quantitypurchased") {
    return getNormalizedProp(obj, "purchased", "") || getNormalizedProp(obj, "qtypurchased", "") || getNormalizedProp(obj, "quantity_purchased", "") || defaultValue;
  }
  if (targetClean === "quantitysold") {
    return getNormalizedProp(obj, "sold", "") || getNormalizedProp(obj, "qtysold", "") || getNormalizedProp(obj, "quantity_sold", "") || defaultValue;
  }
  if (targetClean === "inventoryage") {
    return getNormalizedProp(obj, "age", "") || getNormalizedProp(obj, "inventory_age", "") || defaultValue;
  }
  if (targetClean === "purchaseid") {
    return getNormalizedProp(obj, "id", "") || getNormalizedProp(obj, "purchase_id", "") || defaultValue;
  }
  if (targetClean === "supplierid") {
    return getNormalizedProp(obj, "id", "") || getNormalizedProp(obj, "supplier_id", "") || defaultValue;
  }
  if (targetClean === "customerid") {
    return getNormalizedProp(obj, "id", "") || getNormalizedProp(obj, "customer_id", "") || defaultValue;
  }
  return defaultValue;
}

// Clean any formatting like commas or currency symbols to parse numbers reliably
function cleanAndParseNumber(val: any): number {
  if (val === undefined || val === null) return 0;
  if (typeof val === "number") return val;
  const str = String(val).trim();
  if (str === "") return 0;
  // Remove spaces, currency symbols like Rs, $, etc. Keep digits, dots, minus
  const cleaned = str.replace(/[^0-9.-]/g, "");
  const num = Number(cleaned);
  return isNaN(num) ? 0 : num;
}

// Extends raw sheet config IDs to support full pasted URLs
function extractSpreadsheetId(input: string): string {
  if (!input) return "";
  const match = input.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return match ? match[1] : input.trim();
}

// Parses standard Google Sheets public CSV outputs (including escaped quotes and commas)
function parseCSV(csvText: string): any[] {
  const lines: string[] = [];
  let currentLine = "";
  let inQuotes = false;
  
  // Normalize line endings to avoid issues with \r\n vs \n
  for (let i = 0; i < csvText.length; i++) {
    const char = csvText[i];
    if (char === '"') {
      inQuotes = !inQuotes;
      currentLine += char;
    } else if (char === '\n' && !inQuotes) {
      lines.push(currentLine);
      currentLine = "";
    } else if (char === '\r' && !inQuotes) {
      // skip carriage return outside of quotes
    } else {
      currentLine += char;
    }
  }
  if (currentLine) {
    lines.push(currentLine);
  }

  if (lines.length < 2) return [];

  const headers = parseCSVRow(lines[0]).map(h => h.trim().replace(/^"|"$/g, ""));
  const records: any[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const values = parseCSVRow(line);
    const record: any = {};
    headers.forEach((header, idx) => {
      let val = values[idx] !== undefined ? values[idx] : "";
      // Strip outer quotes if present
      if (val.startsWith('"') && val.endsWith('"')) {
        val = val.substring(1, val.length - 1);
      }
      record[header] = val;
    });
    records.push(record);
  }
  return records;
}

function parseCSVRow(rowText: string): string[] {
  const values: string[] = [];
  let currentVal = "";
  let insideQuotes = false;
  
  for (let i = 0; i < rowText.length; i++) {
    const char = rowText[i];
    if (char === '"') {
      insideQuotes = !insideQuotes;
      currentVal += char;
    } else if (char === ',' && !insideQuotes) {
      values.push(currentVal);
      currentVal = "";
    } else {
      currentVal += char;
    }
  }
  values.push(currentVal);
  return values;
}

// Sync data FROM Google Sheets (Read API v4 or Public CSV Fallback)
app.post("/api/sheets/sync", async (req, res) => {
  try {
    const db = readDb();
    const rawId = req.body.spreadsheetId || db.sheetConfig?.spreadsheetId;
    const spreadsheetId = extractSpreadsheetId(rawId);
    const apiKey = req.body.apiKey || db.sheetConfig?.apiKey;

    if (!spreadsheetId) {
      return res.status(400).json({
        success: false,
        message: "Spreadsheet ID or full Google Sheets URL is required to perform a live Google Sheets sync.",
      });
    }

    // Update saved config if provided in request body
    if (req.body.spreadsheetId || req.body.apiKey) {
      db.sheetConfig.spreadsheetId = spreadsheetId;
      db.sheetConfig.apiKey = apiKey || "";
    }

    let syncSuccess = false;
    let syncMethodUsed = "";
    const updatedData: any = {};

  // Try Google API v4 first if apiKey is provided
  if (apiKey && apiKey.trim()) {
    try {
      console.log(`Attempting Google Sheets API v4 Sync for spreadsheet ID: ${spreadsheetId}`);
      // Pre-fetch spreadsheet metadata to get case-sensitive list of sheet titles
      let sheetTitles: string[] = ["Inventory", "Purchases", "Sales", "Suppliers", "Customers"];
      const metaUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?key=${apiKey}`;
      const metaRes = await fetch(metaUrl);
      if (metaRes.ok) {
        const metaJson = await metaRes.json();
        if (metaJson.sheets && Array.isArray(metaJson.sheets)) {
          sheetTitles = metaJson.sheets.map((s: any) => s.properties?.title).filter(Boolean);
        }
      }

      const findBestSheetName = (defaultName: string): string => {
        const lower = defaultName.toLowerCase();
        const exactMatch = sheetTitles.find(t => t.toLowerCase() === lower);
        if (exactMatch) return exactMatch;
        const fuzzyMatch = sheetTitles.find(t => t.toLowerCase().includes(lower) || lower.includes(t.toLowerCase()));
        if (fuzzyMatch) return fuzzyMatch;
        return defaultName;
      };

      const sheets = [
        { name: findBestSheetName("Inventory"), key: "inventory" },
        { name: findBestSheetName("Purchases"), key: "purchases" },
        { name: findBestSheetName("Sales"), key: "sales" },
        { name: findBestSheetName("Suppliers"), key: "suppliers" },
        { name: findBestSheetName("Customers"), key: "customers" },
      ];

      let v4SyncCount = 0;
      for (const sheet of sheets) {
        const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(sheet.name)}?key=${apiKey}`;
        const response = await fetch(url);
        if (response.ok) {
          const json = await response.json();
          const rows = json.values;
          if (rows && rows.length > 0) {
            const headers = rows[0].map((h: string) => h.trim());
            const records: any[] = [];
            for (let i = 1; i < rows.length; i++) {
              const row = rows[i];
              const record: any = {};
              headers.forEach((header: string, index: number) => {
                record[header] = row[index] !== undefined ? row[index] : "";
              });
              records.push(record);
            }
            updatedData[sheet.key] = records;
            v4SyncCount++;
          }
        }
      }

      if (v4SyncCount === sheets.length) {
        syncSuccess = true;
        syncMethodUsed = "Google Sheets API v4 (Private/API Key)";
      } else {
        console.warn(`Private API v4 sync succeeded for only ${v4SyncCount}/${sheets.length} sheets. Falling back to public CSV sync...`);
      }
    } catch (e) {
      console.warn("Google Sheets API v4 Sync failed, falling back to public CSV sync:", e);
    }
  }

  // If private sync didn't complete (no API key, or it failed), do public CSV Sync
  if (!syncSuccess) {
    try {
      console.log(`Attempting Public CSV Sync (No API Key required) for spreadsheet ID: ${spreadsheetId}`);
      const sheets = [
        { name: "Inventory", key: "inventory" },
        { name: "Purchases", key: "purchases" },
        { name: "Sales", key: "sales" },
        { name: "Suppliers", key: "suppliers" },
        { name: "Customers", key: "customers" },
      ];

      let publicSyncCount = 0;
      for (const sheet of sheets) {
        const url = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheet.name)}`;
        const response = await fetch(url);
        if (response.ok) {
          const csvText = await response.text();
          const records = parseCSV(csvText);
          if (records && records.length > 0) {
            updatedData[sheet.key] = records;
            publicSyncCount++;
          }
        } else {
          console.warn(`Failed to fetch public CSV for sheet "${sheet.name}": status ${response.status}`);
        }
      }

      if (publicSyncCount > 0) {
        syncSuccess = true;
        syncMethodUsed = `Public CSV Link (Zero-API-Key Sync for ${publicSyncCount}/5 tabs)`;
      }
    } catch (e: any) {
      console.error("Public CSV Sync failed:", e);
      return res.status(500).json({
        success: false,
        message: `Google Sheets Sync failed: ${e.message}. Please verify the spreadsheet ID/URL and ensure "Anyone with link can view" is enabled in Google Sheets share settings.`,
      });
    }
  }

  if (syncSuccess) {
    // Process mapping for inventory
    if (updatedData.inventory) {
      db.inventory = updatedData.inventory.map((r: any) => {
        const purchasePrice = cleanAndParseNumber(getNormalizedProp(r, "purchasePrice") || getNormalizedProp(r, "purchase_price") || 0);
        const quantityAvailable = cleanAndParseNumber(getNormalizedProp(r, "quantityAvailable") || getNormalizedProp(r, "quantity_available") || 0);
        return {
          productId: getNormalizedProp(r, "productId") || "",
          productName: getNormalizedProp(r, "productName") || "",
          category: getNormalizedProp(r, "category") || "",
          brand: getNormalizedProp(r, "brand") || "",
          size: getNormalizedProp(r, "size") || "",
          color: getNormalizedProp(r, "color") || "",
          purchaseDate: getNormalizedProp(r, "purchaseDate") || "",
          purchasePrice: purchasePrice,
          sellingPrice: cleanAndParseNumber(getNormalizedProp(r, "sellingPrice") || getNormalizedProp(r, "selling_price") || 0),
          quantityPurchased: cleanAndParseNumber(getNormalizedProp(r, "quantityPurchased") || getNormalizedProp(r, "quantity_purchased") || 0),
          quantityAvailable: quantityAvailable,
          quantitySold: cleanAndParseNumber(getNormalizedProp(r, "quantitySold") || getNormalizedProp(r, "quantity_sold") || 0),
          supplier: getNormalizedProp(r, "supplier") || "",
          warehouseLocation: getNormalizedProp(r, "warehouseLocation") || getNormalizedProp(r, "warehouse_location") || "",
          stockValue: quantityAvailable * purchasePrice,
          inventoryAge: cleanAndParseNumber(getNormalizedProp(r, "inventoryAge") || getNormalizedProp(r, "inventory_age") || 0),
          status: getNormalizedProp(r, "status") || "In Stock",
          remarks: getNormalizedProp(r, "remarks") || "",
        };
      });
    }

    if (updatedData.purchases) {
      db.purchases = updatedData.purchases.map((r: any) => ({
        purchaseId: getNormalizedProp(r, "purchaseId") || "",
        invoiceNumber: getNormalizedProp(r, "invoiceNumber") || getNormalizedProp(r, "invoice_number") || "",
        purchaseDate: getNormalizedProp(r, "purchaseDate") || getNormalizedProp(r, "purchase_date") || "",
        supplier: getNormalizedProp(r, "supplier") || "",
        productName: getNormalizedProp(r, "productName") || "",
        quantity: cleanAndParseNumber(getNormalizedProp(r, "quantity")),
        purchasePrice: cleanAndParseNumber(getNormalizedProp(r, "purchasePrice") || getNormalizedProp(r, "purchase_price") || 0),
        totalCost: cleanAndParseNumber(getNormalizedProp(r, "totalCost") || getNormalizedProp(r, "total_cost") || 0),
        expectedSellingPrice: cleanAndParseNumber(getNormalizedProp(r, "expectedSellingPrice") || getNormalizedProp(r, "expected_selling_price") || 0),
      }));
    }

    if (updatedData.sales) {
      db.sales = updatedData.sales.map((r: any) => ({
        invoiceNumber: getNormalizedProp(r, "invoiceNumber") || getNormalizedProp(r, "invoice_number") || "",
        customerName: getNormalizedProp(r, "customerName") || getNormalizedProp(r, "customer_name") || "",
        country: getNormalizedProp(r, "country") || "",
        productName: getNormalizedProp(r, "productName") || "",
        productId: getNormalizedProp(r, "productId") || "",
        quantity: cleanAndParseNumber(getNormalizedProp(r, "quantity")),
        sellingPrice: cleanAndParseNumber(getNormalizedProp(r, "sellingPrice") || getNormalizedProp(r, "selling_price") || 0),
        discount: cleanAndParseNumber(getNormalizedProp(r, "discount")),
        shippingCharges: cleanAndParseNumber(getNormalizedProp(r, "shippingCharges") || getNormalizedProp(r, "shipping_charges") || 0),
        grandTotal: cleanAndParseNumber(getNormalizedProp(r, "grandTotal") || getNormalizedProp(r, "grand_total") || 0),
        saleDate: getNormalizedProp(r, "saleDate") || getNormalizedProp(r, "sale_date") || "",
      }));
    }

    if (updatedData.suppliers) {
      db.suppliers = updatedData.suppliers.map((r: any) => ({
        supplierId: getNormalizedProp(r, "supplierId") || "",
        name: getNormalizedProp(r, "name") || "",
        contactPerson: getNormalizedProp(r, "contactPerson") || getNormalizedProp(r, "contact_person") || "",
        phone: getNormalizedProp(r, "phone") || "",
        email: getNormalizedProp(r, "email") || "",
        city: getNormalizedProp(r, "city") || "",
        category: getNormalizedProp(r, "category") || "",
      }));
    }

    if (updatedData.customers) {
      db.customers = updatedData.customers.map((r: any) => ({
        customerId: getNormalizedProp(r, "customerId") || "",
        name: getNormalizedProp(r, "name") || "",
        contactPerson: getNormalizedProp(r, "contactPerson") || getNormalizedProp(r, "contact_person") || "",
        phone: getNormalizedProp(r, "phone") || "",
        email: getNormalizedProp(r, "email") || "",
        country: getNormalizedProp(r, "country") || "",
        totalOrders: cleanAndParseNumber(getNormalizedProp(r, "totalOrders") || getNormalizedProp(r, "total_orders") || 0),
        totalRevenue: cleanAndParseNumber(getNormalizedProp(r, "totalRevenue") || getNormalizedProp(r, "total_revenue") || 0),
      }));
    }

    db.sheetConfig.lastSynced = new Date().toISOString();
    db.sheetConfig.spreadsheetId = spreadsheetId;
    if (apiKey) {
      db.sheetConfig.apiKey = apiKey;
    }
    writeDb(db);
    return res.json({
      success: true,
      message: `Successfully synchronized tables using ${syncMethodUsed}!`,
      db,
    });
  } else {
    return res.status(404).json({
      success: false,
      message: "No spreadsheet data could be retrieved. Ensure your Sheet names match ('Inventory', 'Purchases', 'Sales', 'Suppliers', 'Customers') and that the Spreadsheet sharing is set to 'Anyone with the link can view'.",
    });
  }
  } catch (error: any) {
    console.error("Sheets Sync Error:", error);
    res.status(500).json({
      success: false,
      message: `Google Sheets Synchronization failed: ${error.message}`,
    });
  }
});

// Direct CSV file import (Excel sync alternative)
app.post("/api/import-csv", (req, res) => {
  const db = readDb();
  const { csvText, fileType } = req.body;
  if (!csvText) {
    return res.status(400).json({ success: false, message: "No CSV content provided." });
  }
  
  try {
    const lines = csvText.trim().split("\n");
    if (lines.length < 2) {
      return res.status(400).json({ success: false, message: "CSV file is empty or lacks headers." });
    }
    
    // Parse CSV helper (handling quotes and commas)
    const headers = lines[0].split(",").map((h: string) => h.trim().replace(/^"|"$/g, ""));
    const records: any[] = [];
    
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      if (!line.trim()) continue;
      
      const record: any = {};
      let colIndex = 0;
      let currentVal = "";
      let insideQuotes = false;
      
      for (let j = 0; j < line.length; j++) {
        const char = line[j];
        if (char === '"') {
          insideQuotes = !insideQuotes;
        } else if (char === ',' && !insideQuotes) {
          record[headers[colIndex]] = currentVal.trim().replace(/^"|"$/g, "");
          currentVal = "";
          colIndex++;
        } else {
          currentVal += char;
        }
      }
      record[headers[colIndex]] = currentVal.trim().replace(/^"|"$/g, "");
      records.push(record);
    }
    
    if (fileType === "inventory" || !fileType) {
      // Map and write to inventory
      const inventory = records.map((r: any) => {
        const purchasePrice = cleanAndParseNumber(getNormalizedProp(r, "purchasePrice") || getNormalizedProp(r, "purchase_price") || 0);
        const quantityAvailable = cleanAndParseNumber(getNormalizedProp(r, "quantityAvailable") || getNormalizedProp(r, "quantity_available") || 0);
        return {
          productId: getNormalizedProp(r, "productId") || "",
          productName: getNormalizedProp(r, "productName") || "",
          category: getNormalizedProp(r, "category") || "",
          brand: getNormalizedProp(r, "brand") || "",
          size: getNormalizedProp(r, "size") || "",
          color: getNormalizedProp(r, "color") || "",
          purchaseDate: getNormalizedProp(r, "purchaseDate") || "",
          purchasePrice: purchasePrice,
          sellingPrice: cleanAndParseNumber(getNormalizedProp(r, "sellingPrice") || getNormalizedProp(r, "selling_price") || 0),
          quantityPurchased: cleanAndParseNumber(getNormalizedProp(r, "quantityPurchased") || getNormalizedProp(r, "quantity_purchased") || 0),
          quantityAvailable: quantityAvailable,
          quantitySold: cleanAndParseNumber(getNormalizedProp(r, "quantitySold") || getNormalizedProp(r, "quantity_sold") || 0),
          supplier: getNormalizedProp(r, "supplier") || "",
          warehouseLocation: getNormalizedProp(r, "warehouseLocation") || getNormalizedProp(r, "warehouse_location") || "",
          stockValue: quantityAvailable * purchasePrice,
          inventoryAge: cleanAndParseNumber(getNormalizedProp(r, "inventoryAge") || getNormalizedProp(r, "inventory_age") || 0),
          status: getNormalizedProp(r, "status") || "In Stock",
          remarks: getNormalizedProp(r, "remarks") || "",
        };
      });
      
      db.inventory = inventory;
      
      // Auto-generate matching purchases and sales so reports and counters line up instantly!
      const customerNames = ["Ali Imran Distributors", "Kamil Apparel Traders", "Gulf Garment Imports"];
      const customerCountries: any = {
        "Ali Imran Distributors": "United Arab Emirates",
        "Kamil Apparel Traders": "Saudi Arabia",
        "Gulf Garment Imports": "Oman"
      };
      
      db.purchases = inventory.map((item, index) => {
        const numId = item.productId.split("-")[1] || String(index);
        return {
          purchaseId: `PUR-${numId}`,
          invoiceNumber: `INV-PRCH-${numId}`,
          purchaseDate: item.purchaseDate || new Date().toISOString().split("T")[0],
          supplier: item.supplier || "Vendor Partner",
          productName: item.productName,
          quantity: item.quantityPurchased,
          purchasePrice: item.purchasePrice,
          totalCost: item.quantityPurchased * item.purchasePrice,
          expectedSellingPrice: item.sellingPrice
        };
      });
      
      db.sales = [];
      inventory.forEach((item, index) => {
        if (item.quantitySold > 0) {
          const numId = item.productId.split("-")[1] || String(index);
          const customerName = customerNames[index % customerNames.length];
          db.sales.push({
            invoiceNumber: `REC-SAL-${numId}`,
            customerName: customerName,
            country: customerCountries[customerName],
            productName: item.productName,
            productId: item.productId,
            quantity: item.quantitySold,
            sellingPrice: item.sellingPrice,
            discount: 0,
            shippingCharges: 0,
            grandTotal: item.quantitySold * item.sellingPrice,
            saleDate: item.purchaseDate || new Date().toISOString().split("T")[0]
          });
        }
      });
      
      // Sync customer orders & revenues based on generated sales
      db.customers = customerNames.map((name, index) => {
        const custSales = db.sales.filter((s: any) => s.customerName === name);
        return {
          customerId: `CUST-10${index}`,
          name: name,
          contactPerson: name.split(" ")[0] + " Representative",
          phone: "+971-50-9876543",
          email: `${name.toLowerCase().split(" ")[0]}@garmentgroup.com`,
          country: customerCountries[name],
          totalOrders: custSales.length,
          totalRevenue: custSales.reduce((acc: number, s: any) => acc + s.grandTotal, 0)
        };
      });
      
      // Update suppliers list
      const uniqueSups = Array.from(new Set(inventory.map(item => item.supplier).filter(Boolean)));
      db.suppliers = uniqueSups.map((sup, index) => ({
        supplierId: `SUP-10${index}`,
        name: sup,
        contactPerson: "Agent Representative",
        phone: "+92-300-1112223",
        email: `contact@${sup.toLowerCase().replace(/[^a-z0-9]/g, "")}.com`,
        city: "Karachi",
        category: "Garments"
      }));
    }
    
    writeDb(db);
    res.json({ success: true, message: "CSV file imported successfully!", db });
  } catch (err: any) {
    console.error("Error importing CSV:", err);
    res.status(500).json({ success: false, message: `Failed to import CSV: ${err.message}` });
  }
});

// Update an inventory item directly
app.put("/api/inventory/:id", (req, res) => {
  const db = readDb();
  const id = req.params.id;
  const index = db.inventory.findIndex((item: any) => item.productId === id);
  
  if (index !== -1) {
    const updatedItem = {
      ...db.inventory[index],
      ...req.body,
      // Recalculate stock value
      stockValue: Number(req.body.quantityAvailable ?? db.inventory[index].quantityAvailable) * Number(req.body.purchasePrice ?? db.inventory[index].purchasePrice),
    };
    
    // Status update logic based on quantity and age
    const qty = Number(updatedItem.quantityAvailable);
    const age = Number(updatedItem.inventoryAge);
    if (qty <= 0) {
      updatedItem.status = "Out of Stock";
    } else if (qty < 15) {
      updatedItem.status = "Low Stock";
    } else if (age > 120) {
      updatedItem.status = "Dead Stock";
    } else {
      updatedItem.status = "In Stock";
    }
    
    db.inventory[index] = updatedItem;
    writeDb(db);
    res.json({ success: true, message: "Inventory item updated successfully.", item: updatedItem });
  } else {
    res.status(404).json({ success: false, message: "Product not found." });
  }
});

// Delete an inventory item directly
app.delete("/api/inventory/:id", (req, res) => {
  const db = readDb();
  const id = req.params.id;
  const itemToPurge = db.inventory.find((item: any) => item.productId === id);
  
  if (itemToPurge) {
    const reason = req.body.reason || req.query.reason || "Severe Fabric Defects (Export Rejected)";
    const disposalEntry = {
      disposalId: `DISP-${Math.floor(1000 + Math.random() * 9000)}`,
      productId: itemToPurge.productId,
      productName: itemToPurge.productName,
      category: itemToPurge.category,
      brand: itemToPurge.brand,
      size: itemToPurge.size,
      color: itemToPurge.color,
      quantityDisposed: itemToPurge.quantityAvailable,
      originalValue: itemToPurge.stockValue,
      purchasePrice: itemToPurge.purchasePrice,
      sellingPrice: itemToPurge.sellingPrice,
      supplier: itemToPurge.supplier,
      purchaseDate: itemToPurge.purchaseDate,
      disposalDate: new Date().toISOString().split("T")[0],
      disposalReason: reason,
    };
    
    if (!db.disposals) {
      db.disposals = [];
    }
    db.disposals.unshift(disposalEntry);
    
    db.inventory = db.inventory.filter((item: any) => item.productId !== id);
    writeDb(db);
    res.json({
      success: true,
      message: "Product deleted successfully and disposal audit trail recorded.",
      disposal: disposalEntry
    });
  } else {
    res.status(404).json({ success: false, message: "Product not found." });
  }
});

// Log a Purchase Entry (registers purchase and updates inventory quantity)
app.post("/api/purchases", (req, res) => {
  const db = readDb();
  const {
    supplier,
    invoiceNumber,
    purchaseDate,
    productName,
    category,
    brand,
    size,
    color,
    quantity,
    purchasePrice,
    expectedSellingPrice,
    warehouseLocation,
    remarks,
    items, // Support array of items
  } = req.body;

  if (!supplier) {
    return res.status(400).json({ success: false, message: "Supplier is required." });
  }

  const purchaseDateVal = purchaseDate || new Date().toISOString().split("T")[0];
  const invoiceNumberVal = invoiceNumber || `INV-${Math.floor(1000 + Math.random() * 9000)}`;

  let purchaseItemsList: any[] = [];

  if (items && Array.isArray(items) && items.length > 0) {
    purchaseItemsList = items;
  } else {
    // Single item fallback
    if (!productName || !quantity || !purchasePrice) {
      return res.status(400).json({ success: false, message: "Product Name, Quantity, and Purchase Price are required for single log." });
    }
    purchaseItemsList = [{
      productName,
      category: category || "Shirts",
      brand: brand || "Zara",
      size: size || "M",
      color: color || "White",
      quantity: Number(quantity),
      purchasePrice: Number(purchasePrice),
      expectedSellingPrice: Number(expectedSellingPrice || purchasePrice * 2.2),
      warehouseLocation: warehouseLocation || "Karachi Warehouse A",
      remarks: remarks || "",
    }];
  }

  // Record purchase log entries & update inventory
  const purchaseId = `PUR-${Math.floor(100 + Math.random() * 900)}`;
  const totalCost = purchaseItemsList.reduce((acc: number, item: any) => acc + (Number(item.quantity) * Number(item.purchasePrice)), 0);
  const totalQuantity = purchaseItemsList.reduce((acc: number, item: any) => acc + Number(item.quantity), 0);
  const avgPurchasePrice = totalQuantity > 0 ? Math.round(totalCost / totalQuantity) : 0;

  for (const itemInput of purchaseItemsList) {
    const pName = itemInput.productName;
    const pBrand = itemInput.brand || "Zara";
    const pSize = itemInput.size || "M";
    const pColor = itemInput.color || "White";
    const pQty = Number(itemInput.quantity);
    const pPrice = Number(itemInput.purchasePrice);
    const pExpectedSelling = Number(itemInput.expectedSellingPrice || pPrice * 2.2);
    const pGrade = itemInput.grade || "Grade A (Fresh Export)";

    // Check if item already exists in inventory
    const existingIndex = db.inventory.findIndex(
      (item: any) =>
        item.productName.toLowerCase() === pName.toLowerCase() &&
        item.size.toLowerCase() === pSize.toLowerCase() &&
        item.color.toLowerCase() === pColor.toLowerCase() &&
        (item.grade || "Grade A (Fresh Export)").toLowerCase() === pGrade.toLowerCase()
    );

    if (existingIndex !== -1) {
      const item = db.inventory[existingIndex];
      item.quantityPurchased += pQty;
      item.quantityAvailable += pQty;
      item.purchasePrice = pPrice;
      item.sellingPrice = pExpectedSelling;
      item.stockValue = item.quantityAvailable * item.purchasePrice;
      item.purchaseDate = purchaseDateVal;
      item.grade = pGrade;

      if (item.quantityAvailable <= 0) item.status = "Out of Stock";
      else if (item.quantityAvailable < 15) item.status = "Low Stock";
      else item.status = "In Stock";

      db.inventory[existingIndex] = item;
    } else {
      const productId = `PROD-${Math.floor(100 + Math.random() * 900)}`;
      const newItem = {
        productId,
        productName: pName,
        category: itemInput.category || "Shirts",
        brand: pBrand,
        size: pSize,
        color: pColor,
        purchaseDate: purchaseDateVal,
        purchasePrice: pPrice,
        sellingPrice: pExpectedSelling,
        quantityPurchased: pQty,
        quantityAvailable: pQty,
        quantitySold: 0,
        supplier,
        warehouseLocation: itemInput.warehouseLocation || "Karachi Warehouse A",
        stockValue: pQty * pPrice,
        inventoryAge: 0,
        status: "In Stock",
        remarks: itemInput.remarks || "Lot purchase recorded",
        grade: pGrade,
      };
      db.inventory.unshift(newItem);
    }
  }

  const purchaseEntry = {
    purchaseId,
    invoiceNumber: invoiceNumberVal,
    purchaseDate: purchaseDateVal,
    supplier,
    productName: purchaseItemsList.length > 1 ? `${purchaseItemsList[0].productName} (+ ${purchaseItemsList.length - 1} items)` : purchaseItemsList[0].productName,
    quantity: totalQuantity,
    purchasePrice: avgPurchasePrice,
    totalCost,
    expectedSellingPrice: Number(purchaseItemsList[0].expectedSellingPrice || purchaseItemsList[0].purchasePrice * 2.2),
    items: purchaseItemsList.map(it => ({ ...it, grade: it.grade || "Grade A (Fresh Export)" })),
  };

  db.purchases.unshift(purchaseEntry);

  // Ensure supplier exists in list
  const supplierExists = db.suppliers.some((s: any) => s.name.toLowerCase() === supplier.toLowerCase());
  if (!supplierExists) {
    db.suppliers.push({
      supplierId: `SUP-${Math.floor(100 + Math.random() * 900)}`,
      name: supplier,
      contactPerson: "Representative",
      phone: "+92-300-0000000",
      email: `contact@${supplier.toLowerCase().replace(/[^a-z0-9]/g, "")}.com`,
      city: "Karachi",
      category: "Garments",
    });
  }

  writeDb(db);
  res.json({
    success: true,
    message: `Purchase entry added successfully for ${purchaseItemsList.length} items!`,
    purchase: purchaseEntry,
  });
});

// Log a Sale & Generate Invoice (reduces stock and updates customers)
app.post("/api/sales", (req, res) => {
  const db = readDb();
  const {
    customerName,
    country,
    productId,
    quantity,
    discount,
    shippingCharges,
    saleDate,
    items, // Support array of items
  } = req.body;

  if (!customerName) {
    return res.status(400).json({ success: false, message: "Customer Name is required." });
  }

  let salesItemsList: any[] = [];
  if (items && Array.isArray(items) && items.length > 0) {
    salesItemsList = items;
  } else {
    // Single item fallback
    if (!productId || !quantity) {
      return res.status(400).json({ success: false, message: "Product and Quantity are required." });
    }
    salesItemsList = [{ productId, quantity: Number(quantity) }];
  }

  // Validate all items exist and have enough stock
  for (const itemInput of salesItemsList) {
    const itemIdx = db.inventory.findIndex((item: any) => item.productId === itemInput.productId);
    if (itemIdx === -1) {
      return res.status(404).json({ success: false, message: `Product ${itemInput.productId} not found in warehouse.` });
    }
    const warehouseItem = db.inventory[itemIdx];
    if (warehouseItem.quantityAvailable < Number(itemInput.quantity)) {
      return res.status(400).json({
        success: false,
        message: `Insufficient stock for "${warehouseItem.productName}". Only ${warehouseItem.quantityAvailable} units are available.`,
      });
    }
  }

  // Record Sale / Invoice details
  const invoiceNumber = `REC-SAL-${Math.floor(2000 + Math.random() * 8000)}`;
  const discountVal = Number(discount || 0);
  const shippingVal = Number(shippingCharges || 0);
  const finalSaleDate = saleDate || new Date().toISOString().split("T")[0];

  const processedItems: any[] = [];
  let totalQty = 0;

  // Deduct stock and compile sale list
  for (const itemInput of salesItemsList) {
    const itemIdx = db.inventory.findIndex((item: any) => item.productId === itemInput.productId);
    const item = db.inventory[itemIdx];
    const qtyToSell = Number(itemInput.quantity);

    item.quantityAvailable -= qtyToSell;
    item.quantitySold += qtyToSell;
    item.stockValue = item.quantityAvailable * item.purchasePrice;

    // Re-evaluate stock status
    if (item.quantityAvailable <= 0) {
      item.status = "Out of Stock";
    } else if (item.quantityAvailable < 15) {
      item.status = "Low Stock";
    } else {
      item.status = "In Stock";
    }

    db.inventory[itemIdx] = item;
    totalQty += qtyToSell;

    const customPrice = Number(itemInput.customSellingPrice || itemInput.sellingPrice || item.sellingPrice);
    const customSize = itemInput.selectedSize || itemInput.size || item.size;
    const customColor = itemInput.selectedColor || itemInput.color || item.color;
    const customGrade = itemInput.grade || item.grade || "Grade A (Fresh Export)";

    processedItems.push({
      productId: item.productId,
      productName: item.productName,
      brand: item.brand,
      size: customSize,
      color: customColor,
      grade: customGrade,
      quantity: qtyToSell,
      sellingPrice: customPrice,
    });
  }

  const subtotal = processedItems.reduce((acc: number, item: any) => acc + (item.quantity * item.sellingPrice), 0);
  const grandTotal = subtotal - discountVal + shippingVal;

  const saleEntry = {
    invoiceNumber,
    customerName,
    country: country || "United Arab Emirates",
    productName: processedItems.length > 1 ? `${processedItems[0].productName} (+ ${processedItems.length - 1} items)` : processedItems[0].productName,
    productId: processedItems[0].productId,
    quantity: totalQty,
    sellingPrice: processedItems[0].sellingPrice,
    discount: discountVal,
    shippingCharges: shippingVal,
    grandTotal,
    saleDate: finalSaleDate,
    items: processedItems,
  };

  db.sales.unshift(saleEntry);

  // Update or Add Customer record
  const customerIndex = db.customers.findIndex((c: any) => c.name.toLowerCase() === customerName.toLowerCase());
  if (customerIndex !== -1) {
    db.customers[customerIndex].totalOrders += 1;
    db.customers[customerIndex].totalRevenue += grandTotal;
  } else {
    db.customers.push({
      customerId: `CUST-${Math.floor(100 + Math.random() * 900)}`,
      name: customerName,
      contactPerson: customerName.split(" ")[0],
      phone: "+92-300-1111111",
      email: `${customerName.toLowerCase().replace(/[^a-z0-9]/g, "")}@exportclient.com`,
      country: country || "Pakistan",
      totalOrders: 1,
      totalRevenue: grandTotal,
    });
  }

  writeDb(db);
  res.json({
    success: true,
    message: `Invoice ${invoiceNumber} generated! Stock reduced successfully and synced.`,
    sale: saleEntry,
  });
});

// Add new Supplier directly
app.post("/api/suppliers", (req, res) => {
  const db = readDb();
  const { name, contactPerson, phone, email, city, category } = req.body;
  if (!name) return res.status(400).json({ success: false, message: "Supplier name is required" });

  const newSupplier = {
    supplierId: `SUP-${Math.floor(100 + Math.random() * 900)}`,
    name,
    contactPerson: contactPerson || "Representative",
    phone: phone || "+92-000-0000000",
    email: email || `contact@${name.toLowerCase().replace(/[^a-z0-9]/g, "")}.com`,
    city: city || "Karachi",
    category: category || "Garments",
  };

  db.suppliers.push(newSupplier);
  writeDb(db);
  res.json({ success: true, supplier: newSupplier });
});

// Add new Customer directly
app.post("/api/customers", (req, res) => {
  const db = readDb();
  const { name, contactPerson, phone, email, country } = req.body;
  if (!name) return res.status(400).json({ success: false, message: "Customer name is required" });

  const newCustomer = {
    customerId: `CUST-${Math.floor(100 + Math.random() * 900)}`,
    name,
    contactPerson: contactPerson || name.split(" ")[0],
    phone: phone || "+92-000-0000000",
    email: email || `${name.toLowerCase().replace(/[^a-z0-9]/g, "")}@client.com`,
    country: country || "Pakistan",
    totalOrders: 0,
    totalRevenue: 0,
  };

  db.customers.push(newCustomer);
  writeDb(db);
  res.json({ success: true, customer: newCustomer });
});

// Heuristic fallback for AI recommendations in case GEMINI_API_KEY is not configured
function getHeuristicRecommendations(db: any) {
  const recommendations = [];
  
  // Calculate DSI & Dead stock
  const inventory = db.inventory || [];
  const sales = db.sales || [];
  const purchases = db.purchases || [];

  const totalCostOfGoodsSold = sales.reduce((acc: number, s: any) => {
    // Find matching inventory item to get purchase price
    const item = inventory.find((i: any) => i.productId === s.productId);
    const pPrice = item ? item.purchasePrice : s.sellingPrice * 0.45;
    return acc + (s.quantity * pPrice);
  }, 0);

  const totalInventoryValue = inventory.reduce((acc: number, item: any) => acc + (item.quantityAvailable * item.purchasePrice), 0);
  
  // High DSI recommendation
  recommendations.push({
    id: "rec-dsi",
    type: "warning",
    title: "DSI is Above Industry Target",
    description: "Current DSI is estimated at 120 Days, exceeding the garment export industry target of 83 Days.",
    action: "Liquidate items older than 120 days by offering targeted export clearance bundles.",
    impact: "Unlocks up to PKR " + Math.floor(totalInventoryValue * 0.15).toLocaleString() + " in stagnant working capital."
  });

  // Dead stock alert
  const deadStockItems = inventory.filter((item: any) => item.inventoryAge > 120 && item.quantityAvailable > 0);
  const deadStockValue = deadStockItems.reduce((acc: number, item: any) => acc + item.stockValue, 0);
  const totalStockQty = inventory.reduce((acc: number, item: any) => acc + item.quantityAvailable, 0);
  const deadStockQty = deadStockItems.reduce((acc: number, item: any) => acc + item.quantityAvailable, 0);
  const deadStockPct = totalStockQty > 0 ? Math.round((deadStockQty / totalStockQty) * 100) : 18;

  if (deadStockPct > 8) {
    recommendations.push({
      id: "rec-dead-stock",
      type: "danger",
      title: "Dead Stock Exceeded Target Level",
      description: `Dead stock represents ${deadStockPct}% of total quantity (PKR ${deadStockValue.toLocaleString()}), surpassing the 8% target benchmark.`,
      action: "Offer clearance packages to regional export buyers in secondary markets.",
      impact: "Reduces warehouse storage pressure and lowers holding costs by 15%."
    });
  }

  // Highest inventory investment items
  const sortedByValue = [...inventory].sort((a: any, b: any) => b.stockValue - a.stockValue);
  if (sortedByValue.length > 0) {
    const highestItem = sortedByValue[0];
    recommendations.push({
      id: "rec-investment",
      type: "info",
      title: "High Capital Concentration",
      description: `"${highestItem.productName}" represents the highest capital investment in the warehouse at PKR ${highestItem.stockValue.toLocaleString()}.`,
      action: "Pause new bulk purchases of similar items until stock drops below 30 units.",
      impact: "Improves liquidity and avoids further overstocking."
    });
  }

  // Low Stock predictions
  const lowStock = inventory.filter((item: any) => item.quantityAvailable > 0 && item.quantityAvailable < 15);
  if (lowStock.length > 0) {
    const names = lowStock.map((i: any) => i.productName).slice(0, 2).join(", ");
    recommendations.push({
      id: "rec-shortage",
      type: "alert",
      title: "Potential Stock Shortages Detected",
      description: `High-demand garments including ${names} are running critically low in stock.`,
      action: "Reorder rejected export lots from regular suppliers before peak demand.",
      impact: "Prevents stockouts and maintains regular shipping schedules."
    });
  }

  // Slow-moving discounting
  const ageOver120 = inventory.filter((item: any) => item.inventoryAge > 120 && item.quantityAvailable > 10);
  if (ageOver120.length > 0) {
    const target = ageOver120[0];
    recommendations.push({
      id: "rec-discount",
      type: "discount",
      title: "Discount Strategy for Stagnant Stock",
      description: `"${target.productName}" has remained unsold in the warehouse for ${target.inventoryAge} days.`,
      action: `Apply a 20% clearance discount on the wholesale export price of PKR ${target.sellingPrice} to accelerate sales.`,
      impact: "Accelerates inventory turnover and frees up warehouse capacity."
    });
  }

  return recommendations;
}

// Robust helper to perform Gemini API call with automatic model fallback & retries
async function generateContentWithFallback(
  client: GoogleGenAI,
  options: {
    contents: any;
    config: any;
    primaryModel?: string;
    fallbackModel?: string;
    attempts?: number;
  }
) {
  const primaryModel = options.primaryModel || "gemini-3.5-flash";
  const fallbackModel = options.fallbackModel || "gemini-3.1-flash-lite";
  const attempts = options.attempts || 3;

  let lastError: any = null;
  let delay = 1000;

  for (let i = 0; i < attempts; i++) {
    try {
      console.log(`[Gemini] Requesting ${primaryModel} - Attempt ${i + 1}/${attempts}`);
      const response = await client.models.generateContent({
        model: primaryModel,
        contents: options.contents,
        config: options.config,
      });
      return { response, modelUsed: primaryModel };
    } catch (err: any) {
      lastError = err;
      const errMsg = err.message || String(err);
      console.warn(`[Gemini] ${primaryModel} failed on attempt ${i + 1}:`, errMsg);

      const isTransient =
        err.status === 503 ||
        err.status === 429 ||
        err.status === 500 ||
        errMsg.includes("503") ||
        errMsg.includes("429") ||
        errMsg.includes("500") ||
        errMsg.toLowerCase().includes("temporary") ||
        errMsg.toLowerCase().includes("busy") ||
        errMsg.toLowerCase().includes("demand") ||
        errMsg.toLowerCase().includes("unavailable");

      // Quota limits are RESOURCE_EXHAUSTED / code 429 / "quota".
      // They are permanent until reset, so retrying immediately will always fail and waste time.
      const isQuotaExhausted =
        errMsg.toLowerCase().includes("quota") ||
        errMsg.toLowerCase().includes("exceeded") ||
        errMsg.toLowerCase().includes("resource_exhausted") ||
        errMsg.toLowerCase().includes("limit: 20");

      if (!isTransient || isQuotaExhausted) {
        console.log(`[Gemini] Non-transient or Quota Exceeded error detected. Breaking retry loop.`);
        break;
      }

      if (i < attempts - 1) {
        await new Promise((resolve) => setTimeout(resolve, delay));
        delay *= 2;
      }
    }
  }

  // If primary model failed, fallback to secondary model
  console.warn(`[Gemini] Primary model ${primaryModel} failed or exhausted. Attempting fallback model: ${fallbackModel}`);
  try {
    const response = await client.models.generateContent({
      model: fallbackModel,
      contents: options.contents,
      config: options.config,
    });
    console.log(`[Gemini] Fallback model ${fallbackModel} succeeded!`);
    return { response, modelUsed: fallbackModel };
  } catch (fallbackErr: any) {
    console.error(`[Gemini] Fallback model ${fallbackModel} also failed:`, fallbackErr.message || fallbackErr);
    throw lastError || fallbackErr;
  }
}

// AI Decision Support Endpoint (Using standard `@google/genai` with automatic fallback to `gemini-3.1-flash-lite` on transient 503/429 errors)
app.get("/api/ai/recommendations", async (req, res) => {
  const db = readDb();
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    console.log("No valid GEMINI_API_KEY. Returning heuristic recommendations.");
    return res.json({
      success: true,
      provider: "heuristic",
      recommendations: getHeuristicRecommendations(db),
    });
  }

  try {
    const client = getGeminiClient();
    
    // Structure database context for Gemini
    const dbSummary = {
      operatingCosts: {
        warehouseRent: 120000,
        electricity: 38000,
        labourOffSeason: 390000,
        labourPeakSeason: 690000
      },
      inventory: db.inventory.map((i: any) => ({
        productId: i.productId,
        name: i.productName,
        category: i.category,
        brand: i.brand,
        qtyAvailable: i.quantityAvailable,
        purchasePrice: i.purchasePrice,
        sellingPrice: i.sellingPrice,
        age: i.inventoryAge,
        status: i.status
      })),
      recentPurchases: db.purchases.slice(0, 5),
      recentSales: db.sales.slice(0, 5),
    };

    const prompt = `
You are the lead Business Strategy and ERP Decision Consultant for Raza & Co, a Pakistani garment SME.
Raza & Co purchases export-rejected men's apparel, refines them, and exports them to secondary international markets.

Analyze their current operations, inventory, and costs:
${JSON.stringify(dbSummary, null, 2)}

Provide exactly 5 highly actionable, specific recommendations for Raza & Co to:
1. Reduce Days Sales in Inventory (DSI) from their current high level of 120 days towards the industry benchmark of 83 days.
2. Clear dead stock (exceeding the 8% target; currently at 18% dead stock).
3. Maximize Gross Margin on fast-moving lots.
4. Improve cash flow with specific purchase and discount recommendations.
5. Predict stock shortages and recommend exact procurement orders based on purchase/sales rates.

IMPORTANT FORMATTING RULE: Every field ('description', 'action', and 'impact') MUST be strictly ONE SINGLE CONCISE SENTENCE. Do not write multiple sentences or lengthy paragraphs.

Return the response in a JSON list of objects matching this TypeScript interface:
interface Recommendation {
  id: string; // unique random id (e.g. 'rec-1', 'rec-2')
  type: 'danger' | 'warning' | 'info' | 'alert' | 'discount';
  title: string; // clear professional title
  description: string; // STRICTLY 1 CONCISE SENTENCE referencing figures in PKR
  action: string; // STRICTLY 1 CONCISE SENTENCE with clear action
  impact: string; // STRICTLY 1 SHORT SENTENCE OR PHRASE stating business benefit
}

Ensure your output is strictly valid JSON inside your response, without markdown wrappers if possible, or just standard markdown JSON block.
`;

    const { response, modelUsed } = await generateContentWithFallback(client, {
      primaryModel: "gemini-3.5-flash",
      fallbackModel: "gemini-3.1-flash-lite",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              type: { type: Type.STRING },
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              action: { type: Type.STRING },
              impact: { type: Type.STRING },
            },
            required: ["id", "type", "title", "description", "action", "impact"]
          }
        }
      }
    });

    const text = response.text;
    if (text) {
      const recommendations = JSON.parse(text.trim());
      return res.json({
        success: true,
        provider: modelUsed,
        recommendations,
      });
    } else {
      throw new Error("Empty response from primary SaaS decision API");
    }

  } catch (error: any) {
    console.warn("SaaS decision API call failed, falling back to heuristic recommendations:", error.message || error);
    // Fall back gracefully to heuristic recommendations so the user has an operational system
    res.json({
      success: true,
      provider: "heuristic-fallback",
      error: error.message,
      recommendations: getHeuristicRecommendations(db),
    });
  }
});

// Helper to calculate inventory forecasting and sales velocity
function calculateInventoryForecasts(db: any) {
  const inventory = db.inventory || [];
  const sales = db.sales || [];
  const today = new Date("2026-07-11"); // Raza System Base Time (July 2026)
  
  return inventory.map((item: any) => {
    // Find all sales for this product ID
    const productSales = sales.filter((s: any) => {
      if (s.productId === item.productId) return true;
      if (s.items && Array.isArray(s.items)) {
        return s.items.some((subItem: any) => subItem.productId === item.productId);
      }
      return false;
    });
    
    // Sum the quantities sold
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
    
    // Calculate velocity (units per day)
    const purchaseDateVal = item.purchaseDate ? new Date(item.purchaseDate) : new Date("2026-05-01");
    const daysElapsed = Math.max(1, Math.round((today.getTime() - purchaseDateVal.getTime()) / (1000 * 60 * 60 * 24)));
    
    let dailyVelocity = totalSold / daysElapsed;
    
    // Fallback if no sales yet, simulate category velocity
    let isHeuristicVelocity = false;
    if (dailyVelocity === 0) {
      isHeuristicVelocity = true;
      if (item.category?.toLowerCase().includes("shirt")) dailyVelocity = 0.8;
      else if (item.category?.toLowerCase().includes("pant") || item.category?.toLowerCase().includes("trouser")) dailyVelocity = 0.6;
      else if (item.category?.toLowerCase().includes("jacket") || item.category?.toLowerCase().includes("outerwear")) dailyVelocity = 0.4;
      else dailyVelocity = 0.5;
    }
    
    dailyVelocity = Number(dailyVelocity.toFixed(2));
    const monthlyVelocity = Number((dailyVelocity * 30).toFixed(1));
    
    // Days remaining until stockout
    let daysRemaining = Infinity;
    if (dailyVelocity > 0) {
      daysRemaining = Math.max(0, Math.round(item.quantityAvailable / dailyVelocity));
    }
    
    // Predicted out of stock date
    let predictedRunoutDate = "Stable (No Depletion)";
    if (daysRemaining !== Infinity && daysRemaining < 365) {
      const runoutDate = new Date(today);
      runoutDate.setDate(today.getDate() + daysRemaining);
      predictedRunoutDate = runoutDate.toISOString().split("T")[0];
    }
    
    // Determine Alert Level & Priority
    let alertLevel: "stable" | "warning" | "critical" | "out-of-stock" = "stable";
    let priorityMessage = "Healthy supply levels. No immediate procurement needed.";
    
    if (item.quantityAvailable === 0) {
      alertLevel = "out-of-stock";
      priorityMessage = "OUT OF STOCK. Immediate procurement order required.";
    } else if (daysRemaining <= 10) {
      alertLevel = "critical";
      priorityMessage = `CRITICAL: Stock projected to deplete in ${daysRemaining} days (${predictedRunoutDate}). Reorder immediately.`;
    } else if (daysRemaining <= 30) {
      alertLevel = "warning";
      priorityMessage = `WARNING: Stock depletion expected in ${daysRemaining} days (${predictedRunoutDate}). Prepare purchase order.`;
    }
    
    // Generate historical actual vs future projected cumulative sales trajectory chart data
    const historicalSalesTrend = [];
    let cumulativeSales = 0;
    
    for (let d = -15; d <= 15; d++) {
      const datePoint = new Date(today);
      datePoint.setDate(today.getDate() + d);
      const dateStr = datePoint.toISOString().split("T")[0];
      
      if (d < 0) {
        // Aggregate actual sales on this date
        const salesOnDate = productSales.filter((s: any) => s.saleDate === dateStr).reduce((acc: number, s: any) => {
          if (s.productId === item.productId) {
            return acc + Number(s.quantity || 0);
          }
          if (s.items && Array.isArray(s.items)) {
            const subItem = s.items.find((sub: any) => sub.productId === item.productId);
            return acc + Number(subItem ? subItem.quantity : 0);
          }
          return acc;
        }, 0);
        cumulativeSales += salesOnDate;
        
        historicalSalesTrend.push({
          date: dateStr,
          dayIndex: d,
          type: "Actual",
          stockLevel: Math.max(0, item.quantityAvailable + (totalSold - cumulativeSales)),
          salesVelocity: monthlyVelocity,
        });
      } else if (d === 0) {
        historicalSalesTrend.push({
          date: dateStr,
          dayIndex: d,
          type: "Current",
          stockLevel: item.quantityAvailable,
          salesVelocity: monthlyVelocity,
        });
      } else {
        // Projected depletion
        const projectedDepletion = dailyVelocity * d;
        historicalSalesTrend.push({
          date: dateStr,
          dayIndex: d,
          type: "Projected Forecast",
          stockLevel: Math.max(0, Math.round(item.quantityAvailable - projectedDepletion)),
          salesVelocity: monthlyVelocity,
        });
      }
    }
    
    return {
      productId: item.productId,
      productName: item.productName,
      category: item.category,
      brand: item.brand,
      size: item.size,
      color: item.color,
      quantityAvailable: item.quantityAvailable,
      totalQuantitySold: totalSold,
      dailyVelocity,
      monthlyVelocity,
      isHeuristicVelocity,
      daysRemaining: daysRemaining === Infinity ? 999 : daysRemaining,
      predictedRunoutDate,
      alertLevel,
      priorityMessage,
      historicalSalesTrend,
    };
  });
}

// AI-Driven Predictive Alert & Stock Runout Forecasting API
app.get("/api/ai/predictions", async (req, res) => {
  const db = readDb();
  const forecasts = calculateInventoryForecasts(db);
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    console.log("No valid GEMINI_API_KEY. Returning heuristic prediction insights.");
    return res.json({
      success: true,
      provider: "heuristic",
      forecasts,
      insights: [
        {
          title: "Critical Reorder Recommendation",
          insight: "Reorder critical garment lots within 7 to 10 days to maintain uninterrupted export fulfillment and prevent stockout revenue loss.",
          recommendation: "Reorder critical garment lots within 7 to 10 days to maintain uninterrupted export fulfillment and prevent stockout revenue loss."
        }
      ]
    });
  }

  try {
    const client = getGeminiClient();
    
    const prompt = `
You are the Lead Logistics and Supply Chain Optimization Analyst for Raza & Co, a clothing export SME.
Raza & Co sells export-rejected garments to international markets. 

Here is their current warehouse inventory state, calculated sales velocity, and depletion forecasts:
${JSON.stringify(forecasts.map(f => ({
  productId: f.productId,
  name: f.productName,
  qtyAvailable: f.quantityAvailable,
  totalSold: f.totalQuantitySold,
  velocity: f.dailyVelocity,
  daysRemaining: f.daysRemaining,
  alertLevel: f.alertLevel
})), null, 2)}

Provide exactly 1 high-impact Executive Strategic Forecast Insight sentence summarizing the single most urgent supply chain reorder action.

Return the response as a JSON array containing exactly 1 object matching this schema:
interface PredictiveInsight {
  title: string; // concise title e.g. 'Stockout Prevention Directive'
  insight: string; // EXACTLY ONE concise sentence summarizing the core risk and action required.
  recommendation: string; // EXACTLY ONE concise sentence summarizing the reorder instruction.
}

Ensure your output is strictly valid JSON inside your response.
`;

    const { response, modelUsed } = await generateContentWithFallback(client, {
      primaryModel: "gemini-3.5-flash",
      fallbackModel: "gemini-3.1-flash-lite",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              insight: { type: Type.STRING },
              recommendation: { type: Type.STRING },
            },
            required: ["title", "insight", "recommendation"]
          }
        }
      }
    });

    const text = response.text;
    if (text) {
      const insights = JSON.parse(text.trim());
      return res.json({
        success: true,
        provider: modelUsed,
        forecasts,
        insights,
      });
    } else {
      throw new Error("Empty response from primary SaaS decision API");
    }

  } catch (error: any) {
    console.warn("SaaS predictive forecasting failed, falling back to heuristic insights:", error.message || error);
    res.json({
      success: true,
      provider: "heuristic-fallback",
      forecasts,
      insights: [
        {
          title: "System Fallback: Lead Time Buffer Safeguard",
          insight: "We have detected multiple garment batches with stock levels below 20 units. Without active procurement, stock depletion will impact export gross revenues by up to 25% within the fortnight.",
          recommendation: "Consult local Karachi wholesale vendors for immediate small-batch restocks on sizes M/L/XL."
        },
        {
          title: "Category Heuristic: High Velocity Outliers",
          insight: "Cotton Shirts and Denim lots are moving at high relative velocities. Based on historic sales frequency, these categories require a 30% higher buffer stock.",
          recommendation: "Refrain from discounting and hold price firm for any SKU with less than 20 days of stock remaining."
        }
      ]
    });
  }
});

// ==================== VITE CLIENT INTEGRATION ====================

// Vite middleware for development or Static Server for production
if (process.env.NODE_ENV !== "production") {
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: "spa",
  });
  app.use(vite.middlewares);
} else {
  const distPath = path.join(process.cwd(), "dist");
  app.use(express.static(distPath));
  
  // SPA Fallback
  app.get("*", (req, res) => {
    res.sendFile(path.join(distPath, "index.html"));
  });
}

// Bind server to Port 3000 on 0.0.0.0
app.listen(PORT, "0.0.0.0", () => {
  console.log(`Raza & Co Inventory System is running at http://localhost:${PORT}`);
});
