import { Ionicons } from "@expo/vector-icons";import { router } from "expo-router";import { FlatList,Image,Pressable,ScrollView,StyleSheet,Text,View } from "react-native";import { Screen } from "@/components/Screen";import { Button,EmptyState } from "@/components/Ui";import { useShop } from "@/context/ShopContext";import { mediaUrl } from "@/lib/api";import { colors } from "@/theme";const money=(v:number)=>`₹${Number(v||0).toLocaleString("en-IN")}`;
export default function Cart(){const{cart,subtotal,setQuantity,removeFromCart,syncError,retryCart}=useShop();return <Screen><View style={s.head}><Text style={s.title}>Your cart</Text><Text style={s.sub}>{cart.length} unique items</Text>{syncError&&<Pressable onPress={retryCart}><Text style={{color:colors.danger}}>{syncError} · Tap to retry</Text></Pressable>}</View>{!cart.length?<ScrollView><EmptyState title="Your cart is empty" message="There are plenty of great products waiting for you." action={<Button title="Start shopping" onPress={()=>router.push("/(tabs)/shop")}/>}/></ScrollView>:<><FlatList data={cart} keyExtractor={i=>i.key} contentContainerStyle={s.list} renderItem={({item})=>{
  const price = Number(item.variant?.price ?? item.product.offerPrice ?? item.product.price);
  const openProduct = () => router.push({ pathname: "/product/[id]", params: { id: item.product._id } });

  return (
    <View style={s.item}>
      <Pressable accessible={false} focusable={false} onPress={openProduct}>
        <Image source={{ uri: mediaUrl(item.product.mainImage) }} style={s.image} />
      </Pressable>
      <View style={{ flex: 1, gap: 5 }}>
        <Pressable accessibilityRole="link" accessibilityLabel={`View details for ${item.product.name}`} onPress={openProduct} style={{ gap: 5 }}>
          <Text numberOfLines={2} style={s.name}>{item.product.name}</Text>
          {item.variant?.name && <Text style={s.variant}>{item.variant.name}</Text>}
          <Text style={s.price}>{money(price)}</Text>
        </Pressable>
        <View style={s.controls}>
          <Pressable onPress={() => setQuantity(item.key, item.quantity - 1)} style={s.qty}><Ionicons name="remove" size={17} /></Pressable>
          <Text style={s.qtyText}>{item.quantity}</Text>
          <Pressable onPress={() => setQuantity(item.key, item.quantity + 1)} style={s.qty}><Ionicons name="add" size={17} /></Pressable>
          <Pressable onPress={() => removeFromCart(item.key)} style={{ marginLeft: "auto" }}><Ionicons name="trash-outline" size={20} color={colors.danger} /></Pressable>
        </View>
      </View>
    </View>
  );
}}/><View style={s.summary}><View style={s.row}><Text style={s.muted}>Subtotal</Text><Text style={s.bold}>{money(subtotal)}</Text></View><View style={s.row}><Text style={s.muted}>Shipping</Text><Text style={{color:colors.success,fontWeight:"700"}}>Calculated at checkout</Text></View><View style={s.divider}/><View style={s.row}><Text style={s.total}>Estimated total</Text><Text style={s.total}>{money(subtotal)}</Text></View><Button title="Proceed to checkout" icon="lock-closed-outline" onPress={()=>router.push("/checkout")}/></View></>}</Screen>}
const s=StyleSheet.create({head:{padding:18,paddingBottom:10},title:{fontSize:27,fontWeight:"900",color:colors.ink},sub:{color:colors.muted,marginTop:2},list:{padding:14,gap:10,paddingBottom:210},item:{backgroundColor:"white",borderWidth:1,borderColor:colors.line,borderRadius:16,padding:11,flexDirection:"row",gap:12},image:{width:92,height:102,borderRadius:12,backgroundColor:"#edf2ee"},name:{fontSize:14,fontWeight:"800",color:colors.ink},variant:{fontSize:11,color:colors.muted},price:{fontSize:16,fontWeight:"900"},controls:{flexDirection:"row",alignItems:"center",marginTop:4},qty:{width:30,height:30,borderRadius:8,borderWidth:1,borderColor:colors.line,alignItems:"center",justifyContent:"center"},qtyText:{width:34,textAlign:"center",fontWeight:"800"},summary:{position:"absolute",left:0,right:0,bottom:0,backgroundColor:"white",borderTopWidth:1,borderColor:colors.line,padding:16,paddingBottom:20,gap:10},row:{flexDirection:"row",justifyContent:"space-between"},muted:{color:colors.muted},bold:{fontWeight:"800"},divider:{height:1,backgroundColor:colors.line},total:{fontSize:18,fontWeight:"900",color:colors.ink}});
