import { View } from "react-native";
import { DataRow } from "@/components/Ui";
export default function SettingsScreen({ onNavigate }) { return <View style={{ gap: 13 }}>{[["bank", "Bank details"], ["kyc", "Identity verification"], ["address", "Address change"], ["password", "Change password"]].map(([key, title]) => <DataRow key={key} title={title} onPress={() => onNavigate(key)} />)}</View>; }
