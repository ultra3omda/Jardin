import { useEffect, useState } from 'react';
import { RADIUS_PX } from '@ecole-saas/shared';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button, Skeleton, Text, semantic } from '@klasso/ui-mobile';
import { getTenantBrand } from '@/lib/api/tenant';

interface TenantOption {
  slug: string;
  name: string;
}

interface TenantPickerModalProps {
  /** Whether the picker is shown. */
  visible: boolean;
  /** Slugs returned by the API (availableTenantSlugs) for the typed email. */
  slugs: string[];
  /** Called when the user picks an establishment to retry the login with. */
  onSelect: (slug: string) => void;
  /** Called when the user dismisses the picker. */
  onClose: () => void;
  /** True while a tenant-scoped login retry is in flight. */
  loading?: boolean;
}

/** What dims the sign-in under the sheet, as under every sheet of the app. */
const SCRIM = 'rgba(15,20,25,0.4)';
/** As high as the button that takes its place once the names are read. */
const NAME_HEIGHT = 48;

/**
 * Establishment picker shown when an email matches users in several tenants
 * (API returns TENANT_SLUG_REQUIRED). Resolves friendly names via the public
 * brand endpoint, falling back to the raw slug when a lookup fails.
 */
export function TenantPickerModal({
  visible,
  slugs,
  onSelect,
  onClose,
  loading = false,
}: TenantPickerModalProps) {
  const { t } = useTranslation();
  const [options, setOptions] = useState<TenantOption[]>([]);
  const [namesLoading, setNamesLoading] = useState(false);
  /** The establishment that was touched: its button turns while the login is tried again. */
  const [chosen, setChosen] = useState<string | null>(null);

  useEffect(() => {
    if (!visible || slugs.length === 0) return;
    let cancelled = false;
    setNamesLoading(true);

    Promise.allSettled(slugs.map((slug) => getTenantBrand(slug)))
      .then((results) => {
        if (cancelled) return;
        setOptions(
          results.map((res, i) => ({
            slug: slugs[i]!,
            name: res.status === 'fulfilled' ? res.value.name : slugs[i]!,
          })),
        );
      })
      .finally(() => {
        if (!cancelled) setNamesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [visible, slugs]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        onPress={loading ? undefined : onClose}
        style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: SCRIM }}
      >
        {/* Stop propagation so taps inside the card don't dismiss the modal. */}
        <Pressable
          onPress={() => {}}
          style={{
            backgroundColor: semantic.page,
            borderTopStartRadius: RADIUS_PX.floating,
            borderTopEndRadius: RADIUS_PX.floating,
            padding: 24,
            paddingBottom: 32,
            gap: 12,
          }}
        >
          <View style={{ gap: 4, marginBottom: 8 }}>
            <Text variant="section" accessibilityRole="header">
              {t('auth.schools.title')}
            </Text>
            <Text variant="hint" tone="muted">
              {t('auth.schools.subtitle')}
            </Text>
          </View>

          {namesLoading ? (
            <View style={{ gap: 8 }}>
              {slugs.map((slug) => (
                <Skeleton key={slug} height={NAME_HEIGHT} radius={RADIUS_PX.control} />
              ))}
            </View>
          ) : (
            <ScrollView style={{ maxHeight: 320 }} contentContainerStyle={{ gap: 8 }}>
              {options.map((opt) => (
                <Button
                  key={opt.slug}
                  label={opt.name}
                  variant="secondary"
                  onPress={() => {
                    setChosen(opt.slug);
                    onSelect(opt.slug);
                  }}
                  loading={loading && chosen === opt.slug}
                  disabled={loading}
                />
              ))}
            </ScrollView>
          )}

          <Button
            label={t('auth.schools.cancel')}
            variant="ghost"
            onPress={onClose}
            disabled={loading}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}
