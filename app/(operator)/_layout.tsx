import { Redirect, Tabs } from "expo-router";
import React from "react";
import Colors from "@/constants/colors";
import { SkeletonScreen } from "@/components/motion/Skeleton";
import { SlidingTabBar, TAB_BAR_OPTIONS, TabIcon } from "@/components/ui/TabBar";
import { useAuth } from "@/context/AuthContext";

const ROLE_ACCENT = Colors.operator;

export default function OperatorTabLayout() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <SkeletonScreen />;
  }

  if (!user || user.role !== "operator") return <Redirect href="/login" />;

  return (
    <Tabs
      screenOptions={TAB_BAR_OPTIONS}
      tabBar={(props) => <SlidingTabBar {...props} tint={Colors.operator + "1F"} />}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Orders",
          tabBarIcon: ({ focused }) => (
            <TabIcon name="list" focused={focused} accent={ROLE_ACCENT} tint={ROLE_ACCENT + "1F"} />
          ),
        }}
      />
      <Tabs.Screen
        name="inventory"
        options={{
          title: "Inventory",
          tabBarIcon: ({ focused }) => (
            <TabIcon name="package" focused={focused} accent={ROLE_ACCENT} tint={ROLE_ACCENT + "1F"} />
          ),
        }}
      />
      <Tabs.Screen
        name="bills"
        options={{
          title: "Bills",
          tabBarIcon: ({ focused }) => (
            <TabIcon name="file-text" focused={focused} accent={ROLE_ACCENT} tint={ROLE_ACCENT + "1F"} />
          ),
        }}
      />
      <Tabs.Screen
        name="customers"
        options={{
          title: "Customers",
          tabBarIcon: ({ focused }) => (
            <TabIcon name="users" focused={focused} accent={ROLE_ACCENT} tint={ROLE_ACCENT + "1F"} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ focused }) => (
            <TabIcon name="user" focused={focused} accent={ROLE_ACCENT} tint={ROLE_ACCENT + "1F"} />
          ),
        }}
      />
    </Tabs>
  );
}
