import { publicUrl } from "@/lib/api";
import { Image, View } from "react-native";
import { Text } from "@/components/Typography";
import { Button, Field, SelectChips } from "@/components/Ui";

export const valuesForOption = option => [...new Set((option.values || []).map(value => value.trim()).filter(Boolean))];
const attributesKey = attributes => JSON.stringify(Object.entries(attributes || {}).sort(([a], [b]) => a.localeCompare(b)));

export default function ProductVariants({ variants = [], options = [], sku, price, busy, onVariantsChange, onOptionsChange, uploadImage }) {
  const editVariant = (index, key, value) => onVariantsChange(variants.map((variant, position) => position === index ? { ...variant, [key]: value } : variant));
  const editOption = (index, patch) => onOptionsChange(options.map((option, position) => position === index ? { ...option, ...patch } : option));
  const setStyle = (index, value, patch) => {
    const option = options[index];
    const styles = option.valueStyles || [];
    const previous = styles.find(entry => entry.value === value);
    editOption(index, { valueStyles: [...styles.filter(entry => entry.value !== value), { ...previous, value, ...patch }] });
  };
  const usableOptions = options.filter(option => option.name?.trim() && valuesForOption(option).length > 0);
  const combinationsCount = usableOptions.reduce((count, option) => count * valuesForOption(option).length, 1);
  const generate = () => {
    const combinations = usableOptions.reduce((rows, option) =>
      rows.flatMap(row => valuesForOption(option).map(value => ({ ...row, [option.name.trim()]: value }))), [{}]);
    const current = new Map(variants.map(variant => [attributesKey(variant.attributes), variant]));
    const prefix = sku?.trim() || `VAR-${Date.now().toString(36).toUpperCase()}`;
    const usedSkus = new Set(variants.map(variant => variant.sku));
    let suffix = 1;
    onVariantsChange(combinations.map(attributes => {
      const existing = current.get(attributesKey(attributes));
      if (existing) return existing;
      while (usedSkus.has(`${prefix}-${suffix}`)) suffix++;
      return { sku: `${prefix}-${suffix++}`, attributes, price: String(price || ""), stock: "0", backOrderAllowed: false };
    }));
  };

  return <View style={{ gap: 13 }}>
    {options.map((option, index) => <View key={index} style={{ gap: 8 }}>
      <Field label="Attribute name" placeholder="Size, colour or material" value={option.name} onChangeText={name => editOption(index, { name })} />
      <Field label="Values (comma separated)" value={(option.values || []).join(",")} onChangeText={value => editOption(index, { values: value.split(",") })} />
      <SelectChips label="Attribute type" value={option.type || "text"} options={[["text", "Text"], ["color", "Color"], ["image", "Image"]]} onChange={type => editOption(index, { type })} />
      {option.type !== "text" && valuesForOption(option).map(value => {
        const style = option.valueStyles?.find(entry => entry.value === value);
        if (option.type === "color") return <Field key={value} label={`${value} colour (hex)`} placeholder="#8338EC" value={style?.color || ""} onChangeText={color => setStyle(index, value, { color })} autoCapitalize="characters" />;
        if (option.type !== "image") return null;
        return <View key={value} style={{ gap: 6 }}>
          {!!style?.image && <Image source={{ uri: publicUrl(style.image) }} accessibilityLabel={value} style={{ width: 64, height: 64, borderRadius: 8 }} />}
          <Button title={`Upload ${value} image`} outline loading={busy} onPress={() => uploadImage(url => setStyle(index, value, { image: url }))} />
        </View>;
      })}
      <Button title="Remove option" outline disabled={busy} onPress={() => onOptionsChange(options.filter((_, position) => position !== index))} />
    </View>)}
    <Button title="Add option" icon="add-circle-outline" tone={{ color: "#07697b", backgroundColor: "#d9f6fa" }} outline onPress={() => onOptionsChange([...options, { name: "", type: "text", values: [], valueStyles: [] }])} />
    {!!usableOptions.length && <>
      <Button title="Generate variation combinations" outline disabled={busy || combinationsCount > 200} onPress={generate} />
      {combinationsCount > 200 && <Text>Reduce the number of attribute values to generate up to 200 combinations.</Text>}
    </>}
    {variants.map((variant, index) => <View key={variant._id || index} style={{ gap: 8, padding: 12, backgroundColor: "white", borderRadius: 12 }}>
      <Text>{Object.entries(variant.attributes || {}).map(([name, value]) => `${name}: ${value}`).join(" · ")}</Text>
      <Field label="Variant SKU" value={variant.sku} onChangeText={value => editVariant(index, "sku", value)} />
      <Field label="Variant price" value={String(variant.price ?? "")} keyboardType="decimal-pad" onChangeText={value => editVariant(index, "price", value)} />
      <Field label="Variant stock" value={String(variant.stock ?? "")} keyboardType="number-pad" onChangeText={value => editVariant(index, "stock", value)} />
      <Button title="Remove variant" outline onPress={() => onVariantsChange(variants.filter((_, position) => position !== index))} />
    </View>)}
  </View>;
}
