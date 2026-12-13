// Controlled editors for each profile answer. Setup shows one per step; Edit profile and
// Match preferences reuse them.
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { Chip, ChipGroup, KitText } from '@/components/kit';
import { FieldShell } from '@/features/auth/parts';
import {
  ageOn,
  flagOf,
  type Gender,
  LANGUAGES,
  NATIONALITIES,
  type NationalityPreference,
  type PhotoSource,
  type ShowMe,
} from '@/features/data';
import { fonts, useColors, useKitScale } from '@/theme';

import {
  birthdayPartDone,
  MAX_INTERESTS,
  MAX_PHOTOS,
  parseBirthday,
  type SetupDraft,
} from './draft';
import { CheckRow, Hint, Label, Option, SearchField } from './parts';

/* ---------- small pieces ---------- */

/** A kit chip that toggles on tap (selected = the kit's soft-violet chip). */
export function ToggleChip({
  label,
  on,
  onPress,
  disabled,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on, disabled: !!disabled }}
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => ({ opacity: disabled ? 0.45 : pressed ? 0.8 : 1 })}
    >
      <Chip label={label} variant={on ? 'selected' : 'outline'} />
    </Pressable>
  );
}

export function toggle(list: string[], item: string, max = Infinity) {
  if (list.includes(item)) return list.filter((x) => x !== item);
  return list.length >= max ? list : [...list, item];
}

function TextField({
  value,
  onChange,
  placeholder,
  label,
  keyboardType,
  maxLength,
  width,
  autoFocus,
  inputRef,
  onBackspaceEmpty,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  label: string;
  keyboardType?: 'number-pad' | 'default';
  maxLength?: number;
  width?: number;
  autoFocus?: boolean;
  inputRef?: React.Ref<React.ComponentRef<typeof TextInput>>;
  /** Backspace in an empty field (used to step back to the previous birthday field). */
  onBackspaceEmpty?: () => void;
}) {
  const colors = useColors();
  const s = useKitScale();
  const [focused, setFocused] = useState(false);
  return (
    <View style={width ? { width } : undefined}>
      <FieldShell focused={focused}>
        <TextInput
          accessibilityLabel={label}
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          keyboardType={keyboardType}
          maxLength={maxLength}
          autoFocus={autoFocus}
          ref={inputRef}
          onKeyPress={(e) => e.nativeEvent.key === 'Backspace' && !value && onBackspaceEmpty?.()}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={
            {
              flex: 1,
              // Without this the web input keeps its default width and spills under the next field.
              minWidth: 0,
              fontFamily: fonts.regular,
              fontSize: s(18),
              color: colors.white,
              outlineStyle: 'none',
            } as object
          }
        />
      </FieldShell>
    </View>
  );
}

/* ---------- 1. name ---------- */

export function NameEditor({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <TextField
      label="First name"
      value={value}
      onChange={onChange}
      placeholder="First name"
      maxLength={40}
    />
  );
}

/* ---------- 2. birthday ---------- */

