import React from "react";
import { Image, StyleProp, View, ViewStyle } from "react-native";
import { COMPANY_LEGAL_NAME } from "@/constants/jamaica";

const MARK = require("@/assets/images/logo-icon.png");
const WORDMARK = require("@/assets/images/logo-wordmark.png");
/** Height divided by width of logo-wordmark.png (1080 x 312) */
const WORDMARK_RATIO = 312 / 1080;

export type BrandLogoVariant = "mark" | "wordmark";

/**
 * mark: the pump-nozzle icon for small spots.
 * wordmark: the full FUEL DEPOT logo, drawn straight on the light ground.
 */
export function BrandLogo({
  width = 240,
  variant = "mark",
  style,
}: {
  width?: number;
  variant?: BrandLogoVariant;
  style?: StyleProp<ViewStyle>;
}) {
  const source = variant === "mark" ? MARK : WORDMARK;
  const height = variant === "mark" ? width : Math.round(width * WORDMARK_RATIO);
  return (
    <View style={[{ width, height }, style]} accessibilityRole="image" accessibilityLabel={COMPANY_LEGAL_NAME}>
      <Image source={source} style={{ width, height }} resizeMode="contain" />
    </View>
  );
}
