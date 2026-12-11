import { isLiquidGlassAvailable } from "expo-glass-effect";
import { Redirect, Tabs } from "expo-router";
import { Icon, Label, NativeTabs } from "expo-router/unstable-native-tabs";
import React from "react";
import Colors from "@/constants/colors";
import { SkeletonScreen } from "@/components/motion/Skeleton";
import { SlidingTabBar, TAB_BAR_OPTIONS, TabIcon } from "@/components/ui/TabBar";
import { useAuth } from "@/context/AuthContext";

function NativeTabLayout() {
  return (
    <NativeTabs tintColor={Colors.admin}>
      <NativeTabs.Trigger name="index">
        <Icon sf={{ default: "chart.bar", selected: "chart.bar.fill" }} />
        <Label>Overview</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="orders">
        <Icon sf={{ default: "list.bullet.clipboard", selected: "list.bullet.clipboard.fill" }} />
        <Label>Orders</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="inventory">
        <Icon sf={{ default: "shippingbox", selected: "shippingbox.fill" }} />
        <Label>Inventory</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="bills">
        <Icon sf={{ default: "doc.text", selected: "doc.text.fill" }} />
        <Label>Bills</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="customers">
        <Icon sf={{ default: "person.2", selected: "person.2.fill" }} />
        <Label>Clients</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <Icon sf={{ default: "gearshape", selected: "gearshape.fill" }} />
        <Label>Settings</Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

const ADMIN_TINT = Colors.admin + "1F";

function ClassicTabLayout() {
  return (
    <Tabs screenOptions={TAB_BAR_OPTIONS} tabBar={(props) => <SlidingTabBar {...props} tint={Colors.admin + "1F"} />}>
      <Tabs.Screen
        name="index"
        options={{
          title: "Overview",
          tabBarIcon: ({ focused }) => (
            <TabIcon name="bar-chart-2" focused={focused} accent={Colors.admin} tint={ADMIN_TINT} />
          ),
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: "Orders",
          tabBarIcon: ({ focused }) => (
            <TabIcon name="list" focused={focused} accent={Colors.admin} tint={ADMIN_TINT} />
          ),
        }}
      />
      <Tabs.Screen
        name="inventory"
        options={{
          title: "Inventory",
          tabBarIcon: ({ focused }) => (
            <TabIcon name="package" focused={focused} accent={Colors.admin} tint={ADMIN_TINT} />
          ),
        }}
      />
      <Tabs.Screen
        name="bills"
        options={{
          title: "Bills",
          tabBarIcon: ({ focused }) => (
            <TabIcon name="file-text" focused={focused} accent={Colors.admin} tint={ADMIN_TINT} />
          ),
        }}
      />
      <Tabs.Screen
        name="customers"
        options={{
          title: "Clients",
          tabBarIcon: ({ focused }) => (
            <TabIcon name="users" focused={focused} accent={Colors.admin} tint={ADMIN_TINT} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Settings",
          tabBarIcon: ({ focused }) => (
            <TabIcon name="settings" focused={focused} accent={Colors.admin} tint={ADMIN_TINT} />
          ),
        }}
      />
    </Tabs>
  );
}

export default function AdminTabLayout() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <SkeletonScreen />;
  }

  if (!user || user.role !== "admin") return <Redirect href="/login" />;

  if (isLiquidGlassAvailable()) return <NativeTabLayout />;
  return <ClassicTabLayout />;
}