export function BirthdayEditor({
  value,
  onChange,
}: {
  value: SetupDraft['birthday'];
  onChange: (v: SetupDraft['birthday']) => void;
}) {
  const colors = useColors();
  const s = useKitScale();
  const parsed = parseBirthday(value);
  const digits = (v: string) => v.replace(/\D/g, '');
  // Typing moves on by itself: Day → Month → Year (Reehan, 2026-12-13).
  const refs = {
    day: useRef<React.ComponentRef<typeof TextInput>>(null),
    month: useRef<React.ComponentRef<typeof TextInput>>(null),
    year: useRef<React.ComponentRef<typeof TextInput>>(null),
  };
  const set = (part: keyof SetupDraft['birthday'], v: string) => {
    const clean = digits(v);
    onChange({ ...value, [part]: clean });
    const next = part === 'day' ? 'month' : part === 'month' ? 'year' : null;
    if (next && birthdayPartDone(part, clean)) refs[next].current?.focus();
  };
  const previous = (part: keyof SetupDraft['birthday']) =>
    part === 'year' ? refs.month : part === 'month' ? refs.day : null;
  const box = (
    label: string,
    part: keyof SetupDraft['birthday'],
    w: number,
    max: number,
    ph: string,
  ) => (
    <View style={{ width: s(w) }}>
      <KitText
        style={{
          fontFamily: fonts.regular,
          fontSize: s(13),
          color: colors.muted,
          marginBottom: s(8),
        }}
      >
        {label}
      </KitText>
      <TextField
        label={label}
        value={value[part]}
        onChange={(v) => set(part, v)}
        inputRef={refs[part]}
        onBackspaceEmpty={() => previous(part)?.current?.focus()}
        keyboardType="number-pad"
        maxLength={max}
        placeholder={ph}
      />
    </View>
  );
  return (
    <>
      <View style={{ flexDirection: 'row', gap: s(12) }}>
        {box('Day', 'day', 90, 2, 'DD')}
        {box('Month', 'month', 90, 2, 'MM')}
        {box('Year', 'year', 150, 4, 'YYYY')}
      </View>
      {parsed ? <Hint>{`You're ${ageOn(parsed)}`}</Hint> : null}
    </>
  );
}

/* ---------- 3. about you ---------- */

const GENDERS: { key: Gender; label: string }[] = [
  { key: 'woman', label: 'Woman' },
  { key: 'man', label: 'Man' },
  { key: 'nonbinary', label: 'Nonbinary' },
];
const SHOW_ME: { key: ShowMe; label: string }[] = [
  { key: 'women', label: 'Women' },
  { key: 'men', label: 'Men' },
  { key: 'everyone', label: 'Everyone' },
];

export function ShowMeEditor({
  value,
  onChange,
}: {
  value: ShowMe | null;
  onChange: (v: ShowMe) => void;
}) {
  const s = useKitScale();
  return (
    <View style={{ flexDirection: 'row', gap: s(8) }}>
      {SHOW_ME.map((o) => (
        <ToggleChip
          key={o.key}
          label={o.label}
          on={value === o.key}
          onPress={() => onChange(o.key)}
        />
      ))}
    </View>
  );
}

/** "I am a" as chips, for the one-screen basics. */
export function GenderChips({
  value,
  onChange,
}: {
  value: Gender | null;
  onChange: (v: Gender) => void;
}) {
  const s = useKitScale();
  return (
    <View style={{ flexDirection: 'row', gap: s(8) }} accessibilityRole="radiogroup">
      {GENDERS.map((g) => (
        <ToggleChip
          key={g.key}
          label={g.label}
          on={value === g.key}
          onPress={() => onChange(g.key)}
        />
      ))}
    </View>
  );
}

export function AboutYouEditor({
  gender,
  showMe,
  onGender,
  onShowMe,
}: {
  gender: Gender | null;
  showMe: ShowMe | null;
  onGender: (g: Gender) => void;
  onShowMe: (v: ShowMe) => void;
}) {
  const s = useKitScale();
  return (
    <>
      <Label top={0}>I am a</Label>
      <View style={{ gap: s(10) }} accessibilityRole="radiogroup">
        {GENDERS.map((g) => (
          <Option
            key={g.key}
            label={g.label}
            selected={gender === g.key}
            onPress={() => onGender(g.key)}
          />
        ))}
      </View>
      <Label>Show me</Label>
      <ShowMeEditor value={showMe} onChange={onShowMe} />
    </>
  );
}

/* ---------- 4. nationality ---------- */

