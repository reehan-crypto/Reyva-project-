import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { BlurView } from 'expo-blur';
import {
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

import { KitText } from '@/components/kit';
import { fonts, useColors, useKitScale } from '@/theme';

import { COUNTRIES, type Country, defaultCountry, flagOf } from './countries';
import { DEMO_CODE } from './demoService';
import { ErrorText, FieldShell, FormScreen, PrimaryButton, TextButton } from './parts';
import { auth } from './service';
import type { PhoneConfirmation } from './types';

// The pending confirmation is kept here between the number and code screens (it holds
// a native object that can't travel in route params).
let pending: { phone: string; confirmation: PhoneConfirmation } | null = null;

const CODE_LENGTH = 6;
const RESEND_SECONDS = 30;

/** Step 1: country and phone number, then "Send Code". */
export function PhoneNumberScreen() {
  const colors = useColors();
  const s = useKitScale();
  const router = useRouter();
  const [country, setCountry] = useState<Country>(defaultCountry);
  const [number, setNumber] = useState('');
  const [focused, setFocused] = useState(false);
  const [picking, setPicking] = useState(false);
  const anchor = useRef<React.ComponentRef<typeof Pressable>>(null);
  const [anchorBox, setAnchorBox] = useState({ x: 0, y: 0, w: 0, h: 0 });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const digits = number.replace(/\D/g, '').replace(/^0+/, '');
  const valid = digits.length >= 6 && digits.length <= 14;

  const send = async () => {
    if (!valid || sending) return;
    setSending(true);
    setError(null);
    const phone = `${country.dial}${digits}`;
    try {
      pending = { phone, confirmation: await auth.sendPhoneCode(phone) };
      router.push('/phone/verify');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'We could not send the code. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const text = { fontFamily: fonts.medium, fontSize: s(17), color: colors.white };
  return (
    <FormScreen title="Your number" subtitle="We'll text you a 6-digit code to confirm it's you.">
      <View style={{ flexDirection: 'row', gap: s(10) }}>
        <Pressable
          ref={anchor}
          accessibilityRole="button"
          accessibilityLabel={`Country code ${country.name} ${country.dial}`}
          onPress={() =>
            anchor.current?.measureInWindow((x, y, w, h) => {
              setAnchorBox({ x, y, w, h });
              setPicking(true);
            })
          }
          style={{ width: s(128) }}
        >
          <FieldShell>
            <KitText numberOfLines={1} style={[text, { lineHeight: s(24) }]}>
              {flagOf(country.iso)} {country.dial}
            </KitText>
          </FieldShell>
        </Pressable>
        <View style={{ flex: 1 }}>
          <FieldShell focused={focused} error={!!error}>
            <TextInput
              accessibilityLabel="Phone number"
              value={number}
              onChangeText={(t) => setNumber(t.replace(/[^\d\s-]/g, ''))}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onSubmitEditing={send}
              placeholder="Phone number"
              placeholderTextColor={colors.muted}
              keyboardType="phone-pad"
              textContentType="telephoneNumber"
              autoComplete="tel"
              maxLength={18}
              autoFocus={Platform.OS !== 'web'}
              style={[text, { flex: 1, height: '100%', outlineStyle: 'none' } as object]}
            />
          </FieldShell>
        </View>
      </View>
      <ErrorText>{error}</ErrorText>
      {/* 8% more space around Send Code than the original 20pt. */}
      <View style={{ marginVertical: s(21.6) }}>
        <PrimaryButton
          label={sending ? 'Sending…' : 'Send Code'}
          disabled={!valid || sending}
          onPress={send}
        />
      </View>

      <CountryPicker
        visible={picking}
        anchor={anchorBox}
        selected={country.iso}
        onClose={() => setPicking(false)}
        onPick={(c) => {
          setCountry(c);
          setPicking(false);
        }}
      />
    </FormScreen>
  );
}

const ROW = 48;

/** Compact, semi-transparent dropdown under the country code field. */
function CountryPicker({
  visible,
  anchor,
  selected,
  onClose,
  onPick,
}: {
  visible: boolean;
  anchor: { x: number; y: number; w: number; h: number };
  selected: string;
  onClose: () => void;
  onPick: (c: Country) => void;
}) {
  const colors = useColors();
  const s = useKitScale();
  const { width, height } = useWindowDimensions();
  const panelW = Math.min(s(300), width - anchor.x - s(16));
  const top = anchor.y + anchor.h + s(8);
  const maxH = Math.min(s(340), height - top - s(24));
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const list = q
    ? COUNTRIES.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.dial.includes(q.replace(/^\+?/, '+')) ||
          c.iso.toLowerCase() === q,
      )
    : COUNTRIES;
  const index = Math.max(
    0,
    list.findIndex((c) => c.iso === selected),
  );
  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onShow={() => setQuery('')}
      onRequestClose={onClose}
    >
      <Pressable accessibilityLabel="Close" onPress={onClose} style={StyleSheet.absoluteFill} />
      <View
        style={{
          position: 'absolute',
          left: anchor.x,
          top,
          width: panelW,
          maxHeight: maxH,
          borderRadius: s(20),
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: `${colors.white}1F`,
          backgroundColor: 'rgba(22, 17, 31, 0.72)',
          boxShadow: `0px ${s(16)}px ${s(40)}px 0px #00000080`,
        }}
      >
        <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />
        <View
          style={{
            margin: s(8),
            marginBottom: s(2),
            height: s(42),
            borderRadius: s(12),
            backgroundColor: `${colors.white}12`,
            borderWidth: 1,
            borderColor: `${colors.white}1F`,
            justifyContent: 'center',
            paddingHorizontal: s(12),
          }}
        >
          <TextInput
            accessibilityLabel="Search country"
            value={query}
            onChangeText={setQuery}
            placeholder="Search country"
            placeholderTextColor={colors.muted}
            autoCorrect={false}
            autoFocus={Platform.OS === 'web'}
            style={
              {
                fontFamily: fonts.medium,
                fontSize: s(14),
                color: colors.white,
                outlineStyle: 'none',
              } as object
            }
          />
        </View>
        <FlatList
          data={list}
          keyboardShouldPersistTaps="handled"
          keyExtractor={(c) => c.iso}
          initialScrollIndex={q ? 0 : Math.max(0, index - 2)}
          getItemLayout={(_, i) => ({ length: ROW, offset: ROW * i, index: i })}
          contentContainerStyle={{ paddingVertical: s(6) }}
          ListEmptyComponent={
            <KitText
              style={{
                padding: s(16),
                fontFamily: fonts.medium,
                fontSize: s(14),
                color: colors.muted,
              }}
            >
              No matches
            </KitText>
          }
          renderItem={({ item }) => {
            const active = item.iso === selected;
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => onPick(item)}
                style={({ pressed }) => ({
                  height: ROW,
                  flexDirection: 'row',
                  alignItems: 'center',
                  marginHorizontal: s(6),
                  paddingHorizontal: s(12),
                  borderRadius: s(12),
                  backgroundColor: active
                    ? `${colors.violet}40`
                    : pressed
                      ? `${colors.white}14`
                      : 'transparent',
                })}
              >
                <KitText style={{ fontSize: s(18), width: s(32) }}>{flagOf(item.iso)}</KitText>
                <KitText
                  numberOfLines={1}
                  style={{
                    flex: 1,
                    fontFamily: fonts.medium,
                    fontSize: s(14),
                    color: colors.white,
                  }}
                >
                  {item.name}
                </KitText>
                <KitText style={{ fontFamily: fonts.medium, fontSize: s(14), color: colors.muted }}>
                  {item.dial}
                </KitText>
              </Pressable>
            );
          }}
        />
      </View>
    </Modal>
  );
}

