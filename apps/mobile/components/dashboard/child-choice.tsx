import { MOTION_MS, RADIUS_PX } from '@ecole-saas/shared';
import { useEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Image, Platform, View } from 'react-native';

import { Avatar, Choice, Text, haptic, semantic, useReducedMotion } from '@klasso/ui-mobile';
import { isWebAddress } from '@/components/school-life/web-address';
import type { MyChild } from '@/lib/api/parent';

const PORTRAIT = 32;
const TRACK_PADDING = 4;
/** A parent presses it with a thumb (MASTER.md § 3). */
const SEGMENT_HEIGHT = 56;

interface ChildChoiceProps {
  pupils: MyChild[];
  chosenId: string;
  onChoose: (id: string) => void;
}

/** With several children: from one to the other without leaving the screen. */
export function ChildChoice({ pupils, chosenId, onChoose }: ChildChoiceProps) {
  const { t } = useTranslation();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={t('home.day.choose')}
      style={{
        flexDirection: 'row',
        backgroundColor: semantic.sunken,
        borderRadius: RADIUS_PX.container,
        padding: TRACK_PADDING,
      }}
    >
      {pupils.map((pupil) => (
        <Segment
          key={pupil.id}
          pupil={pupil}
          isChosen={pupil.id === chosenId}
          onChoose={onChoose}
        />
      ))}
    </View>
  );
}

interface SegmentProps extends Pick<ChildChoiceProps, 'onChoose'> {
  pupil: MyChild;
  isChosen: boolean;
}

/** One child: their portrait and their first name. The chosen one is a card on the track. */
function Segment({ pupil, isChosen, onChoose }: SegmentProps) {
  function choose() {
    if (isChosen) return;
    haptic('selection');
    onChoose(pupil.id);
  }
  return (
    <Choice
      role="tab"
      isChosen={isChosen}
      accessibilityLabel={pupil.firstName}
      onPress={choose}
      style={{
        flex: 1,
        minHeight: SEGMENT_HEIGHT - 2 * TRACK_PADDING,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        padding: 8,
        borderRadius: RADIUS_PX.control,
        backgroundColor: isChosen ? semantic.card : 'transparent',
      }}
    >
      <Portrait pupil={pupil} size={PORTRAIT} />
      <Text
        variant={isChosen ? 'hintStrong' : 'hint'}
        tone={isChosen ? 'default' : 'muted'}
        numberOfLines={1}
        style={{ flexShrink: 1 }}
      >
        {pupil.firstName}
      </Text>
    </Choice>
  );
}

/** The photo of a child, or their initials on the tint of the school: never a pastel at random. */
export function Portrait({ pupil, size }: { pupil: MyChild; size: number }) {
  const { firstName, lastName, photoUrl } = pupil;
  if (photoUrl && isWebAddress(photoUrl)) {
    return (
      <Image
        source={{ uri: photoUrl }}
        accessible={false}
        style={{
          width: size,
          height: size,
          borderRadius: RADIUS_PX.pill,
          backgroundColor: semantic.sunken,
        }}
      />
    );
  }
  return <Avatar initials={`${firstName.charAt(0)}${lastName.charAt(0)}`} size={size} />;
}

/**
 * What changes with the chosen child comes in a short fade. Not at the first display, and not at
 * all when the phone reduces animations.
 */
export function FadingIn({ of: shown, children }: { of: string; children: ReactNode }) {
  const isStill = useReducedMotion();
  const presence = useRef(new Animated.Value(1)).current;
  const first = useRef(shown);

  useEffect(() => {
    if (shown === first.current || isStill) return undefined;
    first.current = '';
    presence.setValue(0);
    const fade = Animated.timing(presence, {
      toValue: 1,
      duration: MOTION_MS.reveal,
      useNativeDriver: Platform.OS !== 'web',
    });
    fade.start();
    return () => fade.stop();
  }, [shown, isStill, presence]);

  return <Animated.View style={{ opacity: presence }}>{children}</Animated.View>;
}
