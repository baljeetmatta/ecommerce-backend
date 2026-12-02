import { useState } from 'react';
import { ActivityIndicator, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { File, Paths } from 'expo-file-system';
import { EncodingType, StorageAccessFramework } from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { WebView } from 'react-native-webview';
import { Button } from '@/components/Ui';
import { mediaUrl } from '@/lib/api';
import { invoiceHtml } from '@/lib/invoiceDocument.mjs';
import type { Order } from '@/types';
import { colors } from '@/theme';

export function CustomerOrderInvoice({ order, logo }: { order: Order; logo?: string }) {
 const [visible, setVisible] = useState(false);
 const [busy, setBusy] = useState(false);
 const [error, setError] = useState('');
 const [saved, setSaved] = useState('');
 if (!order.invoiceNumber) return <Text style={styles.muted}>Invoice will be available once issued.</Text>;

 const image = mediaUrl(logo || order.invoiceStore?.logoUrl);
 const documentHtml = invoiceHtml(order, /^https?:\/\/|^data:image\//i.test(image) ? image : undefined);
 const openWeb = (print: boolean) => {
  const popup = window.open('', '_blank');
  if (!popup) throw new Error('Allow pop-ups to view this invoice.');
  popup.opener = null;
  popup.document.open();
  popup.document.write(documentHtml);
  popup.document.close();
  popup.focus();
  if (print) {
   const logoImage = popup.document.querySelector('img');
   const printInvoice = () => popup.setTimeout(() => popup.print(), 150);
   if (logoImage && !logoImage.complete) {
    logoImage.addEventListener('load', printInvoice, { once: true });
    logoImage.addEventListener('error', printInvoice, { once: true });
   } else printInvoice();
  }
 };
 const view = () => {
  setError('');
  try {
   if (Platform.OS === 'web') openWeb(false);
   else setVisible(true);
  } catch (failure) { setError(failure instanceof Error ? failure.message : 'Unable to view invoice.'); }
 };
 const download = async () => {
  setError('');
  setSaved('');
  setBusy(true);
  try {
   if (Platform.OS === 'web') {
    openWeb(true);
    return;
   }
   const filename = `${order.invoiceNumber?.replace(/[^a-zA-Z0-9_.-]/g, '_') || 'invoice'}.pdf`;
   if (Platform.OS === 'android') {
    const destination = await StorageAccessFramework.requestDirectoryPermissionsAsync();
    if (!destination.granted) return;
    const { uri } = await Print.printToFileAsync({ html: documentHtml, width: 595, height: 842 });
    const invoice = new File(uri);
    try {
     const content = await invoice.base64();
     const target = await StorageAccessFramework.createFileAsync(destination.directoryUri, filename, 'application/pdf');
     await StorageAccessFramework.writeAsStringAsync(target, content, { encoding: EncodingType.Base64 });
     setSaved('Invoice PDF saved.');
    } finally { if (invoice.exists) invoice.delete(); }
    return;
   }
   if (!(await Sharing.isAvailableAsync())) throw new Error('PDF sharing is unavailable on this device.');
   const { uri } = await Print.printToFileAsync({ html: documentHtml, width: 595, height: 842 });
   const invoice = new File(uri);
   const named = new File(Paths.cache, filename);
   if (named.exists) named.delete();
   invoice.move(named);
   await Sharing.shareAsync(named.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Save invoice PDF' });
  } catch (failure) { setError(failure instanceof Error ? failure.message : 'Unable to prepare invoice PDF.'); }
  finally { setBusy(false); }
 };
 return <View style={styles.actions}>
  <View style={styles.links}>
   <Pressable accessibilityRole="button" onPress={view} style={styles.link}><Text style={styles.linkText}>View Invoice</Text></Pressable>
   <Pressable accessibilityRole="button" accessibilityLabel="Print / Save PDF" accessibilityState={{ disabled: busy, busy }} disabled={busy} onPress={download} style={styles.link}>
    {busy ? <ActivityIndicator color="#226171" /> : <Text style={styles.linkText}>Print / Save PDF</Text>}
   </Pressable>
  </View>
  {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
  {!!saved && <Text accessibilityLiveRegion="polite" style={styles.muted}>{saved}</Text>}
  {Platform.OS !== 'web' && <Modal visible={visible} animationType="slide" onRequestClose={() => setVisible(false)}>
   <SafeAreaView style={styles.preview}>
    <View style={styles.toolbar}><Button title="Close invoice" variant="outline" onPress={() => setVisible(false)} /></View>
    <WebView source={{ html: documentHtml }} javaScriptEnabled={false} originWhitelist={['*']} onShouldStartLoadWithRequest={request => request.url === 'about:blank' || request.url.startsWith('data:text/html')} />
   </SafeAreaView>
  </Modal>}
 </View>;
}

const styles = StyleSheet.create({
 actions: { gap: 6 },
 links: { flexDirection: 'row', flexWrap: 'wrap', gap: 18 },
 link: { minHeight: 44, justifyContent: 'center' },
 linkText: { color: '#226171', fontSize: 15 },
 muted: { color: colors.muted },
 error: { color: colors.danger },
 preview: { flex: 1, backgroundColor: colors.surface },
 toolbar: { padding: 14 },
});
