import { Platform } from "react-native";
import { createContext, useContext } from "react";

export const colors = {
  primary: "#6226cf",
  button: "#6025cb",
  buttonGradient: "#4f1caf, #7132d6",
  primaryDark: "#471798",
  primarySoft: "#eee6ff",
  navSelected: "#5826c2",
  header: "#fcfaff",
  headerText: "#171b31",
  onPrimaryMuted: "#eee3ff",
  accent: "#b06c16",
  ink: "#171b31",
  muted: "#656a7d",
  navInk: "#555c72",
  navIcon: "#737a91",
  line: "#e6def4",
  surface: "#ffffff",
  fieldBorder: "#e6e8f0",
  imageSurface: "#f3f3f7",
  canvas: "#f7f4ff",
  danger: "#b43f38",
  success: "#217a4a",
  successSoft: "#e9f7ee",
  dangerSoft: "#fff0ef",
  pending: "#80580c",
  pendingSoft: "#fff5d9",
};

export const portalPanel = {
  backgroundColor: colors.surface,
  borderWidth: 1,
  borderColor: colors.line,
  borderRadius: 15,
};

export const resellerColors = {
  ...colors,
  primary: "#08766f",
  button: "#08766f",
  buttonGradient: "#07534e, #08786b",
  primaryDark: "#07534e",
  primarySoft: "#daf5ed",
  navSelected: "#08766f",
  header: "#08766f",
  headerText: "#ffffff",
  onPrimaryMuted: "#d4fff3",
  canvas: "#f0faf7",
};

export const accessColors = {
  seller: { deep: "#31106a", gradient: "#291052, #4e188d 55%, #7c2eb0", ink: "#5925ad", tint: "#eee4ff", border: "#e0cdf9" },
  reseller: { deep: "#054a4b", gradient: "#053d46, #07615b 55%, #168579", ink: "#07695e", tint: "#dcf7ee", border: "#bfeadd" },
};

export const dashboardTones = {
  blue: { ink: "#1747a2", accent: "#3266dc", tint: "#e9f0ff", border: "#cfddff" },
  emerald: { ink: "#0c684a", accent: "#168d68", tint: "#e4f8ee", border: "#c3ecda" },
  violet: { ink: "#5525a5", accent: "#7134cf", tint: "#f0e8ff", border: "#e4d3ff" },
  teal: { ink: "#075b69", accent: "#087e8e", tint: "#e0f7fa", border: "#bcebf0" },
  amber: { ink: "#854712", accent: "#b86715", tint: "#fff3df", border: "#f4ddba" },
  red: { ink: "#a52b36", tint: "#ffe8e9" },
  rose: { ink: "#9a3155", accent: "#bf426d", tint: "#fdeaf1", border: "#f5cfdf" },
};

export const taskTones = {
  violet: { color: "#55249b", backgroundColor: "#eee5ff" },
  blue: { color: "#244d93", backgroundColor: "#eaf2ff" },
  amber: { color: "#754309", backgroundColor: "#fff2d7" },
  rose: { color: "#922850", backgroundColor: "#fce8f1" },
};

export const PartnerTheme = createContext(colors);
export const usePartnerTheme = () => useContext(PartnerTheme);
export const radius = { sm: 10, md: 16, lg: 24 };

export const sellerGradient = stops => {
  const backgroundImage = `linear-gradient(100deg, ${stops})`;
  return Platform.OS === "web" ? { backgroundImage } : { experimental_backgroundImage: backgroundImage };
};
