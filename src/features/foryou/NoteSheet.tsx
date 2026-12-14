import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { KitText } from '@/components/kit';
import { TextButton } from '@/features/auth/parts';
import { untilMidnight } from '@/features/billing/plans';
import { MAX_NOTE_LENGTH, type UserProfile } from '@/features/data';
import { fonts, useColors, useKitScale } from '@/theme';

import { Face, GradientButton, Sheet, Tag, useGlass } from './parts';

/**
 * Like with a note (Reehan, 2026-12-14): hold the ♥ on Home and this sheet slides up. The card
 * itself doesn't change. The note goes with the like; they read it in Likes you before you match.
 * Notes a day: Free 0, Standard 1, Advanced 3, Professional 5.
 */
export function NoteSheet({
  person,
  visible,
  notesLeft,
  perDay,
  now,
  onSend,
  onUpgrade,
  onClose,
}: {
  person: UserProfile | undefined;
  visible: boolean;
  notesLeft: number;
  /** The plan's notes a day (0 on Free). */
  perDay: number;
  now: number;
  onSend: (note: string) => void;
  onUpgrade: () => void;
  onClose: () => void;
}) {
  const s = useKitScale();
  const colors = useColors();
  const g = useGlass();
  const [text, setText] = useState('');
  // A fresh note each time the sheet opens for someone.
  const openFor = visible ? (person?.uid ?? null) : null;
  const [lastOpen, setLastOpen] = useState(openFor);
  if (openFor !== lastOpen) {
    setLastOpen(openFor);
    if (openFor) setText('');
  }
  if (!person) return null;
  const ideas = [
    person.bio ? 'Love your bio' : null,
    'Coffee this week?',
    person.interests[0] ? `${person.interests[0]} too!` : null,
  ].filter((x): x is string => !!x);
  const note = text.trim();

  let body: React.ReactNode;
  if (perDay === 0 || notesLeft === 0) {
    body = (
      <View style={{ gap: s(14) }}>
        <KitText
          style={{
            fontFamily: fonts.regular,
            fontSize: s(14),
            lineHeight: s(21),
            color: colors.muted,
          }}
        >
          {perDay === 0
            ? 'Notes come with Standard and up. Your like stays free: a normal tap on ♥ still likes.'
            : `That's today's ${perDay === 1 ? 'note' : `${perDay} notes`}. More in ${untilMidnight(now)}.`}
        </KitText>
        <GradientButton label="See plans" onPress={onUpgrade} />
      </View>
    );
  } else {
    body = (
      <View style={{ gap: s(12) }}>
        <View
          style={{
            borderRadius: s(18),
            borderWidth: 1,
            borderColor: g.line,
            backgroundColor: g.fill,
            padding: s(14),
          }}
        >
          <TextInput
            value={text}
            onChangeText={setText}
            maxLength={MAX_NOTE_LENGTH}
            multiline
            autoFocus
            placeholder={`Say something about ${person.name}'s profile`}
            placeholderTextColor={colors.muted}
            accessibilityLabel="Your note"
            style={{
              minHeight: s(66),
              fontFamily: fonts.regular,
              fontSize: s(15),
              lineHeight: s(22),
              color: colors.white,
              textAlignVertical: 'top',
              padding: 0,
            }}
          />
          <KitText
            style={{
              alignSelf: 'flex-end',
              fontFamily: fonts.regular,
              fontSize: s(11),
              color: colors.muted,
            }}
          >
            {`${text.length}/${MAX_NOTE_LENGTH}`}
          </KitText>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: s(8) }}>
          {ideas.map((i) => (
            <Pressable key={i} accessibilityRole="button" onPress={() => setText(i)}>
              <Tag label={i} />
            </Pressable>
          ))}
        </View>
        <View style={{ marginTop: s(4) }}>
          <GradientButton label="Send like" disabled={!note} onPress={() => onSend(note)} />
        </View>
      </View>
    );
  }

  return (
    <Sheet visible={visible} onClose={onClose}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: s(12), marginBottom: s(16) }}>
        <Face photo={person.photos[0]} size={44} />
        <View style={{ flex: 1 }}>
          <KitText style={{ fontFamily: fonts.semiBold, fontSize: s(17), color: colors.white }}>
            {`Like ${person.name} with a note`}
          </KitText>
          <KitText style={{ fontFamily: fonts.regular, fontSize: s(12), color: colors.muted }}>
            {perDay === 0
              ? 'They see it before you match'
              : `They see it before you match · ${notesLeft} left today`}
          </KitText>
        </View>
      </View>
      {body}
      <View style={{ alignItems: 'center', marginTop: s(4) }}>
        <TextButton label="Not now" onPress={onClose} />
      </View>
    </Sheet>
  );
}
