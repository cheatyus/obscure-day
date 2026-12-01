import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useFinance } from '@/context/FinanceContext';
import { extractInviteCodeFromInput } from '@/services/familyInviteLink';

export default function InviteRedirectScreen() {
  const { palette, loaded, setPendingInviteCode } = useFinance();
  const { code } = useLocalSearchParams<{ code?: string }>();

  useEffect(() => {
    if (!loaded) return;
    const raw = Array.isArray(code) ? code[0] : code;
    const parsed = extractInviteCodeFromInput(raw);
    if (parsed) {
      setPendingInviteCode(parsed);
    }
    router.replace('/(tabs)/familia' as never);
  }, [code, loaded, setPendingInviteCode]);

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: palette.bgCanvas,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <ActivityIndicator size="large" color={palette.brandGreen} />
    </View>
  );
}
