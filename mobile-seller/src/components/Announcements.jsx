import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Image, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import { publicUrl } from "@/lib/api";
import { Button, Notice } from "@/components/Ui";
import { colors } from "@/theme";

const preview = value => {
  const words = String(value || "").trim().split(/\s+/);
  return words.slice(0, 20).join(" ") + (words.length > 20 ? "…" : "");
};

export default function Announcements({ items = [], role, show }) {
  const active = items.filter(item => item.isActive !== false && (!item.audience || item.audience === "all" || item.audience === role));
  const texts = show === "media" ? [] : active.filter(item => (item.type === "text" || !(item.imageUrl || item.videoUrl)) && item.title);
  const media = show === "text" ? [] : active.filter(item => ["image", "banner"].includes(item.type) && (item.imageUrl || item.videoUrl));
  const [selected, setSelected] = useState(() => media[0] || null);
  const [viewportWidth, setViewportWidth] = useState(0);
  const [paused, setPaused] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const [motion, setMotion] = useState(false);
  const [width, setWidth] = useState(0);
  const [error, setError] = useState("");
  const offset = useRef(new Animated.Value(0)).current;
  const running = motion && !paused && !selected;
  const tickerKey = JSON.stringify(texts.map(item => [item.title, preview(item.details)]));
  const duration = Math.max(20, texts.reduce((total, item) => total + item.title.length + preview(item.details).length, 0) / 8) * 1000;

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then(reduced => { if (mounted) setMotion(!reduced); }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", reduced => setMotion(!reduced));
    return () => { mounted = false; subscription.remove(); };
  }, []);

  useEffect(() => { offset.setValue(0); }, [offset, width, tickerKey]);

  useEffect(() => {
    if (!running || interacting || !width || tickerKey === "[]") return;
    let active = true;
    let animation;
    const timing = time => Animated.timing(offset, {
      toValue:-width, duration:time, easing:Easing.linear, useNativeDriver:Platform.OS !== "web", isInteraction:false,
    });
    offset.stopAnimation(position => {
      if (!active) return;
      const loop = () => {
        offset.setValue(0);
        animation = Animated.loop(timing(duration));
        animation.start();
      };
      if (position < 0 && position > -width) {
        animation = timing(duration * (1 + position / width));
        animation.start(({finished}) => { if (active && finished) loop(); });
      } else {
        loop();
      }
    });
    return () => { active = false; animation?.stop(); };
  }, [offset, width, running, interacting, tickerKey, duration]);

  if (!texts.length && !media.length) return null;
  const group = duplicate => <View
    style={[styles.group, {minWidth:viewportWidth}]}
    onLayout={duplicate ? undefined : event => setWidth(event.nativeEvent.layout.width)}
    accessibilityElementsHidden={duplicate}
    importantForAccessibility={duplicate ? "no-hide-descendants" : "auto"}
  >
    {texts.map((item, index) => (
      <Pressable key={item._id || index} accessibilityRole="button" tabIndex={duplicate ? -1 : undefined} onPress={() => setSelected(item)} style={styles.item}>
        <View style={styles.dotHalo}><View style={styles.dot} /></View>
        <Text numberOfLines={1} style={[styles.itemText, styles.itemTitle]}>{item.title}</Text>
        {!!preview(item.details) && <Text numberOfLines={1} style={styles.itemText}>{preview(item.details)}</Text>}
        <Text style={styles.itemText} aria-hidden>↗</Text>
      </Pressable>
    ))}
  </View>;

  return <View style={styles.stack}>
    {!!texts.length && <View style={styles.ticker} onLayout={event => setViewportWidth(event.nativeEvent.layout.width)}
      onTouchStart={() => setInteracting(true)} onTouchEnd={() => setInteracting(false)} onTouchCancel={() => setInteracting(false)}
      onPointerEnter={Platform.OS === "web" ? () => setInteracting(true) : undefined}
      onPointerLeave={Platform.OS === "web" ? () => setInteracting(false) : undefined}
      accessibilityActions={motion ? [{name:"toggleScroll", label:paused ? "Resume scrolling announcements" : "Pause scrolling announcements"}] : undefined}
      onAccessibilityAction={event => { if (event.nativeEvent.actionName === "toggleScroll") setPaused(value => !value); }}
    >
      <ScrollView horizontal scrollEnabled={!motion} showsHorizontalScrollIndicator={false} accessibilityLabel="Announcements">
        <Animated.View style={[styles.track, motion && {transform:[{translateX:offset}]}]}>{group(false)}{motion && group(true)}</Animated.View>
      </ScrollView>
    </View>}
    {!!media.length && <Button title={`Media announcements (${media.length})`} icon="images-outline" outline onPress={() => setSelected(media[0])} />}
    <Modal visible={Boolean(selected)} transparent animationType="fade" onRequestClose={() => { setSelected(null); setError(""); }}>
      <View style={styles.overlay}>
        {selected && <View accessibilityViewIsModal style={styles.dialog}>
          <ScrollView contentContainerStyle={styles.stack}>
            <Text accessibilityRole="header" style={styles.title}>{selected.title || "Announcement"}</Text>
            {!!selected.details && <Text style={styles.details}>{selected.details}</Text>}
            {!!selected.imageUrl && <Image source={{uri:publicUrl(selected.imageUrl)}} resizeMode="contain" style={styles.image} />}
            {!!selected.videoUrl && <Button title="Watch announcement" outline onPress={() => Linking.openURL(publicUrl(selected.videoUrl)).catch(failure => setError(failure.message))} />}
            <Notice message={error} error />
            {media.includes(selected) && media.length > 1 && <View style={styles.controls}>
              <Button title="Previous" outline disabled={media.indexOf(selected) === 0} onPress={() => { setError(""); setSelected(media[media.indexOf(selected) - 1]); }} />
              <Button title="Next" outline disabled={media.indexOf(selected) === media.length - 1} onPress={() => { setError(""); setSelected(media[media.indexOf(selected) + 1]); }} />
            </View>}
          </ScrollView>
          <Button title="Close" onPress={() => { setSelected(null); setError(""); }} />
        </View>}
      </View>
    </Modal>
  </View>;
}

