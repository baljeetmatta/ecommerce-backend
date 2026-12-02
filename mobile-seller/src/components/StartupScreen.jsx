import { useEffect, useRef } from "react";
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import { BrandBackdrop, PartnerLogo } from "@/components/PartnerBrand";

const duration = 6000;
const driver = { useNativeDriver: true };

export default function StartupScreen({ onComplete }) {
  const reveal = useRef(new Animated.Value(1)).current;
  const glow = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let active = true;
    let animation;
    const timer = setTimeout(onComplete, duration);

    const motion = AccessibilityInfo.isReduceMotionEnabled?.();
    Promise.resolve(motion).then(reduced => {
      if (!active || reduced) return;
      reveal.setValue(0);
      animation = Animated.parallel([
        Animated.timing(reveal, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), ...driver }),
        Animated.sequence([
          Animated.timing(glow, { toValue: 1, duration: 2600, ...driver }),
          Animated.timing(glow, { toValue: 0, duration: 2600, ...driver })
        ])
      ]);
      animation.start();
    }).catch(() => {});

    return () => {
      active = false;
      clearTimeout(timer);
      animation?.stop();
    };
  }, [glow, onComplete, reveal]);

  return (
    <BrandBackdrop style={styles.screen}>
      <View style={styles.center}>
        <Animated.View pointerEvents="none" style={[styles.halo, { opacity: glow, transform: [{ scale: glow.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.16] }) }] }]} />
        <Animated.View style={[styles.lockup, { opacity: reveal, transform: [{ translateY: reveal.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }] }]}>
          <View style={styles.logoPlate}><PartnerLogo style={styles.logo} /></View>
          <Text style={styles.title}>Partner workspace</Text>
        </Animated.View>
      </View>
    </BrandBackdrop>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24 },
  center: { justifyContent: "center", alignItems: "center" },
  halo: { position: "absolute", width: 260, height: 260, borderRadius: 130, backgroundColor: "#ffffff24", borderColor: "#ffffff70", borderWidth: 1 },
  lockup: { alignItems: "center", gap: 20 },
  logoPlate: { backgroundColor: "#fff", borderRadius: 25, paddingHorizontal: 24, paddingVertical: 15 },
  logo: { width: 188, height: 73 },
  title: { color: "#fff", fontSize: 19, fontWeight: "700", textAlign: "center" },
});
