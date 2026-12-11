import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useState } from "react";
import {
  COMPANY_LEGAL_NAME,
  DEFAULT_GCT_PERCENT,
  DEFAULT_MIN_ORDER_LITRES,
  DEFAULT_TRN,
} from "@/constants/jamaica";
import { withDemoHistory } from "./demoHistory";

import { FUEL_TYPES, MIN_ORDER_LITRES, deliveryDates, jamaicaToday, quantityError, scheduleError, secondaryContactError } from "@/constants/delivery";
import type { FuelType } from "@/constants/delivery";
export type { FuelType } from "@/constants/delivery";

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "in_transit"
  | "delivered"
  | "cancelled";

export type TimeWindow = "morning" | "afternoon";

export type InvoiceStatus = "draft" | "unpaid" | "paid" | "overdue" | "voided";
export type PaymentMethod = "transfer" | "cash" | "cheque";

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerCompany: string;
  customerPhone?: string;
  secondaryContactPhone?: string;
  fuelType: FuelType;
  quantity: number;
  ratePerLitre: number;
  deliveryFee: number;
  totalAmount: number;
  status: OrderStatus;
  parish?: string;
  deliveryArea?: string;
  deliveryAddress: string;
  deliveryLat?: number;
  deliveryLng?: number;
  driverId?: string;
  driverName?: string;
  driverPhone?: string;
  createdAt: string;
  estimatedDelivery?: string;
  deliveredAt?: string;
  notes?: string;
  /** Day the customer asked for, as YYYY-MM-DD */
  requestedDate?: string;
  /** Time window the customer asked for */
  timeWindow?: TimeWindow;
  /** Proof of delivery — litres actually dropped */
  litresDelivered?: number;
  podNote?: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  orderId: string;
  customerId: string;
  billTo: string;
  items: {
    description: string;
    quantity: number;
    rate: number;
    amount: number;
  }[];
  subtotal: number;
  gctPercent: number;
  gctAmount: number;
  totalAmount: number;
  currency: string;
  date: string;
  dueDate: string;
  status: InvoiceStatus;
  trn?: string;
  paymentMethod?: PaymentMethod;
  paymentReference?: string;
  paidAt?: string;
}

export interface InventoryItem {
  fuelType: FuelType;
  stockLitres: number;
  reservedLitres: number;
  lowStockThreshold: number;
  lastRestocked: string;
  costPerLitre: number;
}

export interface InventoryTransaction {
  id: string;
  fuelType: FuelType;
  type: "restock" | "deduct" | "adjustment" | "reserve" | "release";
  litres: number;
  reason: string;
  date: string;
}

export interface BusinessSettings {
  gctPercent: number;
  trn: string;
  minOrderLitres: number;
  companyName: string;
}

interface AppContextValue {
  allOrders: Order[];
  allInvoices: Invoice[];
  inventory: InventoryItem[];
  inventoryTransactions: InventoryTransaction[];
  businessSettings: BusinessSettings;
  fuelPrices: Record<FuelType, number>;
  getCustomerOrders: (customerId: string) => Order[];
  getCustomerInvoices: (customerId: string) => Invoice[];
  addOrder: (order: Omit<Order, "id" | "createdAt" | "orderNumber">) => { success: boolean; orderId?: string; error?: string };
  updateOrderStatus: (
    id: string,
    status: OrderStatus,
    extra?: {
      driverId?: string;
      driverName?: string;
      driverPhone?: string;
      estimatedDelivery?: string;
      litresDelivered?: number;
      podNote?: string;
    }
  ) => { success: boolean; error?: string };
  markInvoicePaid: (
    invoiceId: string,
    payment?: { method: PaymentMethod; reference?: string }
  ) => { success: boolean; error?: string };
  adjustInventory: (
    fuelType: FuelType,
    litres: number,
    type: InventoryTransaction["type"],
    reason: string
  ) => void;
  setFuelPrice: (fuelType: FuelType, price: number) => void;
  updateBusinessSettings: (patch: Partial<BusinessSettings>) => void;
  isLoading: boolean;
}

export const DEFAULT_FUEL_PRICES: Record<FuelType, number> = {
  Diesel: 209.19,
  ULSD: 271.10, // Provisional reference: Petrojam billing price, effective 5 Nov 2026.
  "Petrol 93": 0, // No verified Jamaican price; configure before ordering.
  "Petrol 87": 199.5,
  "Petrol 90": 215.75,
};

