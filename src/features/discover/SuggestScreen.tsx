import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

import { KitText, ScreenBackground } from '@/components/kit';
import { ErrorText, PrimaryButton } from '@/features/auth/parts';
import { ToggleChip } from '@/features/setup/editors';
import { fonts, useColors, useKitScale } from '@/theme';

import { CATEGORIES } from './categories';
import { checkSvg, closeSvg, icon } from './icons';
import { suggestionProblem } from './rules';
import { sendSuggestion } from './store';
import type { CategoryId } from './types';

/** Suggest an activity (design: "Create an event": title, description, chips, big button). */
export function SuggestScreen({ uid }: { uid: string }) {
  const s = useKitScale();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<CategoryId | null>(null);
  const [whenWhere, setWhenWhere] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/discover'));

  const field = {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    borderRadius: s(12),
    paddingHorizontal: s(14),
    fontFamily: fonts.regular,
    fontSize: s(15),
    color: colors.white,
    outlineStyle: 'none',
  } as object;
  const label = (text: string) => (
    <KitText
      style={{
        marginTop: s(18),
        marginBottom: s(10),
        fontFamily: fonts.medium,
        fontSize: s(15),
        color: colors.white,
      }}
    >
      {text}
    </KitText>
  );

  const submit = async () => {
    const problem = suggestionProblem(title, description);
    setError(problem);
    if (problem) return;
    setBusy(true);
    try {
      await sendSuggestion(uid, {
        title: title.trim(),
        description: description.trim(),
        category,
        whenWhere: whenWhere.trim(),
      });
      setSent(true);
    } catch {
      setError("Couldn't send it. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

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
        <View
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <KitText
            accessibilityRole="header"
            style={{
              fontFamily: fonts.bold,
              fontSize: s(22),
              lineHeight: s(30),
              color: colors.white,
            }}
          >
            Suggest an activity
          </KitText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={close}
            hitSlop={10}
          >
            <SvgXml xml={icon(closeSvg, colors.white)} width={s(24)} height={s(24)} />
          </Pressable>
        </View>
        <KitText
          style={{
            marginTop: s(4),
            fontFamily: fonts.regular,
            fontSize: s(13),
            lineHeight: s(19),
            color: colors.muted,
          }}
        >
          Our team reads every idea. If we set it up, it appears in Discover for everyone.
        </KitText>

        {label('Title')}
        <TextInput
          value={title}
          onChangeText={setTitle}
          maxLength={60}
          placeholder="e.g. Kayaking around Hulhumalé"
          placeholderTextColor={colors.muted}
          accessibilityLabel="Title"
          style={[field, { height: s(50) }]}
        />
        {label('Description')}
        <TextInput
          value={description}
          onChangeText={setDescription}
          maxLength={600}
          multiline
          textAlignVertical="top"
          placeholder="What would people do? Who is it for?"
          placeholderTextColor={colors.muted}
          accessibilityLabel="Description"
          style={[field, { height: s(160), paddingTop: s(12) }]}
        />
        {label('Category')}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: s(8) }}>
          {CATEGORIES.map((c) => (
            <ToggleChip
              key={c.id}
              label={c.label}
              on={category === c.id}
              onPress={() => setCategory(category === c.id ? null : c.id)}
            />
          ))}
        </View>
        {label('When and where (optional)')}
        <TextInput
          value={whenWhere}
          onChangeText={setWhenWhere}
          maxLength={120}
          placeholder="e.g. Saturday mornings, Hulhumalé beach"
          placeholderTextColor={colors.muted}
          accessibilityLabel="When and where"
          style={[field, { height: s(50) }]}
        />
        <ErrorText>{error}</ErrorText>
        <View style={{ marginTop: s(24) }}>
          <PrimaryButton
            label={busy ? 'Sending…' : 'Send suggestion'}
            disabled={busy}
            onPress={submit}
          />
        </View>
      </ScrollView>

      {/* Confirmation (design: "Scheduled" card). */}
      <Modal transparent visible={sent} animationType="fade" onRequestClose={close}>
        <View
          style={{
            flex: 1,
            backgroundColor: '#08060EB3',
            alignItems: 'center',
            justifyContent: 'center',
            padding: s(28),
          }}
        >
          <View
            style={{
              alignSelf: 'stretch',
              borderRadius: s(24),
              padding: s(24),
              alignItems: 'center',
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.border,
              gap: s(10),
            }}
          >
            <View
              style={{
                width: s(56),
                height: s(56),
                borderRadius: s(28),
                backgroundColor: `${colors.violet}33`,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <SvgXml xml={icon(checkSvg, colors.violet)} width={s(28)} height={s(28)} />
            </View>
            <KitText style={{ fontFamily: fonts.bold, fontSize: s(20), color: colors.white }}>
              Suggestion sent
            </KitText>
            <KitText
              style={{
                fontFamily: fonts.regular,
                fontSize: s(14),
                lineHeight: s(21),
                color: colors.muted,
                textAlign: 'center',
              }}
            >
              Thanks! Our team will take a look.
            </KitText>
            <View style={{ alignSelf: 'stretch', marginTop: s(8) }}>
              <PrimaryButton
                label="Back to Discover"
                onPress={() => {
                  setSent(false);
                  close();
                }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </ScreenBackground>
  );
}
