import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

import { KitText, ScreenBackground } from '@/components/kit';
import { ctaArrowSvg } from '@/components/kit/icons';
import { BackButton } from '@/features/auth/parts';
import {
  backend,
  type ChatMessage,
  MAX_MESSAGE_LENGTH,
  PLAN_INFO,
  type UserProfile,
} from '@/features/data';
import { fonts, useColors, useKitScale } from '@/theme';

import { Avatar, useText } from './parts';
import { planEndedFor } from './PlanEnded';
import { SafetySheet } from './SafetySheet';
import { dayMonth, needsSeparator, separatorTime } from './time';
import { useMatches } from './useMatches';
import { NameTick } from '@/features/verify/VerifiedTick';
import { useNow } from '@/features/billing/store';

const moreSvg =
  '<svg width="24" height="24" viewBox="0 0 24 24" fill="#F7F4FF" xmlns="http://www.w3.org/2000/svg"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';

/** Quick replies that help plan the meet (they fill the message field; nothing sends by itself). */
const QUICK_REPLIES = {
  quick: ['Free in an hour?', 'Where are you now?', 'Running late'],
  casual: ['Walk by the beach?', 'Share a place', 'Running late'],
  coffee: ['Coffee at 7?', 'Share a café', 'Running late'],
  dinner: ['Dinner at 8?', 'Share a place', 'Running late'],
} as const;