const styles = StyleSheet.create({
  stack: {gap:12},
  ticker: {
    overflow:"hidden", borderRadius:16, borderWidth:1, borderColor:"#dce8e2", backgroundColor:"#f0f9f4",
    ...Platform.select({web:{backgroundImage:"linear-gradient(110deg, #f0f9f4, #fff)"}, default:{experimental_backgroundImage:"linear-gradient(110deg, #f0f9f4, #fff)"}}),
  },
  track: {flexDirection:"row", alignSelf:"flex-start"},
  group: {flexDirection:"row", alignItems:"center", flexShrink:0, paddingHorizontal:24, paddingVertical:16, gap:48},
  item: {flexDirection:"row", alignItems:"center", gap:12, flexShrink:0},
  itemText: {color:"#334155", fontSize:14},
  itemTitle: {color:"#163f2c", fontWeight:"700"},
  dotHalo: {width:15, height:15, borderRadius:8, marginHorizontal:-4, backgroundColor:"#28a36315", alignItems:"center", justifyContent:"center"},
  dot: {width:7, height:7, borderRadius:4, backgroundColor:"#28a363"},
  overlay: {flex:1, justifyContent:"center", padding:22, backgroundColor:"#0008"},
  dialog: {width:"100%", maxWidth:520, maxHeight:"83%", alignSelf:"center", gap:12, padding:16, borderRadius:14, backgroundColor:colors.surface},
  title: {fontSize:20, fontWeight:"800", color:colors.ink},
  details: {color:colors.ink, lineHeight:22},
  image: {width:"100%", height:220},
  controls: {flexDirection:"row", justifyContent:"space-between", gap:8},
});
