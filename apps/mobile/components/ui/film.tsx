import { Ionicons } from '@expo/vector-icons';
import { useEvent } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Image, Pressable, StyleSheet, View } from 'react-native';

import { colors, semantic } from '@klasso/ui-mobile';
import { FILMS, type FilmName } from '@/lib/illustrations';

/** Side of the round sign that says whether the film plays, in points. */
const SIGN_SIDE = 44;
/** How close to its end a film is over, in seconds. */
const END_MARGIN = 0.1;

interface FilmProps {
  name: FilmName;
  /** What a press does, for a screen reader: stop the film, or start it again. */
  pauseLabel: string;
  playLabel: string;
}

/**
 * A short film of Klasso, without sound, that fills the place it is given. It only decorates
 * the text beside it. It never starts by itself for somebody who asked their phone for less
 * movement, and a press stops it or starts it again.
 */
export function Film({ name, pauseLabel, playLabel }: FilmProps) {
  const { film, firstFrame, loops } = FILMS[name];
  const player = useVideoPlayer(film, (created) => {
    created.loop = loops;
    created.muted = true;
  });
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  const [hasFrame, setHasFrame] = useState(false);

  useEffect(() => {
    let isShown = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((isReduced) => {
      if (isShown && !isReduced) player.play();
    });
    return () => {
      isShown = false;
    };
  }, [player]);

  function toggle() {
    if (isPlaying) return player.pause();
    // A film that plays once stays on its last frame: it starts again from the first.
    if (player.duration > 0 && player.currentTime >= player.duration - END_MARGIN) {
      return player.replay();
    }
    return player.play();
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={isPlaying ? pauseLabel : playLabel}
      onPress={toggle}
      style={{ flex: 1 }}
    >
      <VideoView
        player={player}
        nativeControls={false}
        allowsPictureInPicture={false}
        contentFit="cover"
        onFirstFrameRender={() => setHasFrame(true)}
        style={StyleSheet.absoluteFill}
      />
      {hasFrame ? null : (
        <Image
          source={firstFrame}
          resizeMode="cover"
          accessible={false}
          style={{ ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' }}
        />
      )}
      <View
        style={{
          position: 'absolute',
          bottom: 12,
          end: 12,
          width: SIGN_SIDE,
          height: SIGN_SIDE,
          borderRadius: SIGN_SIDE / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: semantic.night,
          opacity: 0.75,
        }}
      >
        <Ionicons name={isPlaying ? 'pause' : 'play'} size={18} color={colors.white} />
      </View>
    </Pressable>
  );
}
