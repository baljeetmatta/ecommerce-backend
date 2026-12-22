import { Ionicons } from "@expo/vector-icons";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { Text } from "@/components/Typography";
import { Field, SelectChips } from "@/components/Ui";
import { formatMoney } from "@/lib/api";
import { colors } from "@/theme";

const fields = [
  ["productCost", "Product cost"], ["shippingCharges", "Forward shipping / invoice"],
  ["packaging", "Packaging"], ["returnRto", "Return / RTO reserve"], ["cod", "COD expense"],
  ["marketing", "Marketing"], ["otherCharges", "Other expenses"], ["targetProfit", "Target profit"],
];

const tones = {
  cost: { ink: "#194e9d", surface: "#e5efff" },
  selling: { ink: "#087443", surface: "#eafaf2" },
  calculated: { ink: "#4c368d", surface: "#f1ecff" },
  fee: { ink: "#854708", surface: "#fff0d8" },
  debit: { ink: colors.danger, surface: colors.dangerSoft },
  target: { ink: "#175f57", surface: "#def5ee" },
};

const percent = fraction => `${(fraction * 100).toFixed(2)}%`;

export default function ProductProfitCalculator({ costs, updateCost, profit, platformRate, gatewayRate, gstRate, gstEnabled, onClose }) {
  const { width, fontScale } = useWindowDimensions();
  const compact = width < 340 || fontScale >= 1.4;
  const rates = [
    ["Platform fee", platformRate, "fee", "storefront-outline"],
    ["Payment gateway fee", gatewayRate, "cost", "card-outline"],
    ...(gstEnabled ? [["Product GST", gstRate, "calculated", "receipt-outline"]] : []),
  ];
  const results = [
    ["Product Cost", formatMoney(profit.productCost), "cost"],
    ["Shipping Cost", formatMoney(profit.shippingCost), "calculated"],
    ["GST on Shipping @18%", formatMoney(profit.shippingGst), "calculated"],
    ["Packaging", formatMoney(profit.packaging), "cost"],
    ["Return / RTO", formatMoney(profit.returnRto), "debit"],
    ["COD Expense", formatMoney(profit.cod), "fee"],
    ["Other Expenses", formatMoney(profit.otherExpenses), "fee"],
    ["Marketing", formatMoney(profit.marketing), "cost"],
    [`Product GST @${gstRate}%`, formatMoney(profit.productGst), "calculated"],
    [`Platform Commission ${platformRate}%`, formatMoney(profit.platformCommission), "calculated"],
    ["GST on Platform Commission @18%", formatMoney(profit.platformCommissionGst), "calculated"],
    [`Payment Gateway ${gatewayRate}%`, formatMoney(profit.paymentGatewayFee), "calculated"],
    ...(profit.paymentGatewayGst > 0 ? [["GST on Payment Gateway @18%", formatMoney(profit.paymentGatewayGst), "calculated"]] : []),
    ["Total Percentage Charges", percent(profit.totalPercentageRate), "calculated"],
    ["Amount Retained After % Charges", percent(profit.availablePercentage), "calculated"],
    ["Total Cost/Deductions", formatMoney(profit.totalDeductions), "calculated", "remove-circle-outline", "debit"],
    ["Target Profit", formatMoney(profit.desiredProfit), "target"],
    ["Exact Calculated Price", formatMoney(profit.exactSellingPrice), "calculated", "calculator-outline", "cost"],
    ["Selling Price", formatMoney(profit.requiredSellingPrice), "calculated", "pricetag-outline", "selling", "selling"],
    ["Net Settlement", formatMoney(profit.sellerSettlement), "calculated", "wallet-outline", "cost", "cost"],
    ["Net Profit", formatMoney(profit.netProfit), "calculated", "trending-up-outline", profit.netProfit < 0 ? "debit" : "target"],
  ];

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} />
        <View style={styles.dialog} accessibilityViewIsModal>
          <View style={styles.header}>
            <View style={styles.heading}>
              <Text style={styles.title} accessibilityRole="header">Profit calculator</Text>
              <Text style={styles.muted}>Estimate your earnings before submitting this product.</Text>
            </View>
            <Pressable style={styles.close} accessibilityRole="button" accessibilityLabel="Close profit calculator" onPress={onClose}>
              <Ionicons name="close" size={22} color={colors.ink} />
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <View style={styles.grid}>
              {fields.map(([key, label]) => <Field key={key} style={compact ? styles.full : styles.cell}
                label={`${label} (₹)`} keyboardType="decimal-pad" value={String(costs[key] ?? "")}
                onChangeText={value => updateCost(key, value)} />)}
            </View>
            <SelectChips label="Shiprocket invoice GST" wrap value={costs.shippingAmountIncludesGst !== false}
              options={[[true, "Invoice amount includes GST"], [false, "GST is extra on invoice"]]}
              onChange={value => updateCost("shippingAmountIncludesGst", value)} />
            <View style={styles.grid}>
              {rates.map(([label, value, tone, icon]) => {
                const { ink, surface } = tones[tone];
                return (
                  <View key={label} style={[compact ? styles.full : styles.cell, styles.result, { backgroundColor: surface, borderLeftColor: ink }]}>
                    <Ionicons name={icon} size={19} color={ink} />
                    <Text style={[styles.resultLabel, { color: ink }]}>{label}</Text>
                    <Text style={[styles.resultValue, { color: ink }]}>{value}%</Text>
                  </View>
                );
              })}
            </View>
            <View style={styles.summary}>
              <Text style={styles.sectionTitle} accessibilityRole="header">Profit breakdown</Text>
              <View style={styles.grid}>
                {results.map(([label, value, tone, icon = "calculator-outline", accent = tone, cardTone = tone]) => {
                  const { ink, surface } = tones[cardTone];
                  return (
                    <View key={label} style={[compact ? styles.full : styles.cell, styles.result, { backgroundColor: surface, borderLeftColor: ink }]}>
                      {tone === "calculated" && <View style={styles.calculatedHeading}>
                        <Ionicons name={icon} size={16} color={tones[accent].ink} />
                        <Text style={[styles.calculatedLabel, { color: ink }]}>Auto-calculated</Text>
                      </View>}
                      <Text style={[styles.resultLabel, { color: ink }]}>{label}</Text>
                      <Text style={[styles.resultValue, { color: ink }]}>{value}</Text>
                    </View>
                  );
                })}
              </View>
              <Text style={styles.muted}>The suggested selling price divides direct expenses plus target profit by the percentage retained after GST, commission and gateway fees, then rounds up to the next rupee.</Text>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "#0008", padding: 16, justifyContent: "center", alignItems: "center" },
  dialog: { width: "100%", maxWidth: 720, maxHeight: "95%", backgroundColor: colors.surface, borderRadius: 16, overflow: "hidden" },
  header: { flexDirection: "row", gap: 12, padding: 16, borderBottomWidth: 1, borderBottomColor: "#bde7cc", backgroundColor: "#effbf3" },
  heading: { flex: 1, gap: 4 },
  title: { fontSize: 21, fontWeight: "900", color: "#145233" },
  close: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 22, backgroundColor: colors.surface },
  content: { padding: 14, gap: 14 },
  muted: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10 },
  cell: { width: "48%" },
  full: { width: "100%" },
  summary: { padding: 10, gap: 10, borderRadius: 12, backgroundColor: "#f5f8f6" },
  sectionTitle: { fontSize: 16, fontWeight: "900", color: colors.ink },
  result: { padding: 10, gap: 6, borderRadius: 9, borderLeftWidth: 3 },
  calculatedHeading: { flexDirection: "row", alignItems: "center", gap: 5 },
  calculatedLabel: { fontSize: 11, fontWeight: "800", flexShrink: 1 },
  resultLabel: { fontSize: 12, fontWeight: "700" },
  resultValue: { fontSize: 18, fontWeight: "900" },
});
