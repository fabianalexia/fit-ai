import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/colors';
import Button from '@/components/Button';

type PhotoKey = 'front' | 'back' | 'side';

interface PhotoData {
  uri: string;
  base64: string;
}

const PHOTO_LABELS: { key: PhotoKey; label: string; icon: string }[] = [
  { key: 'front', label: 'Front View', icon: 'person-outline' },
  { key: 'back', label: 'Back View', icon: 'person-outline' },
  { key: 'side', label: 'Side View', icon: 'body-outline' },
];

function StepDots({ current }: { current: number }) {
  return (
    <View style={styles.stepRow}>
      {[1, 2, 3, 4, 5].map((s) => (
        <View key={s} style={[styles.dot, s <= current && styles.dotActive]} />
      ))}
    </View>
  );
}

export default function OnboardingStep3() {
  const router = useRouter();
  const [photos, setPhotos] = useState<Partial<Record<PhotoKey, PhotoData>>>({});

  const allUploaded = photos.front && photos.back && photos.side;

  async function pickPhoto(key: PhotoKey) {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission required', 'Please allow access to your photo library to upload photos.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: 'images',
      allowsEditing: true,
      aspect: [2, 3],
      quality: 0.5,
      base64: true,
    });

    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      if (!asset.base64) {
        Alert.alert('Error', 'Could not read image data. Please try another photo.');
        return;
      }
      setPhotos((prev) => ({
        ...prev,
        [key]: { uri: asset.uri, base64: asset.base64! },
      }));
    }
  }

  async function handleAnalyze() {
    if (!allUploaded) return;
    await AsyncStorage.setItem(
      '@fitai_onboarding_photos',
      JSON.stringify({
        front: (photos.front as PhotoData).base64,
        back: (photos.back as PhotoData).base64,
        side: (photos.side as PhotoData).base64,
        frontUri: (photos.front as PhotoData).uri,
        backUri: (photos.back as PhotoData).uri,
        sideUri: (photos.side as PhotoData).uri,
      })
    );
    router.push('/onboarding/step4');
  }

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={styles.logo}>FitAI</Text>
        <StepDots current={3} />
        <Text style={styles.title}>Let's analyze your physique</Text>
        <Text style={styles.subtitle}>Upload 3 photos for your AI body analysis</Text>
      </View>

      <View style={styles.tipCard}>
        <Ionicons name="information-circle-outline" size={16} color={Colors.primary} />
        <Text style={styles.tipText}>
          Stand against a plain wall, good lighting. Wear fitted clothing for an accurate analysis.
        </Text>
      </View>

      <View style={styles.photosRow}>
        {PHOTO_LABELS.map(({ key, label, icon }) => {
          const photo = photos[key];
          return (
            <TouchableOpacity
              key={key}
              onPress={() => pickPhoto(key)}
              activeOpacity={0.8}
              style={[styles.photoBox, photo && styles.photoBoxFilled]}
            >
              {photo ? (
                <>
                  <Image source={{ uri: photo.uri }} style={styles.photoPreview} />
                  <View style={styles.checkBadge}>
                    <Ionicons name="checkmark" size={12} color={Colors.white} />
                  </View>
                </>
              ) : (
                <View style={styles.photoPlaceholder}>
                  <View style={styles.silhouette}>
                    <Ionicons name={icon as any} size={40} color={Colors.border} />
                  </View>
                  <Text style={styles.tapText}>Tap to upload</Text>
                </View>
              )}
              <View style={styles.photoLabelRow}>
                <Text style={[styles.photoLabel, photo && styles.photoLabelFilled]}>{label}</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      {!allUploaded && (
        <Text style={styles.allRequired}>All 3 photos required to continue</Text>
      )}

      <Button
        label="Analyze My Body"
        onPress={handleAnalyze}
        disabled={!allUploaded}
        style={styles.btn}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: Colors.background },
  container: {
    flexGrow: 1,
    padding: 24,
    paddingBottom: 40,
  },
  header: {
    marginBottom: 20,
    marginTop: 48,
  },
  logo: {
    color: Colors.primary,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginBottom: 20,
  },
  stepRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 24,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.border,
  },
  dotActive: {
    backgroundColor: Colors.primary,
    width: 24,
  },
  title: {
    color: Colors.text,
    fontSize: 26,
    fontWeight: '700',
    marginBottom: 8,
  },
  subtitle: {
    color: Colors.textSecondary,
    fontSize: 15,
  },
  tipCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: Colors.primaryDark + '22',
    borderWidth: 1,
    borderColor: Colors.primary + '44',
    borderRadius: 12,
    padding: 12,
    marginBottom: 24,
  },
  tipText: {
    flex: 1,
    color: Colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  photosRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  photoBox: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
    overflow: 'hidden',
    aspectRatio: 0.6,
  },
  photoBoxFilled: {
    borderColor: Colors.primary,
  },
  photoPreview: {
    flex: 1,
    width: '100%',
  },
  checkBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 8,
  },
  silhouette: {
    width: 60,
    height: 80,
    borderRadius: 8,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    borderStyle: 'dashed',
  },
  tapText: {
    color: Colors.textMuted,
    fontSize: 11,
    textAlign: 'center',
  },
  photoLabelRow: {
    padding: 8,
    alignItems: 'center',
    backgroundColor: Colors.surface,
  },
  photoLabel: {
    color: Colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  photoLabelFilled: {
    color: Colors.primary,
  },
  allRequired: {
    color: Colors.textMuted,
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 12,
  },
  btn: {},
});
