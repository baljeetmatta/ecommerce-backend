import { Ionicons } from '@expo/vector-icons';
import { useEvent, useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { mediaUrl } from '@/lib/api';

export function Video({
 url,
 active = false,
 height = 260,
 fullScreen = false,
 muted = true,
 banner = false,
 onEnd,
 children,
}: {
 url: string;
 active?: boolean;
 height?: number;
 fullScreen?: boolean;
 muted?: boolean;
 banner?: boolean;
 onEnd?: () => void;
 children?: ReactNode;
}) {
 const loop = !onEnd;
 const player = useVideoPlayer(mediaUrl(url), player => {
  player.loop = loop;
  player.muted = muted;
 });
 const { status } = useEvent(player, 'statusChange', { status: player.status });
 const buffer = useEvent(player, 'timeUpdate');
 const bufferedPosition = buffer?.bufferedPosition ?? player.bufferedPosition;
 const [playRequested, setPlayRequested] = useState(false);
 const requested = useRef(false);
 const showPlay = banner && active && !playRequested && status !== 'error';
 const duration = player.duration;
 const bufferPercent = Number.isFinite(duration) && duration > 0 && Number.isFinite(bufferedPosition) && bufferedPosition > 0
  ? Math.min(100, Math.floor(bufferedPosition / duration * 100))
  : undefined;
 const showLoader = banner && active && (status === 'idle' || status === 'loading');

 const ended = useRef(false);
 useEventListener(player, 'playToEnd', () => {
  if (!onEnd) return;
  ended.current = true;
  if (banner) {
   requested.current = false;
   setPlayRequested(false);
  }
  if (active) onEnd();
 });

 useEffect(() => { player.loop = loop; }, [player, loop]);
 useEffect(() => { player.muted = muted; }, [player, muted]);
 useEffect(() => { player.timeUpdateEventInterval = banner && active ? 0.25 : 0; }, [player, banner, active]);
 useLayoutEffect(() => {
  if (active && (!banner || requested.current)) {
   if (ended.current) {
    ended.current = false;
    player.currentTime = 0;
   }
   player.play();
  } else {
   player.pause();
  }
 }, [active, banner, player]);

 const play = () => {
  if (!active) return;
  if (ended.current) {
   ended.current = false;
   player.currentTime = 0;
  }
  requested.current = true;
  setPlayRequested(true);
  player.play();
 };

 return (
  <View style={[styles.container, {
   height: fullScreen ? '100%' : height,
   width: fullScreen ? '100%' : undefined,
   borderRadius: fullScreen || banner ? 0 : 18,
  }]}>
   <VideoView
    player={player}
    surfaceType={fullScreen || banner ? 'textureView' : undefined}
    style={styles.video}
    nativeControls={!fullScreen && !banner}
    contentFit={fullScreen || banner ? 'cover' : 'contain'}
   />
   {children}
   {(showPlay || showLoader) && <View pointerEvents="box-none" style={styles.controls}>
    <View pointerEvents="box-none" style={styles.center}>
     {showPlay && <Pressable accessibilityRole="button" accessibilityLabel="Play banner video" onPress={play} style={styles.play}>
      <Ionicons name="play" size={30} color="white" style={styles.playIcon} />
     </Pressable>}
     {showLoader && <View pointerEvents="none" style={[styles.loading, showPlay && styles.loadingBelow]}>
      <ActivityIndicator color="white" accessibilityLabel={bufferPercent === undefined ? 'Buffering video' : undefined} />
      {bufferPercent !== undefined && <Text style={styles.bufferText}>{bufferPercent}% buffered</Text>}
     </View>}
    </View>
   </View>}
  </View>
 );
}

const styles = StyleSheet.create({
 container: { backgroundColor: '#13251b', overflow: 'hidden' },
 video: { width: '100%', height: '100%' },
 controls: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
 center: { alignItems: 'center' },
 play: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,.72)' },
 playIcon: { marginLeft: 3 },
 loading: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'center', borderRadius: 16, paddingHorizontal: 9, paddingVertical: 5, backgroundColor: 'rgba(0,0,0,.72)' },
 loadingBelow: { position: 'absolute', top: '100%', marginTop: 5, minWidth: 132, justifyContent: 'center' },
 bufferText: { color: 'white', fontSize: 12, fontWeight: '600' },
});