/** @deprecated use DEFAULT_FUEL_PRICES — kept for import compat */
export const fuelPrices = DEFAULT_FUEL_PRICES;

const DEFAULT_SETTINGS: BusinessSettings = {
  gctPercent: DEFAULT_GCT_PERCENT,
  trn: DEFAULT_TRN,
  minOrderLitres: DEFAULT_MIN_ORDER_LITRES,
  companyName: COMPANY_LEGAL_NAME,
};

const DAY_MS = 86_400_000;

/** A time `days` from now (negative = past) at a local hour, as ISO */
function at(days: number, hour: number, minute = 0): string {
  const d = new Date(Date.now() + days * DAY_MS);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}
const dayOf = (iso: string) => iso.slice(0, 10);

const INITIAL_INVENTORY: InventoryItem[] = [
  { fuelType: "ULSD", stockLitres: 0, reservedLitres: 0, lowStockThreshold: 1500, lastRestocked: "", costPerLitre: 0 },
  { fuelType: "Petrol 93", stockLitres: 0, reservedLitres: 0, lowStockThreshold: 1500, lastRestocked: "", costPerLitre: 0 },
  { fuelType: "Diesel", stockLitres: 8500, reservedLitres: 800, lowStockThreshold: 2000, lastRestocked: at(-4, 8), costPerLitre: 185.0 },
  { fuelType: "Petrol 87", stockLitres: 4200, reservedLitres: 300, lowStockThreshold: 1500, lastRestocked: at(-6, 10), costPerLitre: 175.0 },
  { fuelType: "Petrol 90", stockLitres: 1100, reservedLitres: 0, lowStockThreshold: 1500, lastRestocked: at(-11, 9), costPerLitre: 190.0 },
];

/**
 * Demo data: two customers whose orders tell one consistent story, dated relative to today.
 * Every order is 100–400 litres, goes to the customer's own address and is priced from the
 * parish fee and the current price list. Bump DEMO_DATA_VERSION when this changes, so phones
 * holding the older demo drop it.
 */
const DEMO_DATA_VERSION = "3";

const JOHN = {
  customerId: "cust-001", customerName: "John Smith", customerCompany: "AGIC Ocho Rios",
  customerPhone: "+1 876 555 0100", parish: "St. Ann", deliveryArea: "St. Ann",
  deliveryAddress: "Main Street, Ocho Rios, St. Ann", deliveryLat: 18.4074, deliveryLng: -77.1031,
  deliveryFee: 15000,
};
const MARIA = {
  customerId: "cust-002", customerName: "Maria Brown", customerCompany: "Kingston Transport Co.",
  customerPhone: "+1 876 555 0200", parish: "Kingston", deliveryArea: "Kingston",
  deliveryAddress: "Spanish Town Road, Kingston 11", deliveryLat: 17.9852, deliveryLng: -76.8183,
  deliveryFee: 8000,
};
const REID = { driverId: "driver-001", driverName: "Reid Thompson", driverPhone: "+1 876 555 0199" };
const MARCUS = { driverId: "driver-002", driverName: "Marcus Brown", driverPhone: "+1 876 555 0211" };

function sample(
  id: string,
  who: typeof JOHN | typeof MARIA,
  fuelType: FuelType,
  quantity: number,
  rest: Partial<Order> & Pick<Order, "status" | "createdAt">,
): Order {
  const ratePerLitre = DEFAULT_FUEL_PRICES[fuelType];
  return {
    id, orderNumber: `ORD-${2072 + Number(id)}`, ...who, fuelType, quantity, ratePerLitre,
    totalAmount: Math.round((quantity * ratePerLitre + who.deliveryFee) * 100) / 100, ...rest,
  };
}