/** Step 2: the 6-digit code, with resend after 30 seconds. */
export function PhoneCodeScreen() {
  const colors = useColors();
  const s = useKitScale();
  const router = useRouter();
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [code, setCode] = useState('');
  const [focused, setFocused] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(RESEND_SECONDS);

  // Opened without a pending code (e.g. reloaded): start again from the number screen.
  const [missing] = useState(() => !pending);
  useEffect(() => {
    if (missing) router.replace('/phone');
  }, [missing, router]);
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const verify = async (value: string) => {
    if (!pending || value.length !== CODE_LENGTH || verifying) return;
    setVerifying(true);
    setError(null);
    try {
      await pending.confirmation.confirm(value);
      pending = null;
      router.dismissAll();
      router.replace('/home');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That code is not right. Please try again.');
      setCode('');
    } finally {
      setVerifying(false);
    }
  };

  const resend = async () => {
    if (!pending) return;
    setError(null);
    try {
      pending = { phone: pending.phone, confirmation: await auth.sendPhoneCode(pending.phone) };
      setWait(RESEND_SECONDS);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'We could not send the code. Please try again.');
    }
  };

  return (
    <FormScreen
      title="Enter the code"
      subtitle={
        <>
          Sent to <KitText style={{ color: colors.white }}>{pending?.phone ?? ''}</KitText>
          {auth.mode === 'demo' ? `\nPreview: use ${DEMO_CODE}` : ''}
        </>
      }
      footer={
        <>
          <View style={{ alignSelf: 'stretch' }}>
            <PrimaryButton
              label={verifying ? 'Checking…' : 'Verify Code'}
              disabled={code.length !== CODE_LENGTH || verifying}
              onPress={() => verify(code)}
            />
          </View>
          <TextButton
            label={wait > 0 ? `Resend code in ${wait}s` : 'Resend code'}
            disabled={wait > 0}
            onPress={resend}
          />
        </>
      }
    >
      <Pressable
        accessibilityLabel="Verification code"
        onPress={() => input.current?.focus()}
        style={{ flexDirection: 'row', justifyContent: 'space-between' }}
      >
        {Array.from({ length: CODE_LENGTH }, (_, i) => {
          const active = focused && i === Math.min(code.length, CODE_LENGTH - 1);
          return (
            <View
              key={i}
              style={{
                width: s(48),
                height: s(58),
                borderRadius: s(18),
                backgroundColor: colors.surface,
                borderWidth: 2,
                borderColor: error ? colors.pink : active ? colors.violet : colors.border,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <KitText style={{ fontFamily: fonts.semiBold, fontSize: s(24), color: colors.white }}>
                {code[i] ?? ''}
              </KitText>
            </View>
          );
        })}
      </Pressable>
      {/* One hidden input drives the boxes, so paste and SMS autofill work. */}
      <TextInput
        ref={input}
        value={code}
        onChangeText={(t) => {
          const v = t.replace(/\D/g, '').slice(0, CODE_LENGTH);
          setCode(v);
          if (v.length === CODE_LENGTH) verify(v);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        maxLength={CODE_LENGTH}
        autoFocus
        caretHidden
        style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }}
      />
      <ErrorText>{error}</ErrorText>
    </FormScreen>
  );
}
