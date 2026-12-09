import { useMemo } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import QRCode from 'qrcode';
import type { ItemTagItem } from '@isoli/shared';

interface QrCodeViewProps {
  value: string;
  size?: number;
  color?: string;
  backgroundColor?: string;
  showCenterLogo?: boolean;
}

export function QrCodeView({
  value,
  size = 156,
  color = '#0F172A',
  backgroundColor = '#FFFFFF',
  showCenterLogo,
}: QrCodeViewProps) {
  const withLogo = showCenterLogo ?? size >= 140;

  const matrix = useMemo(() => {
    const qr = QRCode.create(value, {
      errorCorrectionLevel: withLogo ? 'H' : 'M',
    });
    const count = qr.modules.size;
    const rows: boolean[][] = [];
    for (let r = 0; r < count; r += 1) {
      const row: boolean[] = [];
      for (let c = 0; c < count; c += 1) {
        row.push(Boolean(qr.modules.get(r, c)));
      }
      rows.push(row);
    }
    return { count, rows };
  }, [value, withLogo]);

  const cellSize = Math.floor(size / matrix.count);
  const actualSize = cellSize * matrix.count;
  const badgeSize = Math.round(actualSize * 0.24);
  const logoSize = Math.round(badgeSize * 0.78);

  return (
    <View
      style={[
        styles.frame,
        {
          width: actualSize + 16,
          height: actualSize + 16,
          backgroundColor,
        },
      ]}
    >
      <View style={{ width: actualSize, height: actualSize, position: 'relative' }}>
        {matrix.rows.map((row, rIdx) => (
          <View key={rIdx} style={styles.row}>
            {row.map((dark, cIdx) => (
              <View
                key={cIdx}
                style={{
                  width: cellSize,
                  height: cellSize,
                  backgroundColor: dark ? color : backgroundColor,
                }}
              />
            ))}
          </View>
        ))}

        {withLogo && (
          <View style={styles.logoOverlay} pointerEvents="none">
            <View
              style={[
                styles.logoBadge,
                {
                  width: badgeSize,
                  height: badgeSize,
                  borderRadius: Math.round(badgeSize * 0.24),
                  backgroundColor,
                },
              ]}
            >
              <Image
                source={require('../assets/images/logo.png')}
                style={{ width: logoSize, height: logoSize }}
                resizeMode="contain"
              />
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildPrintableTagHtml(_tag: ItemTagItem, qrValue: string): string {
  const qr = QRCode.create(qrValue, { errorCorrectionLevel: 'M' });
  const count = qr.modules.size;
  let rects = '';
  for (let r = 0; r < count; r += 1) {
    for (let c = 0; c < count; c += 1) {
      if (qr.modules.get(r, c)) {
        rects += `<rect x="${c}" y="${r}" width="1" height="1" fill="#0F172A"/>`;
      }
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${count} ${count}" width="200" height="200" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#FFFFFF"/>${rects}</svg>`;
  const logoUri = Image.resolveAssetSource(require('../assets/images/logo.png'))?.uri || '';

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      display: flex;
      justify-content: center;
      align-items: center;
      padding: 36px;
      margin: 0;
      background: #ffffff;
    }
    .sticker {
      border: 1.5px solid #E2E8F0;
      border-radius: 18px;
      padding: 22px 24px 24px;
      width: 248px;
      text-align: center;
    }
    .header {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      margin-bottom: 14px;
    }
    .logo {
      width: 28px;
      height: 28px;
      object-fit: contain;
    }
    .brand {
      font-size: 16px;
      font-weight: 800;
      letter-spacing: 2px;
      color: #0F6B3E;
    }
    .qr-wrap {
      display: flex;
      justify-content: center;
    }
  </style>
</head>
<body>
  <div class="sticker">
    <div class="header">
      ${logoUri ? `<img class="logo" src="${escapeHtml(logoUri)}" alt="CLSU" />` : ''}
      <span class="brand">ISOLI</span>
    </div>
    <div class="qr-wrap">${svg}</div>
  </div>
</body>
</html>`;
}

const styles = StyleSheet.create({
  frame: {
    padding: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
  },
  logoOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoBadge: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
});
