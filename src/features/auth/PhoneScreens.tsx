import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { FlatList, Modal, Platform, Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CtaButton, KitText } from '@/components/kit';
import { colors, fonts, useKitScale } from '@/theme';

import { COUNTRIES, type Country, defaultCountry, flagOf } from './countries';
import { DEMO_CODE } from './demoService';
import { ErrorText, FieldShell, FormScreen, TextButton } from './parts';
import { auth } from './service';
import type { PhoneConfirmation } from './types';

// The pending confirmation is kept here between the number and code screens (it holds
// a native object that can't travel in route params).
let pending: { phone: string; confirmation: PhoneConfirmation } | null = null;

const CODE_LENGTH = 6;
const RESEND_SECONDS = 30;

/** Step 1: country and phone number, then "Send Code". */
export function PhoneNumberScreen() {
  const s = useKitScale();
  const router = useRouter();
  const [country, setCountry] = useState<Country>(defaultCountry);
  const [number, setNumber] = useState('');
  const [focused, setFocused] = useState(false);
  const [picking, setPicking] = useState(false);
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
    <FormScreen
      title="Your number"
      subtitle="We'll text you a 6-digit code to confirm it's you."
      footer={
        <CtaButton
          label={sending ? 'Sending…' : 'Send Code'}
          disabled={!valid || sending}
          onPress={send}
        />
      }
    >
      <View style={{ flexDirection: 'row', gap: s(10) }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Country code ${country.name} ${country.dial}`}
          onPress={() => setPicking(true)}
          style={{ width: s(112) }}
        >
          <FieldShell>
            <KitText style={[text, { lineHeight: s(24) }]}>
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

      <CountryPicker
        visible={picking}
        onClose={() => setPicking(false)}
        onPick={(c) => {
          setCountry(c);
          setPicking(false);
        }}
      />
    </FormScreen>
  );
}

function CountryPicker({
  visible,
  onClose,
  onPick,
}: {
  visible: boolean;
  onClose: () => void;
  onPick: (c: Country) => void;
}) {
  const s = useKitScale();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable
        accessibilityLabel="Close"
        onPress={onClose}
        style={{ flex: 1, backgroundColor: '#0009' }}
      />
      <View
        style={{
          maxHeight: '70%',
          backgroundColor: colors.surface,
          borderTopLeftRadius: s(24),
          borderTopRightRadius: s(24),
          borderColor: colors.border,
          borderWidth: 1,
          paddingBottom: insets.bottom,
        }}
      >
        <KitText
          accessibilityRole="header"
          style={{
            fontFamily: fonts.semiBold,
            fontSize: s(18),
            color: colors.white,
            padding: s(20),
            paddingBottom: s(8),
          }}
        >
          Choose your country
        </KitText>
        <FlatList
          data={COUNTRIES}
          keyExtractor={(c) => c.iso}
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              onPress={() => onPick(item)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                minHeight: 48,
                paddingHorizontal: s(20),
                backgroundColor: pressed ? colors.border : 'transparent',
              })}
            >
              <KitText style={{ fontSize: s(20), width: s(36) }}>{flagOf(item.iso)}</KitText>
              <KitText
                style={{ flex: 1, fontFamily: fonts.medium, fontSize: s(15), color: colors.white }}
              >
                {item.name}
              </KitText>
              <KitText style={{ fontFamily: fonts.medium, fontSize: s(15), color: colors.muted }}>
                {item.dial}
              </KitText>
            </Pressable>
          )}
        />
      </View>
    </Modal>
  );
}

/** Step 2: the 6-digit code, with resend after 30 seconds. */
export function PhoneCodeScreen() {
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
          <CtaButton
            label={verifying ? 'Checking…' : 'Verify'}
            disabled={code.length !== CODE_LENGTH || verifying}
            onPress={() => verify(code)}
          />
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
