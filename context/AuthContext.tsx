import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useState } from "react";

import type { FuelType } from "@/constants/delivery";

export type UserRole = "admin" | "operator" | "delivery" | "customer";

export interface AuthUser {
  id: string;
  role: UserRole;
  name: string;
  company: string;
  phone: string;
  email: string;
  address: string;
  accountNumber: string;
  passwordHash: string;
  createdAt?: string;
  active?: boolean;
  deliveryLocation?: DeliveryLocation;
  buyerPreferences?: BuyerPreferences;
}

export interface DeliveryLocation {
  address: string;
  label?: string;
  lat?: number;
  lng?: number;
}

export interface BuyerPreferences {
  preferredFuel?: FuelType;
  preferredQuantity?: number;
  preferredDeliveryTime?: string;
  notes?: string;
}

export interface CustomerFormData {
  name: string;
  company: string;
  phone: string;
  email: string;
  address: string;
  password: string;
  role?: UserRole;
}

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; role?: UserRole; error?: string }>;
  register: (data: CustomerFormData) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  updateCurrentUser: (data: Partial<AuthUser>) => Promise<void>;
  allUsers: AuthUser[];
  adminCreateUser: (data: CustomerFormData) => Promise<{ success: boolean; error?: string }>;
  adminUpdateUser: (id: string, data: Partial<AuthUser> & { newPassword?: string }) => Promise<{ success: boolean; error?: string }>;
  adminDeleteUser: (id: string) => Promise<void>;
  adminResetPassword: (id: string, newPassword: string) => Promise<{ success: boolean; error?: string }>;
  // Legacy compat
  allCustomers: AuthUser[];
  adminCreateCustomer: (data: CustomerFormData) => Promise<{ success: boolean; error?: string }>;
  adminUpdateCustomer: (id: string, data: Partial<AuthUser> & { newPassword?: string }) => Promise<{ success: boolean; error?: string }>;
  adminDeleteCustomer: (id: string) => Promise<void>;
}

const ADMIN_ACCOUNT: AuthUser = {
  id: "admin-001",
  role: "admin",
  name: "Devon Wright",
  company: "The Fuel Depot Ltd",
  phone: "+1 876 555 0000",
  email: "admin@fueldepot.com",
  address: "10 Argyle Road, Kingston, Jamaica",
  accountNumber: "FD-ADMIN",
  passwordHash: "admin123",
  active: true,
};

const SAMPLE_USERS: AuthUser[] = [
  // Customers
  {
    id: "cust-001",
    role: "customer",
    name: "John Smith",
    company: "AGIC Ocho Rios",
    phone: "+1 876 555 0100",
    email: "john@agic.com",
    address: "Ocho Rios, St. Ann, Jamaica",
    accountNumber: "FD-2024-001",
    passwordHash: "password123",
    createdAt: "2024-01-15T09:00:00Z",
    active: true,
  },
  {
    id: "cust-002",
    role: "customer",
    name: "Maria Brown",
    company: "Kingston Transport Co.",
    phone: "+1 876 555 0200",
    email: "maria@kingstontransport.com",
    address: "Kingston, Jamaica",
    accountNumber: "FD-2024-002",
    passwordHash: "password123",
    createdAt: "2024-02-10T10:00:00Z",
    active: true,
  },
  // Operators
  {
    id: "ops-001",
    role: "operator",
    name: "Sarah Clarke",
    company: "The Fuel Depot Ltd",
    phone: "+1 876 555 0300",
    email: "ops@fueldepot.com",
    address: "Kingston, Jamaica",
    accountNumber: "FD-OPS-001",
    passwordHash: "password123",
    createdAt: "2024-03-01T09:00:00Z",
    active: true,
  },
  // Delivery persons
  {
    id: "driver-001",
    role: "delivery",
    name: "Reid Thompson",
    company: "The Fuel Depot Ltd",
    phone: "+1 876 555 0199",
    email: "reid@fueldepot.com",
    address: "Kingston, Jamaica",
    accountNumber: "FD-DRV-001",
    passwordHash: "password123",
    createdAt: "2024-03-01T09:00:00Z",
    active: true,
  },
  {
    id: "driver-002",
    role: "delivery",
    name: "Marcus Brown",
    company: "The Fuel Depot Ltd",
    phone: "+1 876 555 0211",
    email: "marcus@fueldepot.com",
    address: "Spanish Town, Jamaica",
    accountNumber: "FD-DRV-002",
    passwordHash: "password123",
    createdAt: "2024-03-15T09:00:00Z",
    active: true,
  },
];

const AuthContext = createContext<AuthContextValue | null>(null);

