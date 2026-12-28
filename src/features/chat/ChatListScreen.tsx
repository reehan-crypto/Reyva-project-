import { useRouter } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';

import { KitText } from '@/components/kit';
import type { UserProfile } from '@/features/data';
import { Label } from '@/features/setup';
import { fonts, useColors, useKitScale } from '@/theme';

import { Avatar, EmptyNote, useText, TabScreen } from './parts';
import { PlanEndedCard, PlanEndedTag, planEndedFor } from './PlanEnded';
import { listTime } from './time';
import { splitChats, useMatches } from './useMatches';
import { NameTick } from '@/features/verify/VerifiedTick';
import { useNow } from '@/features/billing/store';

/** Chat tab: new matches row, then conversations with the newest message first. */
export function ChatListScreen({ me }: { me: UserProfile }) {
  const t = useText();
  const colors = useColors();
  const s = useKitScale();
  const router = useRouter();
  const items = useMatches(me);
  const { fresh, chats } = splitChats((items ?? []).filter((i) => i.other));
  const open = (id: string) => router.push(`/chat/${id}`);
  const now = useNow();
  return (
    <TabScreen tab="chat" title="Chat">
      {/* Once a Quick Meet plan runs out (milestone 16). */}
      <PlanEndedCard me={me} />
      {items && fresh.length === 0 && chats.length === 0 ? (
        <EmptyNote title="No chats yet" text="Match with someone on Home, then say hello here." />
      ) : null}
      {fresh.length ? (
        <>
          <Label top={12}>New matches</Label>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ flexDirection: 'row', gap: s(16) }}>
              {fresh.map(({ match, other }) => (
                <Pressable
                  key={match.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Chat with ${other!.name}`}
                  onPress={() => open(match.id)}
                  style={{ alignItems: 'center', gap: s(6) }}
                >
                  <Avatar photo={other!.photos[0]} size={64} ring />
                  <KitText style={[t.body, { fontSize: s(13) }]}>{other!.name}</KitText>
                </Pressable>
              ))}
            </View>
          </ScrollView>
        </>
      ) : null}
      {chats.length ? <Label>Messages</Label> : null}
      <View style={{ gap: s(4) }}>
        {chats.map(({ match, other }) => {
          const last = match.lastMessage!;
          const unread = match.unread[me.uid] ?? 0;
          const text = last.from === me.uid ? `You: ${last.text}` : last.text;
          return (
            <Pressable
              key={match.id}
              accessibilityRole="button"
              accessibilityLabel={`Chat with ${other!.name}${unread ? `, ${unread} unread` : ''}`}
              onPress={() => open(match.id)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: s(14),
                paddingVertical: s(10),
                opacity: pressed ? 0.75 : 1,
              })}
            >
              <Avatar photo={other!.photos[0]} size={56} />
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row' }}>
                  <NameTick verified={other!.verified} size={s(15)} gap={s(6)}>
                    <KitText
                      style={{ fontFamily: fonts.semiBold, fontSize: s(16), color: colors.white }}
                    >
                      {other!.name}
                    </KitText>
                  </NameTick>
                </View>
                {planEndedFor(me, match.quickMeet, now) ? (
                  <PlanEndedTag plan={match.quickMeet!} />
                ) : null}
                <KitText
                  numberOfLines={1}
                  style={{
                    fontFamily: unread ? fonts.medium : fonts.regular,
                    fontSize: s(14),
                    color: unread ? colors.white : colors.muted,
                  }}
                >
                  {text}
                </KitText>
              </View>
              <View style={{ alignItems: 'flex-end', gap: s(6) }}>
                <KitText style={[t.sub, { fontSize: s(12) }]}>{listTime(last.at)}</KitText>
                {unread ? (
                  <View
                    style={{
                      minWidth: s(22),
                      height: s(22),
                      borderRadius: s(11),
                      paddingHorizontal: s(6),
                      backgroundColor: colors.pink,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <KitText
                      style={{
                        fontFamily: fonts.semiBold,
                        fontSize: s(12),
                        color: colors.offWhite,
                      }}
                    >
                      {unread > 99 ? '99+' : unread}
                    </KitText>
                  </View>
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </TabScreen>
  );
}
