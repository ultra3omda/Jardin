import { RADIUS_PX } from '@ecole-saas/shared';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Card, Icon, Tap, Text, semantic } from '@klasso/ui-mobile';
import type { TenantType } from '@/lib/auth/types';
import { familyShortcuts, type FamilyShortcut } from '@/lib/family-shortcuts';
import { useOpenScreen } from '@/lib/open-screen';
import { SectionTitle } from './section-title';

/** A parent presses a line with a thumb (MASTER.md § 3). */
const ROW_HEIGHT = 64;
const MARK = 40;

/** Every other screen that a parent may open, those of every day first: a list, not a grid. */
export function Shortcuts({ school }: { school: TenantType }) {
  const { t } = useTranslation();
  return (
    <>
      <SectionTitle>{t('home.shortcuts.title')}</SectionTitle>
      <Card style={{ paddingVertical: 0 }}>
        {familyShortcuts(school).map((shortcut, index) => (
          <Fragment key={shortcut.route}>
            {index > 0 ? <View style={{ height: 1, backgroundColor: semantic.hairline }} /> : null}
            <Shortcut {...shortcut} />
          </Fragment>
        ))}
      </Card>
    </>
  );
}

function Shortcut({ route, label, icon }: FamilyShortcut) {
  const { t } = useTranslation();
  const openScreen = useOpenScreen();
  const name = t(label);
  return (
    <Tap
      onPress={() => openScreen(route)}
      accessibilityLabel={name}
      style={{
        minHeight: ROW_HEIGHT,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 8,
        borderRadius: RADIUS_PX.control,
      }}
    >
      <View
        style={{
          width: MARK,
          height: MARK,
          borderRadius: RADIUS_PX.control,
          backgroundColor: semantic.sunken,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name={icon} />
      </View>
      <Text style={{ flex: 1 }}>{name}</Text>
      <Icon name="forward" tone="muted" />
    </Tap>
  );
}