/** One chat: live messages, "Seen", message field and send button. */
export function ConversationScreen({ me, matchId }: { me: UserProfile; matchId: string }) {
  const t = useText();
  const colors = useColors();
  const s = useKitScale();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const items = useMatches(me);
  const item = items?.find((i) => i.match.id === matchId);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/chat'));

  useEffect(() => backend.onMessages(matchId, setMessages), [matchId]);

  // Opening the chat (and each new message while it's open) clears the unread count.
  const unread = item?.match.unread[me.uid] ?? 0;
  const lastAt = messages.at(-1)?.at;
  const open = !!item;
  useEffect(() => {
    if (open) backend.markRead(matchId, me.uid).catch(() => undefined);
  }, [matchId, me.uid, lastAt, unread, open]);

  // The match ended (unmatched, blocked or hidden): leave the chat.
  const ended = items !== null && !item;
  useEffect(() => {
    if (ended) router.replace('/chat');
  }, [ended, router]);

  const send = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setError(null);
    try {
      await backend.sendMessage(matchId, me.uid, text);
      setDraft('');
    } catch {
      setError('Your message was not sent. Please try again.');
    }
    setSending(false);
  };

  const other = item?.other;
  const plan = item?.match.quickMeet;
  const now = useNow();
  const seenAt = item ? item.match.seen[item.otherUid] : undefined;
  const lastMine = [...messages].reverse().find((m) => m.from === me.uid);
  const lastIsMine = messages.at(-1)?.from === me.uid;
  const seen = lastIsMine && lastMine && seenAt !== undefined && seenAt >= lastMine.at;

  return (
    <ScreenBackground blobs={false}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View
          style={{
            paddingTop: insets.top + s(16),
            paddingBottom: s(14),
            paddingHorizontal: s(20),
            flexDirection: 'row',
            alignItems: 'center',
            gap: s(12),
            borderBottomWidth: 1,
            borderColor: colors.border,
          }}
        >
          <BackButton onPress={back} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={other ? `${other.name}'s profile` : 'Profile'}
            onPress={() => router.push(`/person/${matchId}`)}
            style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: s(12) }}
          >
            <Avatar photo={other?.photos[0]} size={44} />
            <View style={{ flex: 1 }}>
              <NameTick verified={other?.verified} size={s(16)} gap={s(6)}>
                <KitText
                  style={{ fontFamily: fonts.semiBold, fontSize: s(17), color: colors.white }}
                >
                  {other?.name ?? ''}
                </KitText>
              </NameTick>
              {plan ? (
                <KitText
                  style={{
                    fontFamily: fonts.medium,
                    fontSize: s(12),
                    color: PLAN_INFO[plan].color,
                  }}
                >
                  {planEndedFor(me, plan, now)
                    ? `${PLAN_INFO[plan].name} · plan ended`
                    : `${PLAN_INFO[plan].name} · matched ${dayMonth(item!.match.createdAt)}`}
                </KitText>
              ) : (
                <KitText style={[t.sub, { fontSize: s(12) }]}>
                  {item ? `Matched on ${dayMonth(item.match.createdAt)}` : ''}
                </KitText>
              )}
            </View>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Hide and Report"
            hitSlop={10}
            disabled={!other}
            onPress={() => setSheet(true)}
          >
            <SvgXml xml={moreSvg.replace('#F7F4FF', colors.white)} width={s(24)} height={s(24)} />
          </Pressable>
        </View>

        <ScrollView
          ref={scroll}
          style={{ flex: 1 }}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
          contentContainerStyle={{ padding: s(20), gap: s(10), flexGrow: 1 }}
        >
          {plan ? (
            // Quick Meet chats: safety tips at the top (Reehan approved, 2026-12-14).
            <View
              style={{
                borderRadius: s(18),
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.surface,
                padding: s(14),
                gap: s(4),
              }}
            >
              <KitText style={{ fontFamily: fonts.semiBold, fontSize: s(14), color: colors.white }}>
                Before you meet
              </KitText>
              <KitText style={[t.sub, { fontSize: s(13), lineHeight: s(19) }]}>
                Meet somewhere public, tell a friend where you’re going, and use Hide and Report
                from the menu if anything feels off.
              </KitText>
            </View>
          ) : null}
          {messages.length === 0 && other ? (
            <KitText style={[t.sub, { fontSize: s(14), textAlign: 'center', marginTop: s(40) }]}>
              {`You matched with ${other.name}. Say hello!`}
            </KitText>
          ) : null}
          {messages.map((m, i) => {
            const mine = m.from === me.uid;
            return (
              <View key={m.id} style={{ alignItems: mine ? 'flex-end' : 'flex-start' }}>
                {needsSeparator(m.at, messages[i - 1]?.at) ? (
                  <KitText
                    style={[t.sub, { fontSize: s(11), alignSelf: 'center', marginVertical: s(6) }]}
                  >
                    {separatorTime(m.at)}
                  </KitText>
                ) : null}
                <View
                  style={{
                    maxWidth: s(280),
                    paddingHorizontal: s(16),
                    paddingVertical: s(11),
                    borderRadius: s(20),
                    borderBottomRightRadius: mine ? s(6) : s(20),
                    borderBottomLeftRadius: mine ? s(20) : s(6),
                    backgroundColor: mine ? colors.violet : colors.surface,
                    borderWidth: mine ? 0 : 1,
                    borderColor: colors.border,
                  }}
                >
                  <KitText
                    selectable
                    style={[
                      t.body,
                      { fontSize: s(15), lineHeight: s(22) },
                      mine && { color: colors.offWhite },
                    ]}
                  >
                    {m.text}
                  </KitText>
                </View>
              </View>
            );
          })}
          {seen ? (
            <KitText style={[t.sub, { fontSize: s(11), alignSelf: 'flex-end' }]}>Seen</KitText>
          ) : null}
        </ScrollView>

        {plan && messages.length < 6 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingHorizontal: s(16), gap: s(8) }}
            style={{ flexGrow: 0 }}
          >
            {QUICK_REPLIES[plan].map((r) => (
              <Pressable
                key={r}
                accessibilityRole="button"
                onPress={() => setDraft(r)}
                style={({ pressed }) => ({
                  height: s(34),
                  paddingHorizontal: s(14),
                  borderRadius: s(17),
                  borderWidth: 1,
                  borderColor: colors.border,
                  justifyContent: 'center',
                  opacity: pressed ? 0.8 : 1,
                })}
              >
                <KitText style={{ fontFamily: fonts.medium, fontSize: s(13), color: colors.white }}>
                  {r}
                </KitText>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}
        {error ? (
          <KitText style={{ color: colors.pink, fontSize: s(13), paddingHorizontal: s(24) }}>
            {error}
          </KitText>
        ) : null}
        <View
          style={{
            paddingHorizontal: s(16),
            paddingTop: s(10),
            paddingBottom: insets.bottom + s(16),
            flexDirection: 'row',
            gap: s(10),
            alignItems: 'flex-end',
          }}
        >
          <View
            style={{
              flex: 1,
              minHeight: s(54),
              borderRadius: s(27),
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.border,
              justifyContent: 'center',
              paddingHorizontal: s(20),
              paddingVertical: s(8),
            }}
          >
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Type a message…"
              placeholderTextColor={colors.muted}
              maxLength={MAX_MESSAGE_LENGTH}
              // Phones: Return adds a line and the button sends. Web preview: Enter sends.
              multiline={Platform.OS !== 'web'}
              accessibilityLabel="Message"
              onSubmitEditing={send}
              style={
                {
                  fontFamily: fonts.regular,
                  fontSize: s(15),
                  lineHeight: s(21),
                  color: colors.white,
                  maxHeight: s(110),
                  outlineStyle: 'none',
                } as object
              }
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Send"
            disabled={!draft.trim() || sending}
            onPress={send}
            style={({ pressed }) => ({
              width: s(54),
              height: s(54),
              borderRadius: s(27),
              backgroundColor: colors.violet,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: !draft.trim() || sending ? 0.5 : pressed ? 0.85 : 1,
            })}
          >
            <View>
              <SvgXml xml={ctaArrowSvg} width={s(18)} height={s(16.5)} />
            </View>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
      {other ? (
        <SafetySheet
          me={me}
          person={other}
          matchId={matchId}
          visible={sheet}
          onClose={() => setSheet(false)}
          onDone={() => {
            setSheet(false);
            router.replace('/chat');
          }}
        />
      ) : null}
    </ScreenBackground>
  );
}
