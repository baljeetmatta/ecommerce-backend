import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { Image, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { ScrollView } from "react-native";
import { useShop } from "@/context/ShopContext";
import { useAuth } from "@/context/AuthContext";
import { mediaUrl } from "@/lib/api";
import { colors } from "@/theme";
const bundledLogo = require("../../assets/hrs-basket-logo.png");
const links:[string,keyof typeof Ionicons.glyphMap,string][]=[["Home","home-outline","/(tabs)"],["Shop all","grid-outline","/(tabs)/shop"],["Categories","albums-outline","/categories"],["Product reels","videocam-outline","/(tabs)/reels"],["Wishlist","heart-outline","/wishlist"],["My orders","cube-outline","/orders"],["My account","person-outline","/(tabs)/account"],["Contact us","chatbubble-outline","/contact"]];
export function AppDrawer({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { customer, logout } = useAuth();
  const { store } = useShop();
  const shopName = store.settings.shopName || "HRS Basket";
  const logoUri = mediaUrl(store.settings.logoUrl);
  const [failedLogoUri, setFailedLogoUri] = useState<string | null>(null);
  const go = (href: string) => {
    onClose();
    router.push(href as any);
  };

  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
    <View style={s.modal}>
      <Pressable style={s.scrim} onPress={onClose} />
      <View style={s.drawer}>
        <View style={s.top}>
          <View style={s.brandBlock}>
            <Image
              accessible
              accessibilityLabel={shopName}
              source={logoUri && logoUri !== failedLogoUri ? { uri: logoUri } : bundledLogo}
              onError={() => setFailedLogoUri(logoUri)}
              style={s.brandImage}
              resizeMode="contain"
            />
            <Text style={s.hello}>{customer ? `Hello, ${customer.name.split(" ")[0]}` : "Welcome to our shop"}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Close menu" onPress={onClose}>
            <Ionicons name="close" size={25} />
          </Pressable>
        </View>
        <ScrollView style={s.links}>{links.map(([label,icon,href])=><Pressable key={label} onPress={()=>go(href)} style={s.link}><Ionicons name={icon} size={21} color={colors.primary}/><Text style={s.text}>{label}</Text><Ionicons name="chevron-forward" size={18} color={colors.muted}/></Pressable>)}{(store.settings.pages||[]).filter((p:any)=>p.isActive&&["header","both"].includes(p.menu)).map((p:any)=><Pressable key={p.slug} onPress={()=>{onClose();router.push({pathname:"/page/[slug]",params:{slug:p.slug}})}} style={s.link}><Text style={s.text}>{p.title}</Text></Pressable>)}</ScrollView><View style={s.bottom}>{customer?<Pressable onPress={async()=>{await logout();onClose();router.replace("/(tabs)/account")}} style={s.logout}><Ionicons name="log-out-outline" size={20} color={colors.danger}/><Text style={{color:colors.danger,fontWeight:"700"}}>Sign out</Text></Pressable>:<Pressable onPress={()=>go("/login")} style={s.signin}><Text style={{color:"white",fontWeight:"800"}}>Sign in / Create account</Text></Pressable>}</View></View></View></Modal>}
const s=StyleSheet.create({modal:{flex:1,flexDirection:"row"},scrim:{...StyleSheet.absoluteFill,backgroundColor:"rgba(13,27,20,.45)"},drawer:{width:"84%",maxWidth:360,height:"100%",backgroundColor:"white",paddingTop:54},top:{paddingHorizontal:20,paddingBottom:20,flexDirection:"row",alignItems:"center",gap:12,borderBottomWidth:1,borderColor:colors.line},brandBlock:{flex:1,minWidth:0},brandImage:{width:"100%",maxWidth:160,height:44},hello:{fontSize:12,color:colors.muted,marginTop:2},links:{padding:12},link:{height:52,flexDirection:"row",alignItems:"center",gap:14,paddingHorizontal:10,borderRadius:12},text:{flex:1,fontSize:15,fontWeight:"600",color:colors.ink},bottom:{marginTop:"auto",padding:20,borderTopWidth:1,borderColor:colors.line},signin:{height:48,backgroundColor:colors.primary,borderRadius:13,alignItems:"center",justifyContent:"center"},logout:{height:48,flexDirection:"row",gap:10,alignItems:"center",justifyContent:"center",backgroundColor:"#fff1f1",borderRadius:13}});

