import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { KitText } from '@/components/kit';
import { photoSource } from '@/features/chat/parts';
import { fonts, useColors, useKitScale } from '@/theme';

import { categoryById } from './categories';
import { calendarSvg, icon, pinSvg, usersSvg } from './icons';
import { shortDate, spotsLeft, whenLine } from './rules';
import type { Activity, Category } from './types';

/* Layouts follow Reehan's Socialize design (Figma: Search, Home Page, Events, Space Profile,
   Memberspage, Create an event) in Reyva's colours, Poppins type and kit scale. */

/** Category slab (design: Interest slab, 171 × 96, radius 16, photo with a tint). */
export function CategoryTile({ category, onPress }: { category: Category; onPress: () => void }) {
  const s = useKitScale();
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={category.label}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        height: s(96),
        borderRadius: s(16),
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Image
        source={photoSource(category.cover)}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
      />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: '#08060E66' }]} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: `${colors.violet}33` }]} />
      <KitText
        style={{
          fontFamily: fonts.semiBold,
          fontSize: s(16),
          lineHeight: s(24),
          color: colors.offWhite,
          textAlign: 'center',
          paddingHorizontal: s(8),
        }}
      >
        {category.label}
      </KitText>
    </Pressable>
  );
}

/** Small round tag on a photo (design: "Active Tag", #0000004D, radius 12). */
export function PhotoTag({ children }: { children: string }) {
  const s = useKitScale();
  const colors = useColors();
  return (
    <View
      style={{
        position: 'absolute',
        left: s(8),
        top: s(8),
        paddingHorizontal: s(8),
        height: s(20),
        borderRadius: s(12),
        backgroundColor: '#0000004D',
        justifyContent: 'center',
      }}
    >
      <KitText
        style={{
          fontFamily: fonts.medium,
          fontSize: s(10),
          lineHeight: s(14),
          color: colors.offWhite,
        }}
      >
        {children}
      </KitText>
    </View>
  );
}

