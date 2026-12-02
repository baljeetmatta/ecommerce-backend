import { StyleSheet, Text, View } from 'react-native';
import { colors } from '@/theme';

const defaultLabels = ['UPI', 'Cards', 'COD'];
const brandColors: Record<string, string> = {
  visa: '#163687',
  mastercard: '#a13319',
  upi: '#08704d',
};

export function AcceptedPayments({
  methods = [],
  labels = defaultLabels,
}: {
  methods?: {type: string}[];
  labels?: string[];
}) {
  const acceptsOnline = methods.some(({type}) => type === 'razorpay' || type === 'payu');
  const acceptsCash = methods.some(({type}) => type === 'cod');
  const badges = [...new Set(labels.flatMap(value => {
    const label = value.trim();
    switch (label.toLowerCase()) {
      case 'cards': return acceptsOnline ? ['Visa', 'Mastercard'] : [];
      case 'visa':
      case 'mastercard':
      case 'upi': return acceptsOnline ? [label] : [];
      case 'cod':
      case 'cash on delivery': return acceptsCash ? ['COD'] : [];
      default: return label ? [label] : [];
    }
  }))];

  if (!badges.length) return null;

  return (
    <View style={s.section}>
      <Text accessibilityRole="header" style={s.heading}>We accept</Text>
      <View style={s.row}>
        {badges.map(label => (
          <View key={label} style={s.badge}>
            <Text
              accessibilityLabel={label === 'COD' ? 'Cash on delivery' : undefined}
              style={[s.label, {color: brandColors[label.toLowerCase()] || colors.primaryDark}, label.toLowerCase() === 'visa' && s.visa]}
            >
              {label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  section: {gap: 8},
  heading: {fontSize: 15, fontWeight: '700', color: colors.ink},
  row: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
  badge: {minWidth: 48, minHeight: 32, paddingHorizontal: 8, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 5},
  label: {fontSize: 12, fontWeight: '800'},
  visa: {fontStyle: 'italic', textTransform: 'uppercase'},
});
