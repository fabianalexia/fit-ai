import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors } from '@/constants/colors';
import Button from '@/components/Button';
import { UserProfile } from '@/types';

type Equipment = UserProfile['equipment'];

const EQUIPMENT_OPTIONS: { value: Equipment; label: string; emoji: string }[] = [
  { value: 'full_gym', label: 'Full Gym', emoji: '🏟️' },
  { value: 'dumbbells_only', label: 'Dumbbells Only', emoji: '🏠' },
  { value: 'home_gym', label: 'Home Gym', emoji: '🏋️' },
  { value: 'no_equipment', label: 'No Equipment', emoji: '🤸' },
];

const DAY_OPTIONS = [2, 3, 4, 5, 6];

function StepDots({ current }: { current: number }) {
  return (
    <View style={styles.stepRow}>
      {[1, 2, 3, 4, 5].map((s) => (
        <View key={s} style={[styles.dot, s <= current && styles.dotActive]} />
      ))}
    </View>
  );
}

export default function OnboardingStep2() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [weight, setWeight] = useState('');
  const [heightFt, setHeightFt] = useState('');
  const [heightIn, setHeightIn] = useState('');
  const [trainingDays, setTrainingDays] = useState<number | null>(null);
  const [equipment, setEquipment] = useState<Equipment | null>(null);

  const canContinue =
    name.trim() && age && weight && heightFt && trainingDays !== null && equipment !== null;

  async function handleNext() {
    await AsyncStorage.setItem(
      '@fitai_onboarding_step2',
      JSON.stringify({
        name: name.trim(),
        age,
        weight,
        height: `${heightFt}'${heightIn || '0'}"`,
        trainingDays,
        equipment,
      })
    );
    router.push('/onboarding/step3');
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.logo}>FitAI</Text>
          <StepDots current={2} />
          <Text style={styles.title}>Your stats</Text>
          <Text style={styles.subtitle}>So we can calibrate your analysis</Text>
        </View>

        <View style={styles.form}>
          <View style={styles.field}>
            <Text style={styles.label}>Your name</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="e.g. Alex"
              placeholderTextColor={Colors.textMuted}
              autoCapitalize="words"
              returnKeyType="next"
            />
          </View>

          <View style={styles.row}>
            <View style={[styles.field, styles.flex]}>
              <Text style={styles.label}>Age</Text>
              <TextInput
                style={styles.input}
                value={age}
                onChangeText={setAge}
                placeholder="28"
                placeholderTextColor={Colors.textMuted}
                keyboardType="number-pad"
                returnKeyType="next"
              />
            </View>
            <View style={[styles.field, styles.flex]}>
              <Text style={styles.label}>Weight (lbs)</Text>
              <TextInput
                style={styles.input}
                value={weight}
                onChangeText={setWeight}
                placeholder="175"
                placeholderTextColor={Colors.textMuted}
                keyboardType="decimal-pad"
                returnKeyType="next"
              />
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Height</Text>
            <View style={styles.heightRow}>
              <View style={styles.heightField}>
                <TextInput
                  style={[styles.input, styles.heightInput]}
                  value={heightFt}
                  onChangeText={setHeightFt}
                  placeholder="5"
                  placeholderTextColor={Colors.textMuted}
                  keyboardType="number-pad"
                  returnKeyType="next"
                />
                <Text style={styles.heightUnit}>ft</Text>
              </View>
              <View style={styles.heightField}>
                <TextInput
                  style={[styles.input, styles.heightInput]}
                  value={heightIn}
                  onChangeText={setHeightIn}
                  placeholder="10"
                  placeholderTextColor={Colors.textMuted}
                  keyboardType="number-pad"
                  returnKeyType="done"
                />
                <Text style={styles.heightUnit}>in</Text>
              </View>
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Training days per week</Text>
            <View style={styles.dayGrid}>
              {DAY_OPTIONS.map((d) => (
                <TouchableOpacity
                  key={d}
                  onPress={() => setTrainingDays(d)}
                  style={[styles.dayBtn, trainingDays === d && styles.dayBtnActive]}
                >
                  <Text style={[styles.dayNum, trainingDays === d && styles.dayNumActive]}>
                    {d}
                  </Text>
                  <Text style={[styles.dayWord, trainingDays === d && styles.dayWordActive]}>
                    days
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Equipment available</Text>
            <View style={styles.equipGrid}>
              {EQUIPMENT_OPTIONS.map((eq) => {
                const isSelected = equipment === eq.value;
                return (
                  <TouchableOpacity
                    key={eq.value}
                    onPress={() => setEquipment(eq.value)}
                    style={[styles.equipBtn, isSelected && styles.equipBtnActive]}
                  >
                    <Text style={styles.equipEmoji}>{eq.emoji}</Text>
                    <Text style={[styles.equipLabel, isSelected && styles.equipLabelActive]}>
                      {eq.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>

        <Button
          label="Next"
          onPress={handleNext}
          disabled={!canContinue}
          style={styles.btn}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: Colors.background },
  container: {
    flexGrow: 1,
    padding: 24,
    paddingBottom: 40,
  },
  header: {
    marginBottom: 28,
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
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 8,
  },
  subtitle: {
    color: Colors.textSecondary,
    fontSize: 16,
  },
  form: {
    flex: 1,
    gap: 18,
    marginBottom: 28,
  },
  field: {
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  label: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  input: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    color: Colors.text,
    fontSize: 16,
  },
  heightRow: {
    flexDirection: 'row',
    gap: 12,
  },
  heightField: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
  },
  heightInput: {
    flex: 1,
    backgroundColor: 'transparent',
    borderWidth: 0,
    paddingHorizontal: 0,
  },
  heightUnit: {
    color: Colors.textMuted,
    fontSize: 14,
    marginLeft: 4,
  },
  dayGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  dayBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  dayBtnActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryDark + '22',
  },
  dayNum: {
    color: Colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  dayNumActive: {
    color: Colors.primary,
  },
  dayWord: {
    color: Colors.textMuted,
    fontSize: 10,
    marginTop: 1,
  },
  dayWordActive: {
    color: Colors.primaryLight,
  },
  equipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  equipBtn: {
    width: '47%',
    backgroundColor: Colors.card,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    gap: 6,
  },
  equipBtnActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryDark + '22',
  },
  equipEmoji: {
    fontSize: 22,
  },
  equipLabel: {
    color: Colors.text,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  equipLabelActive: {
    color: Colors.primary,
  },
  btn: {},
});