/** Featured card (design: "Trending Now" Space Card, 186 wide, cover 93 high). */
export function FeaturedCard({ activity, onPress }: { activity: Activity; onPress: () => void }) {
  const s = useKitScale();
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={activity.title}
      onPress={onPress}
      style={({ pressed }) => ({
        width: s(186),
        borderRadius: s(12),
        overflow: 'hidden',
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View style={{ height: s(93) }}>
        <Image
          source={photoSource(activity.images[0]?.thumb)}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
        />
        <PhotoTag>{`${activity.participantCount} going`}</PhotoTag>
      </View>
      <View style={{ padding: s(10), gap: s(4) }}>
        <KitText
          numberOfLines={1}
          style={{
            fontFamily: fonts.semiBold,
            fontSize: s(14),
            lineHeight: s(21),
            color: colors.white,
          }}
        >
          {activity.title}
        </KitText>
        <KitText
          numberOfLines={1}
          style={{
            fontFamily: fonts.regular,
            fontSize: s(10),
            lineHeight: s(14),
            color: colors.muted,
          }}
        >
          {`${shortDate(activity.startsAt)} • ${categoryById(activity.category).label}`}
        </KitText>
        <KitText
          numberOfLines={3}
          style={{
            fontFamily: fonts.regular,
            fontSize: s(12),
            lineHeight: s(18),
            color: colors.white,
            opacity: 0.85,
          }}
        >
          {activity.description}
        </KitText>
      </View>
    </Pressable>
  );
}

/** Photos you can swipe through, with the design's small page dots under them. */
export function ImagePager({
  images,
  height,
  width,
  radius = 0,
  fade = false,
  full = false,
}: {
  images: Activity['images'];
  height: number;
  width: number;
  radius?: number;
  /** The design's bottom fade (transparent from 56% to black) on event card photos. */
  fade?: boolean;
  /** Use full-size images (details screen) instead of thumbnails. */
  full?: boolean;
}) {
  const s = useKitScale();
  const colors = useColors();
  const [page, setPage] = useState(0);
  const slide = (img: Activity['images'][number], i: number) => (
    <View key={i} style={{ width, height }}>
      <Image
        source={photoSource(full ? img.full : img.thumb)}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        accessibilityIgnoresInvertColors
      />
      {fade ? (
        <LinearGradient
          colors={['#00000000', '#000000']}
          locations={[0.564, 1]}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
    </View>
  );
  return (
    <View>
      {images.length > 1 ? (
        // Horizontal pager for 2-3 covers. Vertical drags pass through to the
        // screen's scroll (direction lock on iOS, nested scroll on Android).
        <View style={{ width, height, borderRadius: radius, overflow: 'hidden' }}>
          <ScrollView
            horizontal
            pagingEnabled
            directionalLockEnabled
            nestedScrollEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
            onScroll={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
            scrollEventThrottle={64}
            style={{ width, height }}
          >
            {images.map((img, i) => slide(img, i))}
          </ScrollView>
        </View>
      ) : (
        // One cover: a plain view, so nothing can capture the drag. (A disabled
        // ScrollView sets touch-action: none on web, which blocked page scrolling.)
        <View style={{ width, height, borderRadius: radius, overflow: 'hidden' }}>
          {images[0] ? slide(images[0], 0) : null}
        </View>
      )}
      {images.length > 1 ? (
        <View
          style={{ flexDirection: 'row', gap: s(4), alignSelf: 'center', marginTop: s(8) }}
          accessibilityLabel={`Photo ${page + 1} of ${images.length}`}
        >
          {images.map((_, i) => (
            <View
              key={i}
              style={{
                width: i === page ? s(12) : s(5),
                height: s(5),
                borderRadius: s(3),
                backgroundColor: i === page ? colors.pink : colors.muted,
                opacity: i === page ? 1 : 0.5,
              }}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Icon + text row (design: Date & Time / Location rows, 16 icon, 12 text). */
export function InfoRow({ svg, text, strong }: { svg: string; text: string; strong?: boolean }) {
  const s = useKitScale();
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: s(8) }}>
      <SvgXml xml={icon(svg, strong ? colors.pink : colors.muted)} width={s(16)} height={s(16)} />
      <KitText
        numberOfLines={1}
        style={{
          flex: 1,
          fontFamily: strong ? fonts.medium : fonts.regular,
          fontSize: s(12),
          lineHeight: s(16),
          color: strong ? colors.white : colors.muted,
        }}
      >
        {text}
      </KitText>
    </View>
  );
}

export const goingLine = (a: Activity) => {
  const left = spotsLeft(a);
  if (left === 0) return `${a.participantCount} going • Full`;
  return left === null
    ? `${a.participantCount} going`
    : `${a.participantCount} going • ${left} spots left`;
};

/** Activity card (design: Events "Event Card": photo pager, dots, title, date, place). */
export function ActivityCard({
  activity,
  onPress,
  photoHeight,
}: {
  activity: Activity;
  onPress: () => void;
  photoHeight: number;
}) {
  const s = useKitScale();
  const colors = useColors();
  const [width, setWidth] = useState(0);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${activity.title}, ${whenLine(activity.startsAt, activity.endsAt)}, ${activity.location.name}`}
      onPress={onPress}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={({ pressed }) => ({
        borderRadius: s(16),
        overflow: 'hidden',
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        paddingBottom: s(16),
        boxShadow: `0px ${s(4)}px ${s(28)}px 0px #00000040`,
        opacity: pressed ? 0.9 : 1,
      })}
    >
      {width ? (
        <View>
          <ImagePager images={activity.images} width={width - 2} height={photoHeight} fade />
          <PhotoTag>{categoryById(activity.category).label}</PhotoTag>
        </View>
      ) : (
        <View style={{ height: photoHeight }} />
      )}
      <View style={{ paddingLeft: s(16), paddingRight: s(8), marginTop: s(10), gap: s(8) }}>
        <KitText
          style={{
            fontFamily: fonts.semiBold,
            fontSize: s(16),
            lineHeight: s(23),
            color: colors.white,
          }}
        >
          {activity.title}
        </KitText>
        <InfoRow svg={calendarSvg} text={whenLine(activity.startsAt, activity.endsAt)} />
        <InfoRow svg={pinSvg} text={activity.location.name} />
        <InfoRow svg={usersSvg} text={goingLine(activity)} strong />
      </View>
    </Pressable>
  );
}

/** Section heading (design: 20 Regular titles such as "Upcoming Offline Events"). */
export function SectionTitle({
  children,
  action,
  onAction,
}: {
  children: string;
  action?: string;
  onAction?: () => void;
}) {
  const s = useKitScale();
  const colors = useColors();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: s(28),
        marginBottom: s(14),
      }}
    >
      <KitText
        accessibilityRole="header"
        style={{
          fontFamily: fonts.semiBold,
          fontSize: s(20),
          lineHeight: s(30),
          color: colors.white,
        }}
      >
        {children}
      </KitText>
      {action ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={8}>
          <KitText style={{ fontFamily: fonts.medium, fontSize: s(13), color: colors.pink }}>
            {action}
          </KitText>
        </Pressable>
      ) : null}
    </View>
  );
}