export function NationalityEditor({
  value,
  onChange,
}: {
  value: string[];
  onChange: (v: string[]) => void;
}) {
  const s = useKitScale();
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  // Picked ones stay on top; the region Reyva starts in comes first in the list.
  const list = q
    ? NATIONALITIES.filter((n) => n.name.toLowerCase().includes(q))
    : [
        ...value.map((iso) => NATIONALITIES.find((n) => n.iso === iso)).filter((n) => !!n),
        ...NATIONALITIES.filter((n) => !value.includes(n.iso)),
      ];
  return (
    <>
      <SearchField value={query} onChange={setQuery} placeholder="Search nationality" />
      <View style={{ marginTop: s(10), gap: s(2) }}>
        {list.slice(0, q ? 40 : 20).map((n) => (
          <CheckRow
            key={n.iso}
            label={n.name}
            lead={flagOf(n.iso)}
            checked={value.includes(n.iso)}
            onPress={() => onChange(toggle(value, n.iso, 5))}
          />
        ))}
        {q && !list.length ? <Hint>No matches</Hint> : null}
      </View>
    </>
  );
}

/* ---------- 5. languages ---------- */

export function LanguageEditor({
  value,
  onChange,
  search = true,
}: {
  value: string[];
  onChange: (v: string[]) => void;
  search?: boolean;
}) {
  const s = useKitScale();
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const picked = value.map((code) => LANGUAGES.find((l) => l.code === code)).filter((l) => !!l);
  const list = q
    ? LANGUAGES.filter((l) => l.name.toLowerCase().includes(q))
    : [...picked, ...LANGUAGES.slice(0, 12).filter((l) => !value.includes(l.code))];
  return (
    <>
      {search ? (
        <SearchField value={query} onChange={setQuery} placeholder="Search language" />
      ) : null}
      <View style={{ marginTop: search ? s(16) : 0 }}>
        <ChipGroup gap={10}>
          {list.map((l) => (
            <ToggleChip
              key={l.code}
              label={l.name}
              on={value.includes(l.code)}
              onPress={() => onChange(toggle(value, l.code, 10))}
            />
          ))}
        </ChipGroup>
      </View>
      {q && !list.length ? <Hint>No matches</Hint> : null}
      {value.length ? <Hint>{`${value.length} picked`}</Hint> : null}
    </>
  );
}

/* ---------- 6. photos ---------- */

const plusSvg =
  '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 5v14M5 12h14" stroke="#F7F4FF" stroke-width="2.4" stroke-linecap="round"/></svg>';
const crossSvg =
  '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M7 7l10 10M17 7 7 17" stroke="#F7F4FF" stroke-width="2.4" stroke-linecap="round"/></svg>';

export const photoSource = (p: PhotoSource) => (typeof p === 'string' ? { uri: p } : p);

/**
 * 3 × 2 photo grid. Tap + to add (uploads right away), tap a photo to make it the main one,
 * tap its × to remove it.
 */
