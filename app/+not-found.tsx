import { Link, Stack } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { BrandLogo } from "@/components/BrandLogo";
import Colors from "@/constants/colors";
import { Fonts } from "@/constants/type";

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: "Page not found" }} />
      <View style={styles.container}>
        <BrandLogo width={64} variant="mark" />
        <Text style={styles.title}>This screen doesn&apos;t exist.</Text>

        <Link href="/" style={styles.link}>
          <Text style={styles.linkText}>Go to the home screen</Text>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    gap: 12,
    backgroundColor: Colors.background,
  },
  title: {
    fontSize: 20,
    fontFamily: Fonts.bold,
    color: Colors.text,
    textAlign: "center",
  },
  link: {
    marginTop: 8,
    paddingVertical: 15,
  },
  linkText: {
    fontSize: 16,
    fontFamily: Fonts.semibold,
    color: Colors.primary,
  },
});
