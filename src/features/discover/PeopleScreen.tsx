import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

import { KitText, ScreenBackground } from '@/components/kit';
import { BackButton } from '@/features/auth/parts';
import { photoSource } from '@/features/chat/parts';
import { NameTick } from '@/features/verify';
import { fonts, useColors, useKitScale } from '@/theme';

import { Initials } from './ActivityScreen';
import { icon, searchSvg } from './icons';
import { useActivity, useParticipants } from './store';

/** Who's going (design: Memberspage: count title, member search, 40px avatar rows). */
export function PeopleScreen({ id, myUid }: { id: string; myUid: string }) {
  const s = useKitScale();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const activity = useActivity(id);
  const people = useParticipants(id, myUid);
  const [query, setQuery] = useState('');
  const list = people.filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase()));
  const count = activity?.participantCount ?? people.length;
  const hidden = Math.max(0, count - people.length);

  return (
    <ScreenBackground blobs={false}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingTop: insets.top + s(16),
          paddingBottom: insets.bottom + s(32),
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
                fontSize: s(22),
                lineHeight: s(30),
                color: colors.white,
              }}
            >
              {`${count} going`}
            </KitText>
            {activity ? (
              <KitText
                numberOfLines={1}
                style={{ fontFamily: fonts.regular, fontSize: s(13), color: colors.muted }}
              >
                {activity.title}
              </KitText>
            ) : null}
          </View>
        </View>

        {/* Search members (design: magnifier + underline field). */}
        <View
          style={{
            marginTop: s(18),
            flexDirection: 'row',
            alignItems: 'center',
            gap: s(10),
            borderBottomWidth: 1,
            borderColor: colors.border,
            paddingBottom: s(6),
          }}
        >
          <SvgXml xml={icon(searchSvg, colors.muted)} width={s(18)} height={s(18)} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search people"
            placeholderTextColor={colors.muted}
            accessibilityLabel="Search people going"
            style={
              {
                flex: 1,
                minWidth: 0,
                fontFamily: fonts.regular,
                fontSize: s(14),
                color: colors.white,
                outlineStyle: 'none',
              } as object
            }
          />
        </View>

        <View style={{ marginTop: s(16), gap: s(16) }}>
          {list.map((p) => (
            <View key={p.uid} style={{ flexDirection: 'row', alignItems: 'center', gap: s(12) }}>
              {p.photo ? (
                <Image
                  source={photoSource(p.photo)}
                  style={{ width: s(44), height: s(44), borderRadius: s(22) }}
                />
              ) : (
                <Initials name={p.name} size={44} />
              )}
              <View style={{ flex: 1 }}>
                <NameTick verified={p.verified} size={s(15)} gap={s(6)}>
                  <KitText
                    style={{
                      fontFamily: fonts.medium,
                      fontSize: s(16),
                      lineHeight: s(24),
                      color: colors.white,
                    }}
                  >
                    {p.uid === myUid ? `${p.name} (you)` : p.name}
                  </KitText>
                </NameTick>
                <KitText
                  style={{
                    fontFamily: fonts.regular,
                    fontSize: s(12),
                    lineHeight: s(16),
                    color: colors.muted,
                  }}
                >
                  {`${p.age}`}
                </KitText>
              </View>
            </View>
          ))}
          {hidden && !query ? (
            <KitText style={{ fontFamily: fonts.regular, fontSize: s(12), color: colors.muted }}>
              {`+ ${hidden} more`}
            </KitText>
          ) : null}
        </View>
      </ScrollView>
    </ScreenBackground>
  );
}
