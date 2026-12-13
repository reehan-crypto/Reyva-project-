import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import { KitText } from '@/components/kit';
import { TextButton } from '@/features/auth/parts';
import { backend, type UserProfile } from '@/features/data';
import { Hint, SettingsFrame } from '@/features/setup';
import { fonts, useColors, useKitScale } from '@/theme';

import { Avatar, confirmAction } from './parts';
import { profileOf } from './useMatches';

type Row = { uid: string; profile: UserProfile | null };

/** My profile → Blocked people: everyone you blocked, with Unblock. */
export function BlockedScreen({ me }: { me: UserProfile }) {
  const colors = useColors();
  const s = useKitScale();
  const [rows, setRows] = useState<Row[] | null>(null);

  const fetchRows = useCallback(
    async () =>
      Promise.all(
        (await backend.blocked(me.uid)).map(async (uid) => ({
          uid,
          profile: await profileOf(uid),
        })),
      ),
    [me.uid],
  );
  useEffect(() => {
    let live = true;
    fetchRows()
      .catch(() => [])
      .then((r) => live && setRows(r));
    return () => {
      live = false;
    };
  }, [fetchRows]);

  const unblock = (row: Row) =>
    confirmAction(
      `Unblock ${row.profile?.name ?? 'this person'}?`,
      'You may see each other on Reyva again. Your old chat stays deleted.',
      'Unblock',
      async () => {
        await backend.unblock(me.uid, row.uid).catch(() => undefined);
        setRows(await fetchRows().catch(() => []));
      },
    );

  return (
    <SettingsFrame title="Blocked people">
      {rows && rows.length === 0 ? (
        <Hint>
          {"You haven't blocked anyone. People you block can't see you and you can't see them."}
        </Hint>
      ) : null}
      <View style={{ marginTop: s(16) }}>
        {(rows ?? []).map((row) => (
          <View
            key={row.uid}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: s(14),
              paddingVertical: s(10),
              borderBottomWidth: 1,
              borderColor: colors.border,
            }}
          >
            <Avatar photo={row.profile?.photos[0]} size={48} />
            <KitText
              style={{ flex: 1, fontFamily: fonts.semiBold, fontSize: s(16), color: colors.white }}
            >
              {row.profile?.name ?? 'Deleted account'}
            </KitText>
            <TextButton label="Unblock" onPress={() => unblock(row)} />
          </View>
        ))}
      </View>
    </SettingsFrame>
  );
}
