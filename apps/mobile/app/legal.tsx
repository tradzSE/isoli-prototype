import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ISOLI_THEME } from '@isoli/shared';

type LegalSection = 'privacy' | 'terms' | 'guidelines';

const LEGAL_DOCS: Record<
  LegalSection,
  {
    title: string;
    updated: string;
    sections: { heading: string; body: string }[];
  }
> = {
  privacy: {
    title: 'Privacy Policy',
    updated: 'Effective December 2026',
    sections: [
      {
        heading: '1. Information We Collect',
        body: 'ISOLI collects your institutional CLSU email address, display name, lost and found item reports (descriptions, photos, and campus coordinates), private claim messages, and optional contact details you choose to attach to Owner QR Tags.',
      },
      {
        heading: '2. Location & Privacy Controls',
        body: 'When posting a report, you may enable exact-location hiding so only general campus areas are shown publicly. Exact coordinates are only shared as needed for verified recovery.',
      },
      {
        heading: '3. Owner QR Stickers',
        body: 'Downloaded ISOLI QR stickers contain only the ISOLI brand logo and a unique lookup code—your name, contact info, and notes are never printed on the sticker image itself and are only shown inside the authenticated ISOLI app.',
      },
      {
        heading: '4. Data Security & Retention',
        body: 'Passwords are encrypted, sessions use secure token storage, and you may delete your Inbox conversations or Owner QR Tags at any time.',
      },
    ],
  },
  terms: {
    title: 'Terms of Service',
    updated: 'Effective December 2026',
    sections: [
      {
        heading: '1. Eligibility',
        body: 'ISOLI is built for the Central Luzon State University (CLSU) community. Users must register with an approved institutional email address.',
      },
      {
        heading: '2. Accurate & Honest Reporting',
        body: 'Users agree to submit truthful lost and found reports, provide accurate proof of ownership when claiming items, and refrain from spam, harassment, or fraudulent claims.',
      },
      {
        heading: '3. Platform Role',
        body: 'ISOLI facilitates communication, claim verification, and safe campus handovers between community members. Administrators may remove violating listings or suspend accounts that abuse the platform.',
      },
    ],
  },
  guidelines: {
    title: 'Safety & Handover Guidelines',
    updated: 'CLSU Campus Standards',
    sections: [
      {
        heading: '1. Meet at Designated Safe Spots',
        body: 'Always arrange item returns at public, well-lit CLSU Safe Handover Locations such as the Main Library Lobby, Office of Student Affairs (OSA), University Security Office / Main Gate, or the Student Union area.',
      },
      {
        heading: '2. Use OTP Handover Verification',
        body: 'Verify the 6-character one-time handover code inside ISOLI during the meetup before completing the return so both parties have a confirmed recovery record.',
      },
      {
        heading: '3. Report Suspicious Activity',
        body: 'Never share financial details or pay ransom fees for lost belongings. Use the in-app Report button or contact University Security if someone behaves suspiciously.',
      },
    ],
  },
};

export default function LegalScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ doc?: string }>();

  const key: LegalSection =
    params.doc === 'terms' || params.doc === 'guidelines' ? params.doc : 'privacy';
  const doc = LEGAL_DOCS[key];

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right', 'bottom']}>
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 10) + 6 }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={10}>
          <Ionicons name="arrow-back" size={20} color={ISOLI_THEME.colors.textPrimary} />
        </Pressable>
        <Text style={styles.topTitle}>{doc.title}</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.updatedText}>{doc.updated}</Text>

        {doc.sections.map((section) => (
          <View key={section.heading} style={styles.sectionCard}>
            <Text style={styles.sectionHeading}>{section.heading}</Text>
            <Text style={styles.sectionBody}>{section.body}</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ISOLI_THEME.colors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: ISOLI_THEME.spacing.md,
    paddingBottom: 12,
    backgroundColor: ISOLI_THEME.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: ISOLI_THEME.colors.border,
  },
  backBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: ISOLI_THEME.colors.textPrimary,
  },
  content: {
    padding: ISOLI_THEME.spacing.md,
    gap: 12,
  },
  updatedText: {
    fontSize: 12,
    fontWeight: '600',
    color: ISOLI_THEME.colors.textMuted,
    marginLeft: 2,
  },
  sectionCard: {
    backgroundColor: ISOLI_THEME.colors.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
    gap: 6,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: ISOLI_THEME.colors.textPrimary,
  },
  sectionBody: {
    fontSize: 13.5,
    color: ISOLI_THEME.colors.textSecondary,
    lineHeight: 20,
  },
});
