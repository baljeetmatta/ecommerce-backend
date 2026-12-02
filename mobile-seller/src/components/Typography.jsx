import { createContext, useContext } from "react";
import { StyleSheet, Text as NativeText, TextInput as NativeTextInput } from "react-native";

export const TypographyReady = createContext(false);
const InheritedWeight = createContext(400);

function resolveWeight(value, inheritedWeight) {
  if (value === "normal") return 400;
  if (value === "bold") return 700;
  if (value == null || !Number.isFinite(Number(value))) return inheritedWeight;
  return Math.min(900, Math.max(400, Math.round(Number(value) / 100) * 100));
}

function useTypographyStyle(style) {
  const ready = useContext(TypographyReady);
  const inheritedWeight = useContext(InheritedWeight);
  const flattened = StyleSheet.flatten(style);
  const weight = resolveWeight(flattened?.fontWeight, inheritedWeight);

  // Each bundled face has its own family name so native and web use the same weight.
  const interStyle = ready && !flattened?.fontFamily
    ? [style, { fontFamily: `Inter-${weight}`, fontWeight: "normal" }]
    : style;
  return { style: interStyle, weight };
}

export function Text({ style, children, ...props }) {
  const typography = useTypographyStyle(style);
  return (
    <InheritedWeight.Provider value={typography.weight}>
      <NativeText {...props} style={typography.style}>{children}</NativeText>
    </InheritedWeight.Provider>
  );
}

export function TextInput({ style, ...props }) {
  const typography = useTypographyStyle(style);
  return <NativeTextInput {...props} style={typography.style} />;
}
