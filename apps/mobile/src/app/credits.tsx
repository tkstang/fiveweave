import { cardCredits, trademarkNotice } from '@sequence/client-state';
import { useState } from 'react';
import { Alert, Linking, StyleSheet, Text } from 'react-native';

import { gpl, lgpl } from '../assets/cards/licenses.ts';
import { InfoScreen } from '../components/InfoScreen.tsx';
import { testId } from '../test/test-ids.ts';
import { nativeTypography } from '../theme/native-tokens.ts';
import { useTheme } from '../theme/use-theme.ts';

const licenses = { lgpl, gpl };
const source =
  'https://github.com/tkstang/fiveweave/tree/main/apps/mobile/src/assets/cards';

export default function Credits() {
  const { colors } = useTheme();
  const [license, setLicense] = useState<keyof typeof licenses | null>(null);
  const heading = [nativeTypography.buttonLabel, { color: colors.text }];
  const body = [nativeTypography.body, { color: colors.text }];
  const link = [styles.link, { color: colors.accentHover }];

  if (license) {
    return (
      <InfoScreen
        key={license}
        screen="credits"
        title={cardCredits[license]}
        onBack={() => setLicense(null)}
      >
        {licenses[license].split('\n\n').map((paragraph, index) => (
          <Text
            key={index}
            selectable
            style={body}
            testID={testId('credits', 'paragraph', index)}
          >
            {paragraph}
          </Text>
        ))}
      </InfoScreen>
    );
  }

  return (
    <InfoScreen screen="credits" title="Credits">
      <Text accessibilityRole="header" style={heading}>
        {cardCredits.title}
      </Text>
      <Text style={body}>{cardCredits.copyright}</Text>
      <Text style={body}>{cardCredits.license}</Text>
      <Text style={body}>{cardCredits.changes}</Text>
      <Text selectable style={body}>
        {cardCredits.attribution}
      </Text>
      <Text
        accessibilityRole="link"
        onPress={() =>
          void Linking.openURL(source).catch(() =>
            Alert.alert('Cannot open GitHub', source),
          )
        }
        style={link}
        testID={testId('credits', 'source')}
      >
        {cardCredits.source}
      </Text>
      <Text accessibilityRole="header" style={heading}>
        License texts
      </Text>
      {(['lgpl', 'gpl'] as const).map((key) => (
        <Text
          accessibilityRole="link"
          key={key}
          onPress={() => setLicense(key)}
          style={link}
          testID={testId('credits', key)}
        >
          {cardCredits[key]}
        </Text>
      ))}
      <Text style={[nativeTypography.bodyCompact, { color: colors.textMuted }]}>
        {trademarkNotice}
      </Text>
    </InfoScreen>
  );
}

const styles = StyleSheet.create({
  link: {
    ...nativeTypography.buttonLabel,
    paddingVertical: 12,
    textDecorationLine: 'underline',
  },
});