function generateAccountNumber(role: UserRole): string {
  const year = new Date().getFullYear();
  const num = Math.floor(Math.random() * 900) + 100;
  if (role === "operator") return `FD-OPS-${num}`;
  if (role === "delivery") return `FD-DRV-${num}`;
  return `FD-${year}-${num}`;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [allUsers, setAllUsers] = useState<AuthUser[]>(SAMPLE_USERS);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => { loadSession(); }, []);

  const loadSession = async () => {
    try {
      const [sessionJson, usersJson] = await Promise.all([
        AsyncStorage.getItem("auth_session"),
        AsyncStorage.getItem("all_users_v1"),
      ]);
      if (sessionJson) setUser(JSON.parse(sessionJson));
      if (usersJson) setAllUsers(JSON.parse(usersJson));
    } catch {
      // use defaults
    } finally {
      setIsLoading(false);
    }
  };

  const saveUsers = async (users: AuthUser[]) => {
    await AsyncStorage.setItem("all_users_v1", JSON.stringify(users));
    setAllUsers(users);
  };

  const login = async (
    email: string,
    password: string
  ): Promise<{ success: boolean; role?: UserRole; error?: string }> => {
    const normalizedEmail = email.trim().toLowerCase();

    if (
      normalizedEmail === ADMIN_ACCOUNT.email.toLowerCase() &&
      password === ADMIN_ACCOUNT.passwordHash
    ) {
      await AsyncStorage.setItem("auth_session", JSON.stringify(ADMIN_ACCOUNT));
      setUser(ADMIN_ACCOUNT);
      return { success: true, role: "admin" };
    }

    const found = allUsers.find(
      (u) => u.email.toLowerCase() === normalizedEmail && u.passwordHash === password && u.active !== false
    );

    if (found) {
      await AsyncStorage.setItem("auth_session", JSON.stringify(found));
      setUser(found);
      return { success: true, role: found.role };
    }

    return { success: false, error: "Invalid email or password" };
  };

  const emailExists = (email: string, excludeId?: string) => {
    const lower = email.toLowerCase();
    if (ADMIN_ACCOUNT.email.toLowerCase() === lower) return true;
    return allUsers.some((u) => u.email.toLowerCase() === lower && u.id !== excludeId);
  };

  const register = async (data: CustomerFormData): Promise<{ success: boolean; error?: string }> => {
    const normalizedEmail = data.email.trim().toLowerCase();
    if (emailExists(normalizedEmail)) return { success: false, error: "An account with this email already exists" };
    if (data.password.length < 6) return { success: false, error: "Password must be at least 6 characters" };

    const newUser: AuthUser = {
      id: "cust-" + Date.now().toString(),
      role: "customer",
      name: data.name.trim(),
      company: data.company.trim(),
      phone: data.phone.trim(),
      email: normalizedEmail,
      address: data.address.trim(),
      accountNumber: generateAccountNumber("customer"),
      passwordHash: data.password,
      createdAt: new Date().toISOString(),
      active: true,
    };

    const updated = [...allUsers, newUser];
    await saveUsers(updated);
    await AsyncStorage.setItem("auth_session", JSON.stringify(newUser));
    setUser(newUser);
    return { success: true };
  };

  const adminCreateUser = async (data: CustomerFormData): Promise<{ success: boolean; error?: string }> => {
    const normalizedEmail = data.email.trim().toLowerCase();
    if (!normalizedEmail || !data.name.trim()) return { success: false, error: "Name and email are required" };
    if (emailExists(normalizedEmail)) return { success: false, error: "An account with this email already exists" };
    if (data.password && data.password.length < 6) return { success: false, error: "Password must be at least 6 characters" };

    const role = data.role || "customer";
    const prefix = role === "operator" ? "ops-" : role === "delivery" ? "driver-" : "cust-";
    const newUser: AuthUser = {
      id: prefix + Date.now().toString(),
      role,
      name: data.name.trim(),
      company: data.company.trim(),
      phone: data.phone.trim(),
      email: normalizedEmail,
      address: data.address.trim(),
      accountNumber: generateAccountNumber(role),
      passwordHash: data.password || "password123",
      createdAt: new Date().toISOString(),
      active: true,
    };

    await saveUsers([...allUsers, newUser]);
    return { success: true };
  };

  const adminUpdateUser = async (
    id: string,
    data: Partial<AuthUser> & { newPassword?: string }
  ): Promise<{ success: boolean; error?: string }> => {
    if (data.email && emailExists(data.email, id)) return { success: false, error: "Email is already in use" };
    if (data.newPassword && data.newPassword.length < 6) return { success: false, error: "Password must be at least 6 characters" };

    const updated = allUsers.map((u) => {
      if (u.id !== id) return u;
      const next = { ...u, ...data };
      if (data.newPassword) next.passwordHash = data.newPassword;
      delete (next as any).newPassword;
      return next;
    });

    await saveUsers(updated);

    if (user && user.id === id) {
      const refreshed = updated.find((u) => u.id === id);
      if (refreshed) { await AsyncStorage.setItem("auth_session", JSON.stringify(refreshed)); setUser(refreshed); }
    }

    return { success: true };
  };

  const adminDeleteUser = async (id: string) => {
    await saveUsers(allUsers.filter((u) => u.id !== id));
  };

  const adminResetPassword = async (id: string, newPassword: string): Promise<{ success: boolean; error?: string }> => {
    if (newPassword.length < 6) return { success: false, error: "Password must be at least 6 characters" };
    return adminUpdateUser(id, { newPassword });
  };

  const logout = async () => {
    await AsyncStorage.removeItem("auth_session");
    setUser(null);
  };

  const updateCurrentUser = async (data: Partial<AuthUser>) => {
    if (!user) return;
    const updated = { ...user, ...data };
    await AsyncStorage.setItem("auth_session", JSON.stringify(updated));
    setUser(updated);
    if (user.role !== "admin") {
      const updatedUsers = allUsers.map((u) => (u.id === user.id ? updated : u));
      await saveUsers(updatedUsers);
    }
  };

  const allCustomers = allUsers.filter((u) => u.role === "customer");

  return (
    <AuthContext.Provider
      value={{
        user, isLoading, login, register, logout, updateCurrentUser,
        allUsers,
        adminCreateUser, adminUpdateUser, adminDeleteUser, adminResetPassword,
        // Legacy compat
        allCustomers,
        adminCreateCustomer: adminCreateUser,
        adminUpdateCustomer: adminUpdateUser,
        adminDeleteCustomer: adminDeleteUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
