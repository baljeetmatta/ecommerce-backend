import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import { orderPaymentMode } from "@/lib/business.mjs";
import { colors } from "@/theme";

function Tag({ icon, tone, children }) {
  return (
    <View style={[styles.tag, { backgroundColor: tone.surface }]}>
      <Ionicons name={icon} size={14} color={tone.ink} />
      <Text style={[styles.label, { color: tone.ink }]}>{children}</Text>
    </View>
  );
}

export default function OrderIdentity({ order, date }) {
  const cod = orderPaymentMode(order) === "COD";
  const customer = order.customer?.name || order.address?.name;
  return (
    <View style={styles.identity}>
      <View style={styles.heading}>
        {!!order.orderNumber && <Text style={styles.number}>{order.orderNumber}</Text>}
        {!!date && <Text style={styles.date}>{date}</Text>}
      </View>
      <View style={styles.tags}>
        <Tag icon={cod ? "cash-outline" : "card-outline"} tone={cod ? tones.cash : tones.online}>
          {cod ? "Cash on delivery (COD)" : "Online / Prepaid"}
        </Tag>
        {!!customer && <Tag icon="person-outline" tone={tones.customer}>{customer}</Tag>}
        {!!order.invoiceNumber && <Tag icon="document-text-outline" tone={tones.invoice}>Invoice {order.invoiceNumber}</Tag>}
      </View>
    </View>
  );
}

const tones = {
  cash: { ink: "#864100", surface: "#ffedcc" },
  online: { ink: "#056649", surface: "#dcf6ea" },
  customer: { ink: "#194e9d", surface: "#e5f0ff" },
  invoice: { ink: "#60278d", surface: "#f1e5fc" },
};

const styles = StyleSheet.create({
  identity: { gap: 9 },
  heading: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 7 },
  number: { color: "#5323a6", fontSize: 17, fontWeight: "900" },
  date: { color: colors.muted, fontSize: 12, fontWeight: "600" },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  tag: { maxWidth: "100%", flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 9, paddingHorizontal: 8, paddingVertical: 5 },
  label: { flexShrink: 1, fontWeight: "800", fontSize: 12 },
});
