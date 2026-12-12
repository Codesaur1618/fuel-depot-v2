import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React from "react";
import { Alert, Linking, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { InfoRow, ListRow, Section, TopBar, list } from "@/components/ui/List";
import Colors from "@/constants/colors";
import { COMPANY_ADDRESS, COMPANY_PHONE } from "@/constants/jamaica";
import { Fonts, litres } from "@/constants/type";
import { orderAssignedTo, useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";

export default function DriverProfileScreen() {
  const { user, logout } = useAuth();
  const { allOrders } = useApp();

  const delivered = allOrders.filter((o) => orderAssignedTo(o, user) && o.status === "delivered");
  const monthKey = new Date().toISOString().slice(0, 7);
  const thisMonth = delivered.filter((o) => (o.deliveredAt ?? "").startsWith(monthKey));
  const sum = (list: typeof delivered) => list.reduce((s, o) => s + (o.litresDelivered ?? o.quantity), 0);

  const handleLogout = async () => {
    if (Platform.OS === "web") {
      await logout();
      router.replace("/login");
      return;
    }
    Alert.alert("Sign out", "Are you sure?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: async () => {
          await logout();
          router.replace("/login");
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <TopBar title="Profile" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Section style={{ marginTop: 4 }}>
          <ListRow first>
            <View style={list.rowBody}>
              <Text style={styles.name}>{user?.name}</Text>
              <Text style={list.rowSub}>
                Driver{user?.accountNumber ? ` · ${user.accountNumber}` : ""}
              </Text>
            </View>
          </ListRow>
          <InfoRow label="Phone" value={user?.phone || "Not set"} />
          <InfoRow label="Email" value={user?.email || ""} />
        </Section>

        <Section title="This month">
          <InfoRow first label="Drops" value={litres(thisMonth.length)} />
          <InfoRow label="Litres" value={`${litres(sum(thisMonth))} L`} />
        </Section>
        <Text style={list.footnote}>
          All time: {litres(delivered.length)} drops, {litres(sum(delivered))} L
        </Text>

        <Section title="The depot">
          <ListRow first>
            <Feather name="map-pin" size={18} color={Colors.textMuted} />
            <Text style={[list.rowTitle, list.rowBody]}>{COMPANY_ADDRESS}</Text>
          </ListRow>
          <ListRow onPress={() => Linking.openURL(`tel:${COMPANY_PHONE.replace(/[^0-9+]/g, "")}`)} label="Call the depot">
            <Feather name="phone" size={18} color={Colors.primary} />
            <Text style={[list.rowTitle, list.rowBody, { color: Colors.primary }]}>Call the depot</Text>
            <Text style={list.rowSub}>{COMPANY_PHONE}</Text>
          </ListRow>
        </Section>

        <Section style={{ marginTop: 28 }}>
          <ListRow first onPress={handleLogout} label="Sign out">
            <Text style={[list.rowTitle, list.rowBody, { color: Colors.error, textAlign: "center" }]}>Sign out</Text>
          </ListRow>
        </Section>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 120 },
  name: { fontSize: 18, fontFamily: Fonts.semibold, color: Colors.text },
});
