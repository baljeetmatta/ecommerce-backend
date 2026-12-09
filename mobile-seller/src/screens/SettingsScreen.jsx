import { View } from "react-native";
import { DataRow } from "@/components/Ui";
import { taskTones } from "@/theme";

const settings = [
  ["bank", "Bank details", "card-outline", taskTones.amber],
  ["kyc", "Identity verification", "shield-checkmark-outline", taskTones.violet],
  ["address", "Address change", "location-outline", taskTones.blue],
  ["password", "Change password", "key-outline", taskTones.rose],
];

export default function SettingsScreen({ onNavigate }) {
  return <View style={{ gap: 13 }}>
    {settings.map(([key, title, icon, tone]) => (
      <DataRow key={key} title={title} icon={icon} tone={tone} onPress={() => onNavigate(key)} />
    ))}
  </View>;
}
