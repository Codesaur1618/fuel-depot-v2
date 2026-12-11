import { Redirect, Tabs } from "expo-router";
import React from "react";
import Colors from "@/constants/colors";
import { SkeletonScreen } from "@/components/motion/Skeleton";
import { SlidingTabBar, TAB_BAR_OPTIONS, TabIcon } from "@/components/ui/TabBar";
import { useAuth } from "@/context/AuthContext";

const ROLE_ACCENT = Colors.driver;

export default function DeliveryTabLayout() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <SkeletonScreen />;
  }

  if (!user || user.role !== "delivery") return <Redirect href="/login" />;

  return (
    <Tabs screenOptions={TAB_BAR_OPTIONS} tabBar={(props) => <SlidingTabBar {...props} tint={Colors.driver + "1F"} />}>
      <Tabs.Screen
        name="index"
        options={{
          title: "Deliveries",
          tabBarIcon: ({ focused }) => (
            <TabIcon name="truck" focused={focused} accent={ROLE_ACCENT} tint={ROLE_ACCENT + "1F"} />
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