export function PhotosEditor({
  value,
  onChange,
  upload,
}: {
  value: PhotoSource[];
  onChange: (v: PhotoSource[]) => void;
  upload: (localUri: string) => Promise<string>;
}) {
  const colors = useColors();
  const s = useKitScale();
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const tile = { width: s(110), height: s(150), borderRadius: s(18) };

  const add = async () => {
    setError(null);
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: MAX_PHOTOS - value.length,
      quality: 0.8,
    });
    if (res.canceled) return;
    const uris = res.assets.slice(0, MAX_PHOTOS - value.length).map((a) => a.uri);
    setUploading((n) => n + uris.length);
    let next = value;
    for (const uri of uris) {
      try {
        next = [...next, await upload(uri)];
        onChange(next);
      } catch {
        setError('A photo could not be uploaded. Please try again.');
      } finally {
        setUploading((n) => n - 1);
      }
    }
  };

  const slots = Array.from({ length: MAX_PHOTOS }, (_, i) => i);
  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: s(13) }}>
        {slots.map((i) => {
          const photo = value[i];
          if (photo !== undefined) {
            return (
              <View key={`p${i}`}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={i === 0 ? 'Main photo' : `Photo ${i + 1}, make main photo`}
                  onPress={() => i > 0 && onChange([photo, ...value.filter((_, j) => j !== i)])}
                >
                  <Image source={photoSource(photo)} style={tile} contentFit="cover" />
                </Pressable>
                {i === 0 ? (
                  <View
                    pointerEvents="none"
                    style={{
                      position: 'absolute',
                      left: s(8),
                      bottom: s(8),
                      paddingHorizontal: s(10),
                      height: s(24),
                      borderRadius: s(12),
                      backgroundColor: colors.chipYellow,
                      justifyContent: 'center',
                    }}
                  >
                    <KitText
                      style={{ fontFamily: fonts.medium, fontSize: s(11), color: colors.chipText }}
                    >
                      Main
                    </KitText>
                  </View>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Remove photo ${i + 1}`}
                  hitSlop={8}
                  onPress={() => onChange(value.filter((_, j) => j !== i))}
                  style={{
                    position: 'absolute',
                    top: s(6),
                    right: s(6),
                    width: s(26),
                    height: s(26),
                    borderRadius: s(13),
                    backgroundColor: '#08060ECC',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <SvgXml xml={crossSvg} width={s(14)} height={s(14)} />
                </Pressable>
              </View>
            );
          }
          const isUploading = i - value.length < uploading;
          return (
            <Pressable
              key={`e${i}`}
              accessibilityRole="button"
              accessibilityLabel="Add photo"
              disabled={isUploading}
              onPress={add}
              style={[
                tile,
                {
                  borderWidth: 2,
                  borderStyle: 'dashed',
                  borderColor: colors.border,
                  backgroundColor: colors.surface,
                  alignItems: 'center',
                  justifyContent: 'center',
                },
              ]}
            >
              {isUploading ? (
                <ActivityIndicator color={colors.violet} />
              ) : (
                <View
                  style={{
                    width: s(40),
                    height: s(40),
                    borderRadius: s(20),
                    backgroundColor: colors.violet,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <SvgXml xml={plusSvg} width={s(22)} height={s(22)} />
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
      {error ? <Hint>{error}</Hint> : null}
    </>
  );
}

/* ---------- 7. interests ---------- */

export const INTERESTS = [
  'coffee',
  'Dogs',
  'Cats',
  'Cafe hopping',
  'Arts & Crafts',
  'R&B',
  'Traveling',
  'Snorkelling',
  'Beach',
  'Cooking',
  'Photography',
  'Hiking',
  'Reading',
  'Dancing',
  'Gaming',
  'Football',
  'Movies',
  'Fitness',
];

export function InterestsEditor({
  value,
  onChange,
}: {
  value: string[];
  onChange: (v: string[]) => void;
}) {
  const full = value.length >= MAX_INTERESTS;
  return (
    <>
      <ChipGroup gap={10}>
        {INTERESTS.map((i) => (
          <ToggleChip
            key={i}
            label={i}
            on={value.includes(i)}
            disabled={full && !value.includes(i)}
            onPress={() => onChange(toggle(value, i, MAX_INTERESTS))}
          />
        ))}
      </ChipGroup>
      <Hint>{`${value.length} of ${MAX_INTERESTS} picked`}</Hint>
    </>
  );
}

/* ---------- 8. a bit more about you ---------- */

export const ABOUT_ME = [
  'Working',
  'In college',
  'No smoking',
  'No Drinking',
  'Has pets',
  'Wants kids',
];
export const LOOKING_FOR = [
  'Long-term Relationship',
  'Friendship',
  'Loyalty',
  'Kindness',
  'Emotional Intelligence',
  'Honesty',
  'Humour',
];

export function MoreEditor({
  bio,
  heightCm,
  aboutMe,
  lookingFor,
  onChange,
}: Pick<SetupDraft, 'bio' | 'heightCm' | 'aboutMe' | 'lookingFor'> & {
  onChange: (
    patch: Partial<Pick<SetupDraft, 'bio' | 'heightCm' | 'aboutMe' | 'lookingFor'>>,
  ) => void;
}) {
  const colors = useColors();
  const s = useKitScale();
  return (
    <>
      <Label top={0}>Bio</Label>
      <View
        style={{
          minHeight: s(96),
          borderRadius: s(18),
          borderWidth: 2,
          borderColor: colors.border,
          backgroundColor: colors.surface,
          paddingHorizontal: s(16),
          paddingVertical: s(12),
        }}
      >
        <TextInput
          accessibilityLabel="Bio"
          value={bio}
          onChangeText={(v) => onChange({ bio: v })}
          placeholder="A few words about you"
          placeholderTextColor={colors.muted}
          multiline
          maxLength={500}
          style={
            {
              minHeight: s(70),
              fontFamily: fonts.regular,
              fontSize: s(14),
              lineHeight: s(21),
              color: colors.white,
              textAlignVertical: 'top',
              outlineStyle: 'none',
            } as object
          }
        />
      </View>
      <Label>About me</Label>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: s(12), marginBottom: s(12) }}>
        <TextField
          label="Height in cm"
          value={heightCm}
          onChange={(v) => onChange({ heightCm: v.replace(/\D/g, '') })}
          keyboardType="number-pad"
          maxLength={3}
          placeholder="Height"
          width={s(130)}
        />
        <KitText style={{ fontFamily: fonts.regular, fontSize: s(15), color: colors.muted }}>
          cm
        </KitText>
      </View>
      <ChipGroup>
        {ABOUT_ME.map((t) => (
          <ToggleChip
            key={t}
            label={t}
            on={aboutMe.includes(t)}
            onPress={() => onChange({ aboutMe: toggle(aboutMe, t) })}
          />
        ))}
      </ChipGroup>
      <Label>I am looking for</Label>
      <ChipGroup>
        {LOOKING_FOR.map((t) => (
          <ToggleChip
            key={t}
            label={t}
            on={lookingFor.includes(t)}
            onPress={() => onChange({ lookingFor: toggle(lookingFor, t) })}
          />
        ))}
      </ChipGroup>
    </>
  );
}

/* ---------- 9. nationalities to meet ---------- */

export function NationalityPreferenceEditor({
  value,
  onChange,
}: {
  value: NationalityPreference;
  onChange: (v: NationalityPreference) => void;
}) {
  const s = useKitScale();
  const [query, setQuery] = useState('');
  const chosen = value.mode === 'only' ? value.nationalities : [];
  const q = query.trim().toLowerCase();
  const list = q
    ? NATIONALITIES.filter((n) => n.name.toLowerCase().includes(q))
    : [
        ...chosen.map((iso) => NATIONALITIES.find((n) => n.iso === iso)).filter((n) => !!n),
        ...NATIONALITIES.slice(0, 9).filter((n) => !chosen.includes(n.iso)),
      ];
  return (
    <>
      <View accessibilityRole="radiogroup" style={{ gap: s(10) }}>
        <Option
          label="Open to all nationalities"
          selected={value.mode === 'all'}
          onPress={() => onChange({ mode: 'all' })}
        />
        <Option
          label="Only the ones I choose"
          selected={value.mode === 'only'}
          onPress={() => onChange({ mode: 'only', nationalities: chosen })}
        />
      </View>
      {value.mode === 'only' ? (
        <>
          <View style={{ marginTop: s(14) }}>
            <SearchField value={query} onChange={setQuery} placeholder="Search nationality" />
          </View>
          <View style={{ marginTop: s(14) }}>
            <ChipGroup gap={10}>
              {list.slice(0, 40).map((n) => (
                <ToggleChip
                  key={n.iso}
                  label={`${flagOf(n.iso)} ${n.name}`}
                  on={chosen.includes(n.iso)}
                  onPress={() =>
                    onChange({ mode: 'only', nationalities: toggle(chosen, n.iso, 30) })
                  }
                />
              ))}
            </ChipGroup>
          </View>
          {q && !list.length ? <Hint>No matches</Hint> : null}
          {chosen.length ? <Hint>{`${chosen.length} picked`}</Hint> : null}
        </>
      ) : null}
    </>
  );
}
