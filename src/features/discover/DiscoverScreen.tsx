import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

import { GradientView, KitText, ScreenBackground, TabBar } from '@/components/kit';
import { useTabNav } from '@/features/chat/parts';
import { fonts, gradients, useColors, useKitScale } from '@/theme';

import { CATEGORIES } from './categories';
import { bulbSvg, chevronSvg, icon, searchSvg } from './icons';
import { ActivityCard, CategoryTile, FeaturedCard, SectionTitle } from './parts';
import { matchesSearch, upcoming } from './rules';
import { useActivities, useNow } from './store';

/**
 * Discover: the community hub (design: Search + Home Page + Events). Categories, featured
 * activities, everything coming up, and a way to suggest new ones.
 */
export function DiscoverScreen() {
  const s = useKitScale();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const onTab = useTabNav();
  const all = useActivities();
  const [query, setQuery] = useState('');
  const now = useNow();
  const loading = all === undefined;
  const list = useMemo(
    () => upcoming(all ?? [], now).filter((a) => matchesSearch(a, query)),
    [all, query, now],
  );
  const featured = list.filter((a) => a.featured);
  const open = (id: string) => router.push({ pathname: '/discover/[id]', params: { id } });

  return (
    <ScreenBackground blobs={false}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingTop: insets.top + s(24),
          paddingBottom: s(73) + insets.bottom + s(32),
        }}
      >
        <View style={{ paddingHorizontal: s(20) }}>
          <View
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
          >
            <KitText
              accessibilityRole="header"
              style={{
                fontFamily: fonts.bold,
                fontSize: s(28),
                lineHeight: s(38),
                color: colors.white,
              }}
            >
              Discover
            </KitText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Suggest an activity"
              onPress={() => router.push('/discover/suggest')}
              style={({ pressed }) => ({
                width: s(44),
                height: s(44),
                borderRadius: s(22),
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <SvgXml xml={icon(bulbSvg, colors.white)} width={s(22)} height={s(22)} />
            </Pressable>
          </View>
          <KitText
            style={{
              marginTop: s(2),
              fontFamily: fonts.regular,
              fontSize: s(14),
              lineHeight: s(21),
              color: colors.muted,
            }}
          >
            Meet people doing things you love.
          </KitText>

          {/* Search bar (design: 40 high, radius 8, magnifier + "Search"). */}
          <View
            style={{
              marginTop: s(18),
              height: s(46),
              borderRadius: s(12),
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.border,
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: s(12),
              gap: s(8),
            }}
          >
            <SvgXml xml={icon(searchSvg, colors.muted)} width={s(22)} height={s(22)} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search activities or places"
              placeholderTextColor={colors.muted}
              accessibilityLabel="Search activities"
              returnKeyType="search"
              style={
                {
                  flex: 1,
                  minWidth: 0,
                  fontFamily: fonts.regular,
                  fontSize: s(15),
                  color: colors.white,
                  outlineStyle: 'none',
                } as object
              }
            />
          </View>

          {query ? null : (
            <>
              <SectionTitle>Categories</SectionTitle>
              <View style={{ gap: s(10) }}>
                {[0, 2].map((i) => (
                  <View key={i} style={{ flexDirection: 'row', gap: s(10) }}>
                    {CATEGORIES.slice(i, i + 2).map((c) => (
                      <CategoryTile
                        key={c.id}
                        category={c}
                        onPress={() =>
                          router.push({ pathname: '/discover/category/[id]', params: { id: c.id } })
                        }
                      />
                    ))}
                  </View>
                ))}
              </View>
            </>
          )}

          {!query && featured.length ? <SectionTitle>Featured</SectionTitle> : null}
        </View>

        {!query && featured.length ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: s(20), gap: s(12) }}
          >
            {featured.map((a) => (
              <FeaturedCard key={a.id} activity={a} onPress={() => open(a.id)} />
            ))}
          </ScrollView>
        ) : null}

        <View style={{ paddingHorizontal: s(20) }}>
          <SectionTitle>{query ? `Results for “${query.trim()}”` : 'Upcoming'}</SectionTitle>
          <View style={{ gap: s(16) }}>
            {list.map((a) => (
              <ActivityCard
                key={a.id}
                activity={a}
                photoHeight={s(220)}
                onPress={() => open(a.id)}
              />
            ))}
            {loading ? (
              <ActivityIndicator color={colors.violet} style={{ marginTop: s(12) }} />
            ) : list.length === 0 ? (
              <KitText style={{ fontFamily: fonts.regular, fontSize: s(14), color: colors.muted }}>
                {query
                  ? 'Nothing matches yet. Try another word, or suggest it below.'
                  : 'New activities are on the way. Have an idea? Suggest it below.'}
              </KitText>
            ) : null}
          </View>

          {/* Suggest an activity (design: Create an event → for members, a suggestion). */}
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/discover/suggest')}
            style={({ pressed }) => ({ marginTop: s(28), opacity: pressed ? 0.9 : 1 })}
          >
            <GradientView
              gradient={gradients.bioCard}
              style={{
                borderRadius: s(20),
                padding: s(18),
                flexDirection: 'row',
                alignItems: 'center',
                gap: s(14),
              }}
            >
              <View
                style={{
                  width: s(46),
                  height: s(46),
                  borderRadius: s(23),
                  backgroundColor: '#FFFFFF26',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <SvgXml xml={icon(bulbSvg, colors.offWhite)} width={s(24)} height={s(24)} />
              </View>
              <View style={{ flex: 1 }}>
                <KitText
                  style={{
                    fontFamily: fonts.semiBold,
                    fontSize: s(16),
                    lineHeight: s(23),
                    color: colors.offWhite,
                  }}
                >
                  Suggest an activity
                </KitText>
                <KitText
                  style={{
                    fontFamily: fonts.regular,
                    fontSize: s(12),
                    lineHeight: s(18),
                    color: colors.offWhite,
                  }}
                >
                  Have an idea? Tell us and our team may set it up.
                </KitText>
              </View>
              <SvgXml xml={icon(chevronSvg, colors.offWhite)} width={s(20)} height={s(20)} />
            </GradientView>
          </Pressable>
        </View>
      </ScrollView>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
        <TabBar active="explore" onPress={onTab} />
      </View>
    </ScreenBackground>
  );
}
