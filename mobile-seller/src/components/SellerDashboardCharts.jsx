import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import Svg, { Circle, Defs, LinearGradient, Path, Polygon, Polyline, Stop } from "react-native-svg";
import { colors } from "@/theme";

const chartWidth = 720;
const baseline = 150;
const ringRadius = 48;
const circumference = 2 * Math.PI * ringRadius;

export function SellerSalesChart({ points, accessibilityLabel }) {
  const max = Math.max(1, ...points.map(point => Number(point.sales) || 0));
  const coordinates = points.map((point, index) => {
    const x = points.length === 1 ? chartWidth / 2 : chartWidth * index / (points.length - 1);
    const y = baseline - (Number(point.sales) || 0) / max * 124;
    return [x, y];
  });
  const line = coordinates.join(" ");

  return <View accessible accessibilityLabel={accessibilityLabel}>
    <Svg width="100%" height={170} viewBox={`0 0 ${chartWidth} 170`} preserveAspectRatio="none">
      <Defs>
        <LinearGradient id="sellerSalesFill" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor="#6727e8" stopOpacity={0.28} />
          <Stop offset="100%" stopColor="#6727e8" stopOpacity={0.02} />
        </LinearGradient>
      </Defs>
      <Path d="M0 25H720 M0 65H720 M0 105H720 M0 150H720" stroke={colors.line} />
      {coordinates.length > 1 && <>
        <Polygon points={`0,${baseline} ${line} ${chartWidth},${baseline}`} fill="url(#sellerSalesFill)" />
        <Polyline points={line} fill="none" stroke="#6825e4" strokeWidth={3} />
      </>}
      {coordinates.length === 1 && <Circle cx={chartWidth / 2} cy={coordinates[0][1]} r={4} fill="#6825e4" />}
    </Svg>
  </View>;
}

export function SellerOrderChart({ rows, total, onNavigate }) {
  const count = rows.reduce((sum, [, value]) => sum + value, 0);
  let offset = 0;
  return <View style={styles.orderChart}>
    <View accessible accessibilityLabel={`${total} total orders`} style={styles.ring}>
      <Svg width={118} height={118} viewBox="0 0 118 118">
        <Circle cx={59} cy={59} r={ringRadius} stroke={colors.line} strokeWidth={18} fill="none" />
        {rows.filter(([, value]) => value > 0).map(([label, value, color]) => {
          const length = value / count * circumference;
          const start = offset;
          offset += length;
          return <Circle key={label} cx={59} cy={59} r={ringRadius} stroke={color} strokeWidth={18}
            fill="none" strokeDasharray={[length, circumference]} strokeDashoffset={-start} rotation={-90} originX={59} originY={59} />;
        })}
      </Svg>
      <View pointerEvents="none" style={styles.ringLabel}>
        <Text style={styles.total}>{total}</Text>
        <Text style={styles.label}>Total</Text>
      </View>
    </View>
    {rows.map(([label, value, color, target, params]) => <Pressable key={label} accessibilityRole="button"
      accessibilityLabel={`View ${label.toLowerCase()} orders, ${value}`} onPress={() => onNavigate(target, params)} style={styles.row}>
      <View style={[styles.dot, {backgroundColor: color}]} />
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.count}>{value}</Text>
    </Pressable>)}
  </View>;
}

const styles = StyleSheet.create({
  orderChart: {gap: 2},
  ring: {alignSelf: "center", marginVertical: 8},
  ringLabel: {position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center"},
  total: {color: colors.ink, fontSize: 20, fontWeight: "800"},
  label: {color: colors.muted, fontSize: 11},
  row: {minHeight: 44, paddingHorizontal: 4, flexDirection: "row", alignItems: "center", gap: 8},
  dot: {width: 8, height: 8, borderRadius: 4},
  rowLabel: {flex: 1, color: colors.navInk},
  count: {color: colors.ink, fontWeight: "800"},
});
