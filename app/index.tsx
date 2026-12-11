import { Redirect } from "expo-router";
import { useAuth } from "@/context/AuthContext";
import { SkeletonScreen } from "@/components/motion/Skeleton";

export default function IndexScreen() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <SkeletonScreen />;
  }

  if (!user) return <Redirect href="/login" />;
  if (user.role === "admin") return <Redirect href="/(admin)" />;
  if (user.role === "operator") return <Redirect href="/(operator)" />;
  if (user.role === "delivery") return <Redirect href="/(delivery)" />;
  return <Redirect href="/(tabs)" />;
}
