import React from "react";
import { KeyboardAvoidingView, Modal, ModalProps, Platform } from "react-native";

/**
 * Drop-in for <Modal> whose bottom sheet rises above the phone keyboard,
 * so fields like "Litres delivered" or "Driver phone" stay visible while typing.
 */
export function KeyboardSafeModal({ children, ...props }: ModalProps) {
  return (
    <Modal statusBarTranslucent {...props}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        {children}
      </KeyboardAvoidingView>
    </Modal>
  );
}
