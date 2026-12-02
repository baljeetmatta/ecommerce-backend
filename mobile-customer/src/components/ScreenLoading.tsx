import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { colors } from '@/theme';

export function ScreenLoading() {
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="Loading"
      accessibilityState={{busy: true}}
      accessibilityLiveRegion="polite"
      style={s.container}
    >
      <View style={s.indicator}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
      <Text style={s.label}>Loading…</Text>
    </View>
  );
}

const s = StyleSheet.create({
  container: {flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: colors.canvas},
  indicator: {width: 64, height: 64, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft},
  label: {color: colors.primaryDark, fontSize: 15, fontWeight: '600'},
});
