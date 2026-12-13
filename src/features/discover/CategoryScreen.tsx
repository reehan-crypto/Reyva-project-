import { useRouter } from 'expo-router';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { KitText, ScreenBackground, TabBar } from '@/components/kit';
import { BackButton } from '@/features/auth/parts';
import { useTabNav } from '@/features/chat/parts';
import { fonts, useColors, useKitScale } from '@/theme';

import { categoryById } from './categories';
import { ActivityCard } from './parts';
import { upcoming } from './rules';
import { useActivities, useNow } from './store';
import type { CategoryId } from './types';

/** One category's activities (design: Events page, tall photo cards). */
export function CategoryScreen({ id }: { id: CategoryId }) {
  const s = useKitScale();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const onTab = useTabNav();
  const category = categoryById(id);
  const all = useActivities();
  const now = useNow();
  const list = upcoming(all ?? [], now, id);
  return (
    <ScreenBackground blobs={false}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + s(16),
          paddingBottom: s(73) + insets.bottom + s(32),
          paddingHorizontal: s(20),
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: s(14) }}>
          <BackButton
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/discover'))}
          />
          <View style={{ flex: 1 }}>
            <KitText
              accessibilityRole="header"
              style={{
                fontFamily: fonts.bold,
                fontSize: s(24),
                lineHeight: s(32),
                color: colors.white,
              }}
            >
              {category.label}
            </KitText>
            <KitText style={{ fontFamily: fonts.regular, fontSize: s(13), color: colors.muted }}>
              {all === undefined
                ? ' '
                : list.length === 1
                  ? '1 upcoming activity'
                  : `${list.length} upcoming activities`}
            </KitText>
          </View>
        </View>
        <View style={{ gap: s(16), marginTop: s(20) }}>
          {list.map((a) => (
            <ActivityCard
              key={a.id}
              activity={a}
              photoHeight={s(400)}
              onPress={() => router.push({ pathname: '/discover/[id]', params: { id: a.id } })}
            />
          ))}
          {all === undefined ? (
            <ActivityIndicator color={colors.violet} style={{ marginTop: s(20) }} />
          ) : list.length === 0 ? (
            <KitText
              style={{
                fontFamily: fonts.regular,
                fontSize: s(14),
                color: colors.muted,
                marginTop: s(20),
              }}
            >
              Nothing planned here yet. Check back soon, or suggest an idea from Discover.
            </KitText>
          ) : null}
        </View>
      </ScrollView>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
        <TabBar active="explore" onPress={onTab} />
      </View>
    </ScreenBackground>
  );
}