function sampleOrders(): Order[] {
  const [nextDay, dayAfter] = deliveryDates(2);
  // Trucks only run in the delivery windows (10 AM – 5 PM, Jamaica time, weekdays). During that
  // time John's diesel is on the road; outside it, the same order is booked for the next delivery day.
  const jm = new Date(Date.now() - 5 * 3_600_000);
  const jmHour = jm.getUTCHours() + jm.getUTCMinutes() / 60;
  const weekday = jm.getUTCDay() >= 1 && jm.getUTCDay() <= 5;
  const onRoad = weekday && jmHour >= 9.5 && jmHour < 16.25;
  const live: Partial<Order> & Pick<Order, "status" | "createdAt"> = onRoad
    ? {
        status: "in_transit", createdAt: at(-1, 15, 20),
        requestedDate: jamaicaToday(), timeWindow: jmHour < 12.25 ? "morning" : "afternoon",
        estimatedDelivery: new Date(Date.now() + 45 * 60_000).toISOString(),
      }
    : { status: "confirmed", createdAt: at(0, 7, 50), requestedDate: nextDay, timeWindow: "morning" };
  return [
    sample("8", JOHN, "Diesel", 400, {
      ...REID, ...live, notes: "Tank is behind the generator shed. Ask for Andre at the gate.",
    }),
    sample("7", MARIA, "Petrol 87", 300, {
      status: "pending", createdAt: at(0, 8, 5), requestedDate: nextDay, timeWindow: "morning",
    }),
    sample("6", MARIA, "Diesel", 400, {
      status: "confirmed", ...REID, createdAt: at(-1, 11, 40), requestedDate: dayAfter, timeWindow: "afternoon",
      secondaryContactPhone: "+1 876 555 0244",
    }),
    sample("5", JOHN, "Diesel", 350, {
      status: "delivered", ...REID, createdAt: at(-7, 14, 10), deliveredAt: at(-6, 11, 25), litresDelivered: 350,
      requestedDate: dayOf(at(-6, 12)), timeWindow: "morning",
    }),
    sample("4", MARIA, "Diesel", 400, {
      status: "delivered", ...MARCUS, createdAt: at(-4, 9, 0), deliveredAt: at(-3, 15, 40), litresDelivered: 398,
      requestedDate: dayOf(at(-3, 12)), timeWindow: "afternoon", podNote: "Tank full at 398 L.",
    }),
    sample("3", JOHN, "Petrol 87", 200, {
      status: "delivered", ...MARCUS, createdAt: at(-21, 16, 30), deliveredAt: at(-20, 12, 5), litresDelivered: 200,
      requestedDate: dayOf(at(-20, 12)), timeWindow: "morning",
    }),
    sample("2", JOHN, "Petrol 90", 150, {
      status: "cancelled", createdAt: at(-40, 10, 0), requestedDate: dayOf(at(-38, 12)), timeWindow: "afternoon",
    }),
    sample("1", JOHN, "Diesel", 400, {
      status: "delivered", ...REID, createdAt: at(-35, 13, 0), deliveredAt: at(-34, 10, 50), litresDelivered: 400,
      requestedDate: dayOf(at(-34, 12)), timeWindow: "morning",
    }),
  ];
}

function buildInvoiceItems(
  order: Pick<Order, "fuelType" | "deliveryAddress" | "quantity" | "ratePerLitre" | "deliveryFee">,
  gctPercent: number
) {
  const fuelAmount = order.quantity * order.ratePerLitre;
  const items = [
    {
      description: `${order.fuelType} – ${order.deliveryAddress}`,
      quantity: order.quantity,
      rate: order.ratePerLitre,
      amount: fuelAmount,
    },
    {
      description: "Fuel Delivery Fee",
      quantity: 1,
      rate: order.deliveryFee,
      amount: order.deliveryFee,
    },
  ];
  const subtotal = fuelAmount + order.deliveryFee;
  const gctAmount = Math.round(subtotal * (gctPercent / 100) * 100) / 100;
  return { items, subtotal, gctAmount, totalAmount: subtotal + gctAmount };
}

function sampleInvoices(orders: Order[]): Invoice[] {
  const bill = (
    orderId: string,
    status: InvoiceStatus,
    issuedDays: number,
    paid?: { method: PaymentMethod; reference?: string; days: number },
  ): Invoice => {
    const order = orders.find((o) => o.id === orderId)!;
    const { items, subtotal, gctAmount, totalAmount } = buildInvoiceItems(order, DEFAULT_GCT_PERCENT);
    return {
      id: `inv-${orderId}`, invoiceNumber: order.orderNumber.replace("ORD", "INV"), orderId,
      customerId: order.customerId, billTo: order.customerCompany, items, subtotal,
      gctPercent: DEFAULT_GCT_PERCENT, gctAmount, totalAmount, currency: "JMD",
      date: dayOf(at(issuedDays, 12)), dueDate: dayOf(at(issuedDays + 7, 12)), status, trn: DEFAULT_TRN,
      ...(paid ? { paymentMethod: paid.method, paymentReference: paid.reference, paidAt: at(paid.days, 10) } : {}),
    };
  };
  return [
    bill("8", "unpaid", -1),
    bill("7", "draft", 0),
    bill("6", "unpaid", -1),
    bill("5", "unpaid", -6),
    bill("4", "paid", -3, { method: "transfer", reference: "NCB-40217", days: -2 }),
    bill("3", "overdue", -20),
    bill("1", "paid", -34, { method: "cheque", reference: "CHQ 001482", days: -30 }),
  ];
}

