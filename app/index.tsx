import { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors } from '@/constants/colors';
import { KEYS } from '@/hooks/useStorage';

export default function Index() {
  const router = useRouter();

  useEffect(() => {
    async function init() {
      const profile = await AsyncStorage.getItem(KEYS.USER_PROFILE);
      if (profile) {
        router.replace('/(tabs)/plan');
      } else {
        router.replace('/onboarding');
      }
    }
    init();
  }, []);

  return (
    <View style={styles.container}>
      <ActivityIndicator color={Colors.primary} size="large" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
