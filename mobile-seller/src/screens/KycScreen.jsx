import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Image, Linking, Modal, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import { api, publicUrl } from "@/lib/api";
import { Button, Notice } from "@/components/Ui";
import { colors, portalPanel } from "@/theme";

const documentTypes = [
  ["pan", "PAN card"], ["addressProof", "Address proof"],
  ["aadharFront", "Owner / company Aadhaar card (front)"],
  ["aadharBack", "Owner / company Aadhaar card (back)"],
  ["cancelledCheque", "Cancelled cheque"], ["gstCertificate", "GST certificate"],
];

const statuses = {
  not_submitted: { label: "Not submitted", color: "#80520b", backgroundColor: "#fff1ce" },
  pending: { label: "Verification pending", color: colors.danger, backgroundColor: colors.dangerSoft },
  approved: { label: "Approved", color: colors.success, backgroundColor: colors.successSoft },
  rejected: { label: "Rejected", color: colors.danger, backgroundColor: colors.dangerSoft },
};

function Status({ value }) {
  const { label, color, backgroundColor } = statuses[value] || statuses.not_submitted;
  return <Text style={[styles.status, { color, backgroundColor }]}>{label}</Text>;
}

const isPdf = value => /\.pdf(?:[?#]|$)|^data:application\/pdf/i.test(value || "");

export default function KycScreen({ role, user, onUserChange, withAction, busy }) {
  const documents = documentTypes.filter(([type]) => type !== "gstCertificate" || user.isGstRegistered || (role === "reseller" && user.gstStatus === "gst"));
  const sellerVerified = role === "seller" && user.approvalStatus === "approved";
  const documentStatuses = documents.map(([type]) => user.kyc?.[type]?.status);
  const inferredStatus = documentStatuses.includes("rejected") ? "rejected"
    : documentStatuses.some(status => status === "pending" || status === "approved") ? "pending" : "not_submitted";
  const overallStatus = sellerVerified ? "approved" : user.kyc?.status || user.kycStatus || inferredStatus;
  const [selected, setSelected] = useState({});
  const [feedback, setFeedback] = useState({});
  const [uploading, setUploading] = useState(null);
  const [preview, setPreview] = useState(null);
  const updateFeedback = (type, message, error = false) => setFeedback(current => ({ ...current, [type]: { message, error } }));

  const choose = async type => {
    try {
      const file = await api.pickKycDocument();
      if (!file) return;
      setSelected(current => ({ ...current, [type]: file }));
      updateFeedback(type, "");
    } catch (error) {
      updateFeedback(type, error.message || "Unable to select a document.", true);
    }
  };

  const submit = async (type, file, title) => {
    setUploading(type);
    updateFeedback(type, "");
    try {
      const updated = await withAction(() => api.uploadKyc(role, type, file));
      if (!updated) return;
      onUserChange(role === "seller" ? updated.seller || updated : updated);
      setSelected(current => ({ ...current, [type]: null }));
      updateFeedback(type, `${title} submitted for verification.`);
    } catch (error) {
      updateFeedback(type, error.message || "Unable to submit the document.", true);
    } finally {
      setUploading(null);
    }
  };

  return (
    <View style={styles.stack}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">Account verification</Text>
        <Status value={overallStatus} />
      </View>
      <Text style={styles.muted}>Upload and manage the documents required to verify your account.</Text>
      {sellerVerified && <Notice message="All required documents are approved and your seller KYC is locked." />}
      {documents.map(([type, title]) => {
        const document = user.kyc?.[type] || {};
        const locked = sellerVerified || ["pending", "approved"].includes(document.status);
        const file = selected[type];
        const submittedUrl = document.file && (/^data:/i.test(document.file) ? document.file : publicUrl(document.file));
        return (
          <View key={type} style={styles.card}>
            <View style={styles.header}>
              <Text style={styles.documentTitle} accessibilityRole="header">{title}</Text>
              <Status value={document.status} />
            </View>
            {document.rejectionReason && <Notice warning message={`Rejected: ${document.rejectionReason}`} />}
            <Notice message={feedback[type]?.message} error={feedback[type]?.error} />
            {!!submittedUrl && (
              <Pressable accessibilityRole="button" style={styles.submitted} onPress={() => {
                if (isPdf(submittedUrl)) {
                  Linking.openURL(submittedUrl).catch(() => updateFeedback(type, "Unable to open the submitted document.", true));
                } else {
                  setPreview({ title, uri: submittedUrl });
                }
              }}>
                {isPdf(submittedUrl) ? <Ionicons name="document-text-outline" size={28} color={colors.primary} /> : <Image source={{ uri: submittedUrl }} style={styles.thumbnail} resizeMode="contain" />}
                <Text style={styles.link}>View submitted document</Text>
                <Ionicons name="open-outline" size={17} color={colors.primary} />
              </Pressable>
            )}
            {document.reviewedAt && <Text style={styles.muted}>Reviewed {new Date(document.reviewedAt).toLocaleString("en-IN")}</Text>}
            {locked ? (
              <Text style={styles.muted}>{document.status === "approved" || sellerVerified ? "Verified and approved by the administrator." : "Uploaded successfully and awaiting admin verification."}</Text>
            ) : (
              <>
                <Pressable accessibilityRole="button" disabled={busy || !!uploading} style={styles.upload} onPress={() => choose(type)}>
                  {file && !isPdf(file.name) && file.mimeType !== "application/pdf"
                    ? <Image source={{ uri: file.uri }} style={styles.preview} resizeMode="contain" />
                    : <Ionicons name={file ? "document-text-outline" : "cloud-upload-outline"} size={28} color={colors.primary} />}
                  <Text style={styles.link}>{file ? file.name : document.status === "rejected" ? `Upload corrected ${title}` : `Upload ${title}`}</Text>
                  <Text style={styles.muted}>{file ? "Tap to choose a different file" : "Image or PDF · secure document upload"}</Text>
                </Pressable>
                <Button title={document.status === "rejected" ? "Submit corrected document" : "Submit for verification"} loading={uploading === type} disabled={!file || busy || !!uploading} onPress={() => submit(type, file, title)} />
              </>
            )}
          </View>
        );
      })}
      <Modal visible={!!preview} transparent animationType="fade" onRequestClose={() => setPreview(null)}>
        {preview && <View style={styles.overlay}>
          <View style={styles.previewDialog} accessibilityViewIsModal>
            <Text style={styles.documentTitle} accessibilityRole="header">{preview.title}</Text>
            <Image source={{ uri: preview.uri }} style={styles.fullPreview} resizeMode="contain" />
            <Button title="Close" outline onPress={() => setPreview(null)} />
          </View>
        </View>}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 13 },
  header: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8 },
  title: { flex: 1, minWidth: 0, color: colors.ink, fontSize: 21, fontWeight: "900" },
  muted: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  status: { flexShrink: 0, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 12, overflow: "hidden", fontSize: 12, fontWeight: "800" },
  card: { ...portalPanel, gap: 12, padding: 14 },
  documentTitle: { flex: 1, minWidth: 0, color: colors.ink, fontSize: 16, fontWeight: "800" },
  upload: { minHeight: 128, alignItems: "center", justifyContent: "center", gap: 6, padding: 12, borderColor: "#b9a7e8", borderWidth: 2, borderStyle: "dashed", borderRadius: 12, backgroundColor: "#faf8ff" },
  submitted: { flexDirection: "row", alignItems: "center", gap: 10, padding: 9, borderRadius: 10, backgroundColor: "#faf8ff" },
  thumbnail: { width: 46, height: 46 },
  preview: { width: "100%", height: 96 },
  overlay: { flex: 1, justifyContent: "center", padding: 18, backgroundColor: "#0008" },
  previewDialog: { width: "100%", maxWidth: 520, maxHeight: "90%", alignSelf: "center", gap: 12, padding: 14, borderRadius: 14, backgroundColor: colors.surface },
  fullPreview: { width: "100%", height: 320, flexShrink: 1 },
  link: { color: colors.primaryDark, fontWeight: "800", flexShrink: 1, textAlign: "center" },
});
