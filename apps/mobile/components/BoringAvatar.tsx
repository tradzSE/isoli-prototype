import { useMemo } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { resolveMediaUrl } from '../services/api';

const BORING_PALETTES = [
  ['#92A1C6', '#146A7C', '#F0AB3D', '#C271B4', '#C20D90'],
  ['#264653', '#2A9D8F', '#E9C46A', '#F4A261', '#E76F51'],
  ['#0F6B3E', '#16A34A', '#F59E0B', '#E6F4EC', '#1E293B'],
  ['#0A0310', '#49007E', '#FF005B', '#FF7D10', '#FFB238'],
  ['#5E412F', '#FCEBB6', '#78C0A8', '#F07818', '#F0A830'],
  ['#4ECDC4', '#556270', '#C7F464', '#FF6B6B', '#C44D58'],
];

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash << 5) - hash + input.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function getDigit(num: number, ntn: number): number {
  return Math.floor((num / Math.pow(10, ntn)) % 10);
}

function getUnit(num: number, range: number, index?: number): number {
  const value = num % range;
  if (index && getDigit(num, index) % 2 === 0) {
    return -value;
  }
  return value;
}

function getContrastColor(hex: string): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const yiq = (r * 299 + g * 587 + b * 114) / 1000;
  return yiq >= 135 ? '#0F172A' : '#FFFFFF';
}

interface UserAvatarProps {
  seed?: string;
  name?: string;
  photoUrl?: string | null;
  size?: number;
}

export function UserAvatar({
  seed,
  name,
  photoUrl,
  size = 40,
}: UserAvatarProps) {
  const resolvedPhoto = resolveMediaUrl(photoUrl ?? null);

  const beam = useMemo(() => {
    const key = (seed || name || 'isoli-user').trim();
    const num = hashString(key);
    const palette = BORING_PALETTES[num % BORING_PALETTES.length];
    const wrapperColor = palette[num % palette.length];
    const bgColor = palette[(num + 2) % palette.length];
    const faceColor = getContrastColor(wrapperColor);

    const preX = getUnit(num, 10, 1);
    const wrapperTranslateX = preX < 5 ? preX + 8 : preX;
    const preY = getUnit(num, 10, 2);
    const wrapperTranslateY = preY < 5 ? preY + 8 : preY;

    return {
      bgColor,
      wrapperColor,
      faceColor,
      wrapperTranslateX: (wrapperTranslateX / 36) * size * 0.25,
      wrapperTranslateY: (wrapperTranslateY / 36) * size * 0.25,
      wrapperRotate: getUnit(num, 360),
      wrapperScale: 1 + getUnit(num, 3) / 12,
      isCircle: getDigit(num, 1) % 2 === 0,
      isMouthOpen: getDigit(num, 2) % 2 === 0,
      eyeSpread: (getUnit(num, 5) / 36) * size * 0.35,
      faceTranslateX: (getUnit(num, 8, 1) / 36) * size * 0.35,
      faceTranslateY: (getUnit(num, 8, 2) / 36) * size * 0.35,
      faceRotate: getUnit(num, 10, 3),
    };
  }, [name, seed, size]);

  if (resolvedPhoto) {
    return (
      <Image
        source={{ uri: resolvedPhoto }}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: '#E2E8F0',
        }}
      />
    );
  }

  const eyeWidth = Math.max(2.2, size * 0.08);
  const eyeHeight = Math.max(3.4, size * 0.14);
  const eyeGap = Math.max(4, size * 0.22 + beam.eyeSpread);
  const mouthWidth = Math.max(7, size * 0.28);
  const mouthHeight = beam.isMouthOpen
    ? Math.max(4, size * 0.14)
    : Math.max(2.2, size * 0.06);

  return (
    <View
      style={[
        styles.circle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: beam.bgColor,
        },
      ]}
    >
      <View
        style={{
          width: size * 0.88,
          height: size * 0.88,
          backgroundColor: beam.wrapperColor,
          borderRadius: beam.isCircle ? size * 0.44 : size * 0.22,
          alignItems: 'center',
          justifyContent: 'center',
          transform: [
            { translateX: beam.wrapperTranslateX },
            { translateY: beam.wrapperTranslateY },
            { rotate: `${beam.wrapperRotate}deg` },
            { scale: beam.wrapperScale },
          ],
        }}
      >
        <View
          style={{
            alignItems: 'center',
            justifyContent: 'center',
            transform: [
              { translateX: beam.faceTranslateX },
              { translateY: beam.faceTranslateY },
              { rotate: `${beam.faceRotate}deg` },
            ],
          }}
        >
          <View style={{ flexDirection: 'row', gap: eyeGap, marginBottom: size * 0.1 }}>
            <View
              style={{
                width: eyeWidth,
                height: eyeHeight,
                borderRadius: eyeWidth / 2,
                backgroundColor: beam.faceColor,
              }}
            />
            <View
              style={{
                width: eyeWidth,
                height: eyeHeight,
                borderRadius: eyeWidth / 2,
                backgroundColor: beam.faceColor,
              }}
            />
          </View>
          <View
            style={{
              width: mouthWidth,
              height: mouthHeight,
              borderBottomLeftRadius: mouthWidth / 2,
              borderBottomRightRadius: mouthWidth / 2,
              borderTopLeftRadius: beam.isMouthOpen ? 2 : mouthWidth / 2,
              borderTopRightRadius: beam.isMouthOpen ? 2 : mouthWidth / 2,
              backgroundColor: beam.faceColor,
            }}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
