import { cardCredits, trademarkNotice } from '@sequence/client-state';
import { Alert, Linking, StyleSheet, Text } from 'react-native';

import { InfoScreen } from '../components/InfoScreen.tsx';
import { testId } from '../test/test-ids.ts';
import { nativeTypography } from '../theme/native-tokens.ts';
import { useTheme } from '../theme/use-theme.ts';

const source =
  'https://github.com/tkstang/fiveweave/tree/main/apps/mobile/src/assets/cards';

export default function Credits() {
  const { colors } = useTheme();
  const heading = [nativeTypography.buttonLabel, { color: colors.text }];
  const body = [nativeTypography.body, { color: colors.text }];
  const link = [styles.link, { color: colors.accent }];

  return (
    <InfoScreen screen="credits" title="Credits">
      <Text accessibilityRole="header" style={heading}>
        {cardCredits.title}
      </Text>
      <Text style={body}>{cardCredits.description}</Text>
      <Text style={body}>{cardCredits.method}</Text>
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
      <Text style={[nativeTypography.bodyCompact, { color: colors.text }]}>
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
