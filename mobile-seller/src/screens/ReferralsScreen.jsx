import { StyleSheet, View } from "react-native";
import { Text } from "@/components/Typography";
import ShareLinkCard, { LinkHero } from "@/components/ShareLinkCard";
import { Button, DataRow, EmptyState, Notice } from "@/components/Ui";
import { publicUrl } from "@/lib/api";
import { colors, portalPanel } from "@/theme";

export function SellerReferralCard({ title, user, referrals = {}, onView }) {
  const fallback = user.sellerNumber ? `/seller/register?ref=${encodeURIComponent(user.sellerNumber)}` : "/seller/register";
  const url = publicUrl((referrals.referralLink || fallback).replace(/^#/, ""));
  const count = referrals.referralCount ?? referrals.referrals?.length ?? 0;
  return (
    <View style={styles.stack}>
      <ShareLinkCard title={title} icon="people-outline" url={url} whatsapp
        description="Your Seller ID is filled in when someone registers through this link."
        message={`Join HRS Basket as a seller using my referral link:\n${url}`}
        stats={[["Registered referrals", count]]} />
      {onView && <Button title="View all referrals" icon="people-outline" outline onPress={onView} />}
    </View>
  );
}

export default function ReferralsScreen({ role, user, referrals = {} }) {
  if (role === "reseller") {
    const url = publicUrl("/reseller/register");
    return (
      <View style={styles.stack}>
        <LinkHero role={role} title="Invite a reseller" description="Share the HRS Basket reseller registration page." icon="people-outline" />
        <Notice warning message="Reseller invitations do not currently earn rewards." />
        <ShareLinkCard title="Reseller registration" url={url} icon="people-outline" whatsapp message={`Join HRS Basket as a reseller:\n${url}`} />
      </View>
    );
  }

  const rows = referrals.referrals || [];
  return (
    <View style={styles.stack}>
      <LinkHero role={role} title="My referrals" description="Invite sellers to HRS Basket and see who registers through your link." icon="people-outline" />
      <SellerReferralCard title="Your seller referral link" user={user} referrals={referrals} />
      <Text accessibilityRole="header" style={styles.heading}>Registered sellers</Text>
      {rows.length ? <View style={styles.list}>
        {rows.map(referral => <DataRow key={referral._id || referral.sellerNumber} title={referral.companyName || referral.name || referral.sellerNumber}
          subtitle={[referral.sellerNumber, referral.email, referral.mobile, referral.city, referral.state].filter(Boolean).join(" · ")}
          status={String(referral.approvalStatus || "pending").replaceAll("_", " ")} />)}
      </View> : <EmptyState title="No referrals yet" detail="Sellers who register with your referral link will appear here." />}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 13 },
  heading: { color: colors.ink, fontSize: 18, fontWeight: "900" },
  list: { ...portalPanel, paddingHorizontal: 12 },
});
