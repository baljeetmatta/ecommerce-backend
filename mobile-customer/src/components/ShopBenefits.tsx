import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useShop } from '@/context/ShopContext';
import { colors } from '@/theme';

const benefits = [
  { title: 'Free Shipping', text: 'Free delivery for orders above your store threshold.', match: /shipping|delivery/i, icon: 'car-outline', background: '#f1eaff', border: '#e1d2ff', accent: '#854bd1' },
  { title: 'Secure Payments', text: 'Encrypted checkout for every order.', match: /payment|secure/i, icon: 'lock-closed-outline', background: '#e3f6fe', border: '#c6ecfa', accent: '#087c9f' },
  { title: 'Easy Returns', text: 'Simple exchanges and refunds with clear tracking.', match: /return|exchange|refund/i, icon: 'refresh-outline', background: '#fff4c8', border: '#f5e8a4', accent: '#986005' },
  { title: '24/7 Support', text: 'Fast help for product, delivery, and return questions.', match: /support|24\/7/i, icon: 'chatbubble-outline', background: '#ecfbf2', border: '#c9f0d7', accent: '#168047' },
] as const;

export function ShopBenefits({ inset = false }: { inset?: boolean }) {
  const { store } = useShop();
  const { width } = useWindowDimensions();
  const configured: { title?: string; text?: string }[] = Array.isArray(store.settings.benefitItems) ? store.settings.benefitItems : [];

  return <View style={[styles.section, inset && styles.inset]}>
    <View style={styles.heading}>
      <View style={styles.marker} />
      <Text accessibilityRole="header" style={styles.title}>Why shop with us</Text>
    </View>
    <View style={styles.grid}>
      {benefits.map(benefit => {
        const item = configured.find(item => benefit.match.test(item?.title || ''));
        return <View key={benefit.title} style={[styles.tile, {
          flexBasis: width >= 900 ? '22%' : '45%',
          backgroundColor: benefit.background,
          borderColor: benefit.border,
        }]}>
          <Ionicons name={benefit.icon} size={26} color={benefit.accent} accessible={false} />
          <Text style={[styles.tileTitle, { color: benefit.accent }]}>{item?.title || benefit.title}</Text>
          <Text style={styles.tileText}>{item?.text || benefit.text}</Text>
        </View>;
      })}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  section: { backgroundColor: 'white', borderWidth: 1, borderColor: colors.line, borderRadius: 18, padding: 18, gap: 16 },
  inset: { marginHorizontal: 16, marginVertical: 16 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  marker: { width: 5, height: 26, borderRadius: 3, backgroundColor: '#23c77a' },
  title: { flexShrink: 1, fontSize: 21, fontWeight: '800', color: colors.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { minHeight: 126, borderWidth: 1, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 14, gap: 8, alignItems: 'center', justifyContent: 'center', flexGrow: 1 },
  tileTitle: { fontSize: 14, fontWeight: '800', textAlign: 'center' },
  tileText: { fontSize: 12, color: colors.muted, lineHeight: 19, textAlign: 'center' },
});