const SAMPLE_ORDERS = sampleOrders();
const SAMPLE_INVOICES = sampleInvoices(SAMPLE_ORDERS);

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [allOrders, setAllOrders] = useState<Order[]>(() => withDemoHistory(SAMPLE_ORDERS, DEFAULT_FUEL_PRICES));
  const [allInvoices, setAllInvoices] = useState<Invoice[]>(SAMPLE_INVOICES);
  const [inventory, setInventory] = useState<InventoryItem[]>(INITIAL_INVENTORY);
  const [inventoryTransactions, setInventoryTransactions] = useState<InventoryTransaction[]>([]);
  const [fuelPricesState, setFuelPricesState] = useState<Record<FuelType, number>>(DEFAULT_FUEL_PRICES);
  const [businessSettings, setBusinessSettings] = useState<BusinessSettings>(DEFAULT_SETTINGS);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [storedOrders, storedInvoices, storedInventory, storedTx, storedPrices, storedSettings, demoVersion] =
        await Promise.all([
          AsyncStorage.getItem("orders_v5"),
          AsyncStorage.getItem("invoices_v3"),
          AsyncStorage.getItem("inventory_v2"),
          AsyncStorage.getItem("inventory_tx_v1"),
          AsyncStorage.getItem("fuel_prices_v1"),
          AsyncStorage.getItem("business_settings_v1"),
          AsyncStorage.getItem("demo_data_version"),
        ]);
      // Orders and bills saved under an older demo are dropped once, so the sample story stays consistent
      const freshDemo = demoVersion === DEMO_DATA_VERSION;
      if (storedOrders && freshDemo) setAllOrders(JSON.parse(storedOrders));
      if (storedInvoices && freshDemo) setAllInvoices(JSON.parse(storedInvoices));
      if (!freshDemo) AsyncStorage.setItem("demo_data_version", DEMO_DATA_VERSION);
      if (storedInventory) {
        const items: InventoryItem[] = JSON.parse(storedInventory);
        setInventory(INITIAL_INVENTORY.map((initial) => items.find((item) => item.fuelType === initial.fuelType) ?? initial));
      }
      if (storedTx) setInventoryTransactions(JSON.parse(storedTx));
      if (storedPrices) setFuelPricesState({ ...DEFAULT_FUEL_PRICES, ...JSON.parse(storedPrices) });
      if (storedSettings) setBusinessSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(storedSettings), minOrderLitres: MIN_ORDER_LITRES });
    } catch {
      // use defaults
    } finally {
      setIsLoading(false);
    }
  };

  const saveOrders = async (orders: Order[]) => {
    await AsyncStorage.setItem("orders_v5", JSON.stringify(orders));
    setAllOrders(orders);
  };

  const saveInvoices = async (invoices: Invoice[]) => {
    await AsyncStorage.setItem("invoices_v3", JSON.stringify(invoices));
    setAllInvoices(invoices);
  };

  const saveInventory = async (items: InventoryItem[]) => {
    await AsyncStorage.setItem("inventory_v2", JSON.stringify(items));
    setInventory(items);
  };

  const saveTransactions = async (txs: InventoryTransaction[]) => {
    await AsyncStorage.setItem("inventory_tx_v1", JSON.stringify(txs));
    setInventoryTransactions(txs);
  };

  const getCustomerOrders = (customerId: string) =>
    allOrders.filter((o) => o.customerId === customerId);

  const getCustomerInvoices = (customerId: string) =>
    allInvoices.filter((i) => i.customerId === customerId && i.status !== "voided" && i.status !== "draft");

  const mutateReserved = (
    items: InventoryItem[],
    fuelType: FuelType,
    delta: number
  ): InventoryItem[] =>
    items.map((item) =>
      item.fuelType === fuelType
        ? { ...item, reservedLitres: Math.max(0, item.reservedLitres + delta) }
        : item
    );

  const appendTx = (
    txs: InventoryTransaction[],
    fuelType: FuelType,
    type: InventoryTransaction["type"],
    litres: number,
    reason: string
  ) => {
    const tx: InventoryTransaction = {
      id: Date.now().toString() + Math.random().toString(36).slice(2, 6),
      fuelType,
      type,
      litres: Math.abs(litres),
      reason,
      date: new Date().toISOString(),
    };
    return [tx, ...txs].slice(0, 100);
  };

  const addOrder = (
    orderData: Omit<Order, "id" | "createdAt" | "orderNumber">
  ): { success: boolean; orderId?: string; error?: string } => {
    const problem = quantityError(orderData.quantity) || scheduleError(orderData.requestedDate, orderData.timeWindow) || secondaryContactError(orderData.secondaryContactPhone);
    if (problem) return { success: false, error: problem };
    if (!FUEL_TYPES.includes(orderData.fuelType) || !Number.isFinite(fuelPricesState[orderData.fuelType]) || fuelPricesState[orderData.fuelType] <= 0) {
      return { success: false, error: "A selling price must be configured for this fuel before ordering." };
    }
    const stock = inventory.find((item) => item.fuelType === orderData.fuelType);
    const available = stock
      ? Math.max(0, stock.stockLitres - stock.reservedLitres)
      : 0;
    if (orderData.quantity > available) {
      return {
        success: false,
        error: `Only ${available.toFixed(0)} L of ${orderData.fuelType} is available.`,
      };
    }

    const id = Date.now().toString() + Math.random().toString(36).substr(2, 9);
    const newOrder: Order = {
      ...orderData,
      id,
      orderNumber: `ORD-${2080 + allOrders.length}`,
      createdAt: new Date().toISOString(),
    };
    saveOrders([newOrder, ...allOrders]);

    // Reserve stock
    const nextInv = mutateReserved(inventory, orderData.fuelType, orderData.quantity);
    saveInventory(nextInv);
    saveTransactions(
      appendTx(
        inventoryTransactions,
        orderData.fuelType,
        "reserve",
        orderData.quantity,
        `Reserved – ${newOrder.orderNumber}`
      )
    );

    // Draft invoice until confirmed
    const { items, subtotal, gctAmount, totalAmount } = buildInvoiceItems(
      orderData,
      businessSettings.gctPercent
    );
    const invoice: Invoice = {
      id: "inv-" + id,
      invoiceNumber: `INV-${2080 + allInvoices.length}`,
      orderId: id,
      customerId: orderData.customerId,
      billTo: orderData.customerCompany || orderData.customerName,
      items,
      subtotal,
      gctPercent: businessSettings.gctPercent,
      gctAmount,
      totalAmount,
      currency: "JMD",
      date: new Date().toISOString().split("T")[0],
      dueDate: new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0],
      status: "draft",
      trn: businessSettings.trn,
    };
    saveInvoices([invoice, ...allInvoices]);

    return { success: true, orderId: id };
  };

  const updateOrderStatus = (
    id: string,
    status: OrderStatus,
    extra?: {
      driverId?: string;
      driverName?: string;
      driverPhone?: string;
      estimatedDelivery?: string;
      litresDelivered?: number;
      podNote?: string;
    }
  ): { success: boolean; error?: string } => {
    const order = allOrders.find((o) => o.id === id);
    if (!order) return { success: false, error: "Order not found" };

    // Idempotent: already delivered
    if (order.status === "delivered" && status === "delivered") {
      return { success: true };
    }
    if (order.status === "cancelled" && status === "cancelled") {
      return { success: true };
    }

    // Confirm requires a driver
    if (status === "confirmed" && !(extra?.driverId || extra?.driverName || order.driverId)) {
      return { success: false, error: "Assign a driver before confirming." };
    }

    const updated = allOrders.map((o) =>
      o.id === id
        ? {
            ...o,
            status,
            ...extra,
            deliveredAt:
              status === "delivered" ? new Date().toISOString() : o.deliveredAt,
            litresDelivered:
              status === "delivered"
                ? extra?.litresDelivered ?? o.quantity
                : o.litresDelivered,
            podNote: status === "delivered" ? extra?.podNote ?? o.podNote : o.podNote,
          }
        : o
    );
    saveOrders(updated);

    let nextInv = inventory;
    let nextTx = inventoryTransactions;
    let nextInvoices = allInvoices;

    // Issue invoice on confirm
    if (status === "confirmed") {
      nextInvoices = allInvoices.map((inv) =>
        inv.orderId === id && inv.status === "draft"
          ? {
              ...inv,
              status: "unpaid" as const,
              date: new Date().toISOString().split("T")[0],
              dueDate: new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0],
            }
          : inv
      );
      saveInvoices(nextInvoices);
    }

    // Cancel: release reserve + void invoice
    if (status === "cancelled" && order.status !== "delivered") {
      if (order.status === "pending" || order.status === "confirmed" || order.status === "in_transit") {
        nextInv = mutateReserved(nextInv, order.fuelType, -order.quantity);
        nextTx = appendTx(nextTx, order.fuelType, "release", order.quantity, `Released – ${order.orderNumber}`);
        saveInventory(nextInv);
        saveTransactions(nextTx);
      }
      nextInvoices = allInvoices.map((inv) =>
        inv.orderId === id && inv.status !== "paid"
          ? { ...inv, status: "voided" as const }
          : inv
      );
      saveInvoices(nextInvoices);
    }

    // Deliver: deduct stock once, release reservation
    if (status === "delivered" && order.status !== "delivered") {
      const litres = extra?.litresDelivered ?? order.quantity;
      nextInv = nextInv.map((item) =>
        item.fuelType === order.fuelType
          ? {
              ...item,
              stockLitres: Math.max(0, item.stockLitres - litres),
              reservedLitres: Math.max(0, item.reservedLitres - order.quantity),
            }
          : item
      );
      nextTx = appendTx(
        nextTx,
        order.fuelType,
        "deduct",
        litres,
        `Delivered – ${order.orderNumber}`
      );
      saveInventory(nextInv);
      saveTransactions(nextTx);
    }

    return { success: true };
  };

  const markInvoicePaid = (
    invoiceId: string,
    payment?: { method: PaymentMethod; reference?: string }
  ): { success: boolean; error?: string } => {
    if (!payment?.method) {
      return { success: false, error: "Select a payment method (transfer, cash, or cheque)." };
    }
    const updated = allInvoices.map((i) =>
      i.id === invoiceId
        ? {
            ...i,
            status: "paid" as const,
            paymentMethod: payment.method,
            paymentReference: payment.reference,
            paidAt: new Date().toISOString(),
          }
        : i
    );
    saveInvoices(updated);
    return { success: true };
  };

  const adjustInventory = (
    fuelType: FuelType,
    litres: number,
    type: InventoryTransaction["type"],
    reason: string
  ) => {
    const updatedInventory = inventory.map((item) =>
      item.fuelType === fuelType
        ? {
            ...item,
            stockLitres: Math.max(0, item.stockLitres + litres),
            lastRestocked: type === "restock" ? new Date().toISOString() : item.lastRestocked,
          }
        : item
    );
    saveInventory(updatedInventory);
    saveTransactions(appendTx(inventoryTransactions, fuelType, type, litres, reason));
  };

  const setFuelPrice = (fuelType: FuelType, price: number) => {
    if (!Number.isFinite(price) || price <= 0) return;
    setFuelPricesState((current) => {
      const next = { ...current, [fuelType]: price };
      AsyncStorage.setItem("fuel_prices_v1", JSON.stringify(next));
      return next;
    });
  };

  const updateBusinessSettings = (patch: Partial<BusinessSettings>) => {
    const next = { ...businessSettings, ...patch, minOrderLitres: MIN_ORDER_LITRES };
    setBusinessSettings(next);
    AsyncStorage.setItem("business_settings_v1", JSON.stringify(next));
  };

  return (
    <AppContext.Provider
      value={{
        allOrders,
        allInvoices,
        inventory,
        inventoryTransactions,
        businessSettings,
        fuelPrices: fuelPricesState,
        getCustomerOrders,
        getCustomerInvoices,
        addOrder,
        updateOrderStatus,
        markInvoicePaid,
        adjustInventory,
        setFuelPrice,
        updateBusinessSettings,
        isLoading,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function orderAssignedTo(
  order: { driverId?: string; driverName?: string },
  user: { id: string; name: string } | null | undefined
) {
  if (!user) return false;
  if (order.driverId) return order.driverId === user.id;
  return !!order.driverName && order.driverName.toLowerCase() === user.name.toLowerCase();
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
