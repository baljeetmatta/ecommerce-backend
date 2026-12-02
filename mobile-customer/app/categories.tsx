import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Screen } from '@/components/Screen';
import { Button, EmptyState } from '@/components/Ui';
import { useShop } from '@/context/ShopContext';
import { mediaUrl } from '@/lib/api';
import { gridCardWidth } from '@/lib/layout';
import { colors } from '@/theme';

const gutter = 16;
const gap = 12;
const palettes = [
  {surface: '#f9e4d7', accent: '#783f28'},
  {surface: '#e0eee3', accent: '#285b42'},
  {surface: '#ede4f6', accent: '#5b3d78'},
  {surface: '#f8edce', accent: '#72531c'},
  {surface: '#deebf5', accent: '#305c78'},
  {surface: '#f5e1e8', accent: '#813b58'},
];

function CategoryArtwork({url, accent}: {url?: string; accent: string}) {
  const [failedUrl, setFailedUrl] = useState<string>();
  return (
    <View style={s.artwork}>
      {url && failedUrl !== url ? (
        <Image source={{uri: mediaUrl(url)}} style={s.photo} onError={() => setFailedUrl(url)} />
      ) : (
        <View style={s.placeholder}>
          <Ionicons name="grid-outline" size={34} color={accent} />
        </View>
      )}
    </View>
  );
}

export default function Categories() {
  const {categoryCatalog, loading, initialLoading, error, reload} = useShop();
  const {width} = useWindowDimensions();
  const [listWidth, setListWidth] = useState(0);
  const availableWidth = listWidth || Math.min(width, 1200);
  const columns = availableWidth >= 960 ? 4 : availableWidth >= 650 ? 3 : 2;
  const cardWidth = gridCardWidth(availableWidth - gutter * 2, columns, gap);

  return (
    <Screen title="Categories" back style={s.screen} loading={initialLoading}>
      <FlatList
        key={columns}
        data={categoryCatalog.roots}
        numColumns={columns}
        onLayout={event => setListWidth(event.nativeEvent.layout.width)}
        keyExtractor={category => category._id}
        contentContainerStyle={s.list}
        columnWrapperStyle={s.row}
        refreshing={loading}
        onRefresh={reload}
        ListEmptyComponent={loading ? (
          <ActivityIndicator color={colors.primary} style={s.loading} />
        ) : (
          <EmptyState
            icon="grid-outline"
            title={error ? 'Couldn’t load categories' : 'No categories yet'}
            message={error || 'Categories will appear here when they’re available.'}
            action={error ? <Button title="Retry" variant="outline" onPress={reload} /> : undefined}
          />
        )}
        renderItem={({item, index}) => {
          const palette = palettes[index % palettes.length];

          return (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={item.name}
              onPress={() => router.push({pathname: '/(tabs)/shop', params: {category: item._id}})}
              style={({pressed}) => [s.card, {width: cardWidth, backgroundColor: palette.surface}, pressed && s.pressed]}
            >
              <CategoryArtwork url={item.imageUrl} accent={palette.accent} />
              <View style={s.caption}>
                <Text numberOfLines={2} style={[s.name, {color: palette.accent}]}>{item.name}</Text>
                <View style={[s.arrow, {backgroundColor: palette.accent}]}>
                  <Ionicons name="arrow-forward" size={15} color="white" />
                </View>
              </View>
            </Pressable>
          );
        }}
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  screen: {backgroundColor: '#f7f2ee'},
  list: {padding: gutter, paddingBottom: 32, gap},
  row: {gap},
  loading: {marginTop: 24},
  card: {borderRadius: 20, padding: 8},
  pressed: {opacity: 0.76},
  artwork: {aspectRatio: 1.35, overflow: 'hidden', borderTopLeftRadius: 14, borderTopRightRadius: 14, borderBottomLeftRadius: 14, borderBottomRightRadius: 32},
  photo: {width: '100%', height: '100%', resizeMode: 'cover'},
  placeholder: {flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff70'},
  caption: {flex: 1, minHeight: 50, paddingTop: 8, paddingLeft: 4, paddingRight: 2, gap: 6, flexDirection: 'row', alignItems: 'center'},
  name: {flex: 1, fontSize: 15, lineHeight: 18, fontWeight: '800'},
  arrow: {width: 25, height: 25, borderRadius: 13, alignItems: 'center', justifyContent: 'center'},
});
