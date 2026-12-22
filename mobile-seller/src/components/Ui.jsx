import { orderStatusAppearance } from "@/lib/orderAppearance";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { Text, TextInput } from "@/components/Typography";
import { colors, portalPanel, radius, sellerGradient, usePartnerTheme } from "@/theme";

export function Button({ title, onPress, loading = false, outline = false, disabled = false, icon, color, tone }) {
  const theme = usePartnerTheme();
  const outlineTone = tone ?? (color ? undefined : theme.outlineTone);
  const foreground = outline ? color ?? outlineTone?.color ?? theme.primary : "white";
  return (
    <Pressable
      accessibilityRole="button"
      disabled={loading || disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        outline
          ? [styles.buttonOutline, { borderColor: foreground }, outlineTone && { backgroundColor: outlineTone.backgroundColor }]
          : [{ backgroundColor: color ?? theme.button }, !color && sellerGradient(theme.buttonGradient)],
        (pressed || disabled) && styles.buttonDim,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={foreground} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={19} color={foreground} />}
          <Text style={[styles.buttonText, { color: foreground }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function Field({ label, style, multiline, icon, tone, shellStyle, ...props }) {
  const [visible, setVisible] = useState(false);
  const password = Boolean(props.secureTextEntry);
  return (
    <View style={[styles.fieldWrap, style]}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View style={[styles.inputShell, multiline && styles.multiShell, tone && { backgroundColor: tone.backgroundColor }, shellStyle]}>
        {icon && <Ionicons name={icon} size={18} color={tone?.color ?? colors.muted} style={styles.inputIcon} />}
        <TextInput
          placeholderTextColor={colors.muted}
          {...props}
          multiline={multiline}
          secureTextEntry={password && !visible}
          style={[styles.input, icon && styles.inputWithIcon, multiline && styles.textArea, password && styles.passwordInput]}
        />
        {password && (
          <Pressable accessibilityRole="button" accessibilityLabel={visible ? "Hide password" : "Show password"} onPress={() => setVisible((current) => !current)} style={styles.eye}>
            <Ionicons name={visible ? "eye-off-outline" : "eye-outline"} size={20} color={colors.muted} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

export function SelectChips({ label, options, value, onChange, tabs = false, wrap = false, optionColors, optionIcons }) {
  const theme = usePartnerTheme();
  const scroller = useRef(null);
  const chipPositions = useRef(new Map());
  useEffect(() => {
    const x = chipPositions.current.get(value);
    if (tabs && x != null) scroller.current?.scrollTo({ x, animated: true });
  }, [tabs, value]);
  const chips = options.map(([key, title]) => {
    const tone = optionColors?.[key];
    const icon = optionIcons?.[key];
    return (
      <Pressable key={key} onLayout={tabs ? event => chipPositions.current.set(key, event.nativeEvent.layout.x) : undefined} accessibilityRole={tabs ? "tab" : "button"} accessibilityState={{ selected: value === key }} onPress={() => onChange(key)} style={[styles.chip, tone && { backgroundColor: tone.backgroundColor }, value === key && { backgroundColor: tone?.color ?? theme.primary, borderColor: tone?.color ?? theme.primary }]}>
        {icon && <Ionicons name={icon} size={16} color={value === key ? colors.surface : tone?.color || theme.primary} />}
        <Text style={[styles.chipText, tone && { color: tone.color }, value === key && styles.chipTextActive]}>{title}</Text>
      </Pressable>
    );
  });
  return (
    <View style={styles.fieldWrap}>
      {label && <Text style={styles.label}>{label}</Text>}
      {wrap ? <View style={[styles.chips, styles.wrappedChips]}>{chips}</View> : (
        <ScrollView ref={scroller} horizontal accessibilityRole={tabs ? "tablist" : undefined} accessibilityLabel={label} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {chips}
        </ScrollView>
      )}
    </View>
  );
}

export function Notice({ message, error = false, warning = false, icon }) {
  const issue = error || warning;
  if (!message) return null;
  if (icon) {
    const tone = notificationColors(issue);
    return <View style={[styles.notice, styles.noticeWithIcon, { backgroundColor: tone.backgroundColor }]}>
      <Ionicons name={icon} size={20} color={tone.color} />
      <Text accessibilityRole={issue ? "alert" : "text"} accessibilityLiveRegion="polite" style={[styles.noticeText, { color: tone.color }]}>{message}</Text>
    </View>;
  }
  return <Text accessibilityRole={issue ? "alert" : "text"} style={[styles.notice, notificationColors(issue)]}>{message}</Text>;
}

export function SelectMenu({ label, value, options, onChange, optionColors, optionIcons, icon }) {
  const [open, setOpen] = useState(false);
  const selected = options.find(([key]) => key === value)?.[1];
  return <View style={styles.fieldWrap}>
    <Text style={styles.label}>{label}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityValue={{ text: selected }} accessibilityState={{ expanded: open }} style={[styles.select, optionColors?.[value] && { backgroundColor: optionColors[value].backgroundColor }]} onPress={() => setOpen(true)}>
      {optionIcons?.[value] && <Ionicons name={optionIcons[value]} size={18} color={optionColors?.[value]?.color} />}
      <Text style={[styles.rowTitle, styles.selectValue, { color: optionColors?.[value]?.color || colors.ink }]}>{selected}</Text>
      <Ionicons name="chevron-down" size={16} color={colors.navIcon} />
    </Pressable>
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
      <View style={styles.selectOverlay}>
        <View style={styles.selectDialog} accessibilityViewIsModal>
          <View style={styles.selectHeader}>
            {icon && <Ionicons name={icon} size={22} color={colors.primary} />}
            <Text accessibilityRole="header" style={[styles.rowTitle, styles.selectValue]}>{label}</Text>
          </View>
          <ScrollView style={styles.selectScroll} contentContainerStyle={styles.selectBody}>
            {options.map(([key, title]) => {
              const tone = optionColors?.[key];
              return <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: key === value }}
                style={[styles.selectOption, tone && { backgroundColor: tone.backgroundColor }]} onPress={() => { onChange(key); setOpen(false); }}>
                {optionIcons?.[key] && <Ionicons name={optionIcons[key]} size={21} color={tone?.color} />}
                <Text style={[styles.rowTitle, styles.selectValue, tone && { color: tone.color }]}>{title}</Text>
                {key === value && <Ionicons name="checkmark" size={19} color={tone?.color || colors.primary} />}
              </Pressable>;
            })}
          </ScrollView>
          <View style={styles.selectFooter}>
            <Button title="Cancel" icon="close-outline" color={colors.navInk} outline onPress={() => setOpen(false)} />
          </View>
        </View>
      </View>
    </Modal>
  </View>;
}

function notificationColors(issue) {
  return issue
    ? { color: colors.danger, backgroundColor: colors.dangerSoft }
    : { color: colors.success, backgroundColor: colors.successSoft };
}

export function MetricCard({ label, value, icon = "stats-chart-outline", detail, tone, style }) {
  const theme = usePartnerTheme();
  return (
    <View style={[styles.metric, tone?.card, style]}>
      <View style={styles.metricTop}>
        <Text style={styles.metricLabel}>{label}</Text>
        <View style={[styles.metricIcon, {backgroundColor: tone?.surface || theme.primarySoft}]}><Ionicons name={icon} size={19} color={tone?.ink || theme.primary} /></View>
      </View>
      <Text style={[styles.metricValue, tone?.value]}>{value}</Text>
      {detail ? <Text style={styles.metricDetail}>{detail}</Text> : null}
    </View>
  );
}

export function DataRow({ title, subtitle, right, rightStyle, status, statusStyle, icon = "cube-outline", image, onPress, notificationIssue, tone, children, titleStyle, titleLines = 2 }) {
  const theme = usePartnerTheme();
  const [failedImage, setFailedImage] = useState(null);
  const notification = notificationIssue === undefined ? undefined : notificationColors(notificationIssue);
  const rowStyle = [styles.row, tone && { borderLeftWidth: 3, borderLeftColor: tone.color }];
  const content = (
    <>
      <View style={[styles.rowIcon, {backgroundColor: notification?.backgroundColor || tone?.backgroundColor || theme.primarySoft}]}>{image && image !== failedImage ? <Image source={{uri:image}} style={styles.rowImage} onError={() => setFailedImage(image)} /> : <Ionicons name={icon} size={19} color={notification?.color || tone?.color || theme.primary} />}</View>
      <View style={styles.rowBody}>
        <Text style={[styles.rowTitle, titleStyle, notification && { color: notification.color }]} numberOfLines={titleLines}>{title}</Text>
        {subtitle ? <Text style={[styles.rowSubtitle, notification && { color: notification.color }]} numberOfLines={2}>{subtitle}</Text> : null}
        {status ? <Text style={statusStyle ?? [styles.rowStatus, orderStatusAppearance(status).tone]}>{status}</Text> : null}
        {children}
      </View>
      {right ? <Text style={[styles.rowRight, rightStyle]}>{right}</Text> : onPress && <Ionicons name="chevron-forward" size={17} color={colors.muted} />}
    </>
  );
  return onPress ? <Pressable accessibilityRole="button" onPress={onPress} style={rowStyle}>{content}</Pressable> : <View style={rowStyle}>{content}</View>;
}

export function EmptyState({ title, detail, icon = "file-tray-outline", tone }) {
  const theme = usePartnerTheme();
  return (
    <View style={[styles.empty, tone && { backgroundColor: tone.backgroundColor, borderRadius: radius.md }]}>
      <Ionicons name={icon} size={34} color={tone?.color ?? theme.primary} />
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyDetail}>{detail}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 48, paddingHorizontal: 16, borderRadius: radius.sm, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 },
  buttonOutline: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.primary },
  buttonDim: { opacity: 0.62 },
  buttonText: { flexShrink: 1, textAlign: "center", color: "white", fontSize: 15, fontWeight: "800" },
  fieldWrap: { gap: 7 },
  label: { fontSize: 13, fontWeight: "800", color: colors.ink },
  inputShell: { minHeight: 50, borderWidth: 1, borderColor: colors.fieldBorder, borderRadius: 9, backgroundColor: colors.surface, flexDirection: "row", alignItems: "center" },
  multiShell: { minHeight: 92, alignItems: "flex-start" },
  input: { flex: 1, minHeight: 48, paddingHorizontal: 14, color: colors.ink, fontSize: 15 },
  inputIcon: {marginLeft: 13},
  inputWithIcon: {paddingLeft: 9},
  textArea: { height: 92, paddingTop: 13, textAlignVertical: "top" },
  passwordInput: { paddingRight: 4 },
  eye: { height: 48, justifyContent: "center", paddingHorizontal: 13 },
  wrappedChips: { flexDirection: "row", flexWrap: "wrap" },
  chips: { gap: 8, paddingRight: 8 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 38, justifyContent: "center", paddingHorizontal: 13, borderRadius: 20, borderWidth: 1, borderColor: colors.line, backgroundColor: "white" },
  chipText: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  chipTextActive: { color: "white" },
  noticeWithIcon: { flexDirection: "row", alignItems: "center", gap: 8 },
  noticeText: { flex: 1, lineHeight: 19, fontWeight: "700" },
  notice: { padding: 12, borderRadius: 12, lineHeight: 19, overflow: "hidden" },
  select: { ...portalPanel, borderColor: colors.fieldBorder, borderRadius: 9, minHeight: 48, flexDirection: "row", alignItems: "center", paddingHorizontal: 13, gap: 8 },
  selectValue: { flex: 1 },
  selectOverlay: { flex: 1, justifyContent: "center", padding: 16, backgroundColor: "#0008" },
  selectDialog: { ...portalPanel, width: "100%", maxWidth: 440, maxHeight: "90%", alignSelf: "center" },
  selectHeader: { flexDirection: "row", alignItems: "center", gap: 9, padding: 14, borderBottomWidth: 1, borderBottomColor: colors.line },
  selectScroll: { flexGrow: 0, flexShrink: 1 },
  selectBody: { padding: 12, gap: 8 },
  selectFooter: { padding: 12, borderTopWidth: 1, borderTopColor: colors.line },
  selectOption: { minHeight: 44, flexDirection: "row", alignItems: "center", paddingHorizontal: 11, gap: 8, borderRadius: 8, backgroundColor: colors.canvas },
  metric: { ...portalPanel, width: "48%", minHeight: 116, padding: 13, justifyContent: "space-between" },
  metricTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  metricIcon: { width: 34, height: 34, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  metricLabel: { color: colors.muted, fontSize: 12, fontWeight: "700", flex: 1 },
  metricValue: { color: colors.ink, fontSize: 22, fontWeight: "900", marginTop: 10 },
  metricDetail: { color: colors.muted, fontSize: 11, marginTop: 4 },
  row: { ...portalPanel, flexDirection: "row", alignItems: "center", minHeight: 72, paddingVertical: 11, paddingHorizontal: 12, gap: 11 },
  rowIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" },
  rowStatus: { alignSelf: "flex-start", fontSize: 12, fontWeight: "700", borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3, marginTop: 4 },
  rowImage: {resizeMode:"contain",width:"100%", height:"100%", borderRadius:8},
  rowBody: { flex: 1, gap: 4 },
  rowTitle: { fontSize: 14, fontWeight: "800", color: colors.ink },
  rowSubtitle: { fontSize: 12, color: colors.muted },
  rowRight: { color: colors.ink, fontSize: 12, fontWeight: "800", maxWidth: 100, textAlign: "right" },
  empty: { alignItems: "center", padding: 25, gap: 8 },
  emptyTitle: { color: colors.ink, fontSize: 16, fontWeight: "800", textAlign: "center" },
  emptyDetail: { color: colors.muted, fontSize: 13, lineHeight: 19, textAlign: "center" },
});
