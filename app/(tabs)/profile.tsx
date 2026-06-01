import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { Colors } from '@/constants/colors';
import { getItem, setItem, clearAll, KEYS } from '@/hooks/useStorage';
import Button from '@/components/Button';
import { UserProfile } from '@/types';

const GOAL_LABELS: Record<UserProfile['goal'], string> = {
  lose_fat: 'Lose Fat',
  build_muscle: 'Build Muscle',
  get_stronger: 'Get Stronger',
  athletic_performance: 'Athletic Performance',
};

const EXPERIENCE_LABELS: Record<UserProfile['experience'], string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

const EQUIPMENT_LABELS: Record<UserProfile['equipment'], string> = {
  full_gym: 'Full Gym',
  dumbbells_only: 'Dumbbells Only',
  home_gym: 'Home Gym',
  no_equipment: 'No Equipment',
};

const GOAL_OPTIONS: UserProfile['goal'][] = [
  'lose_fat',
  'build_muscle',
  'get_stronger',
  'athletic_performance',
];
const EXPERIENCE_OPTIONS: UserProfile['experience'][] = ['beginner', 'intermediate', 'advanced'];
const EQUIPMENT_OPTIONS: UserProfile['equipment'][] = [
  'full_gym',
  'dumbbells_only',
  'home_gym',
  'no_equipment',
];

export default function ProfileScreen() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<UserProfile | null>(null);
  const [saving, setSaving] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [])
  );

  async function loadProfile() {
    const p = await getItem<UserProfile>(KEYS.USER_PROFILE);
    setProfile(p);
    setForm(p ? { ...p } : null);
  }

  async function handleSave() {
    if (!form) return;
    setSaving(true);
    try {
      await setItem(KEYS.USER_PROFILE, form);
      setProfile(form);
      setEditing(false);
      Alert.alert('Saved', 'Your profile has been updated. Regenerate your plan to apply changes.');
    } finally {
      setSaving(false);
    }
  }

  function handleCancel() {
    setForm(profile ? { ...profile } : null);
    setEditing(false);
  }

  function handleReset() {
    Alert.alert(
      'Reset App',
      'This will delete all your data including your plan, workout logs, and nutrition history. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset Everything',
          style: 'destructive',
          onPress: async () => {
            await clearAll();
            router.replace('/onboarding');
          },
        },
      ]
    );
  }

  if (!profile || !form) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.empty}>
          <Text style={styles.emptyText}>Profile not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <View style={styles.avatar}>
              <Text style={styles.avatarLetter}>{profile.name.charAt(0).toUpperCase()}</Text>
            </View>
            <Text style={styles.profileName}>{profile.name}</Text>
            <Text style={styles.profileSub}>
              {GOAL_LABELS[profile.goal]} · {EXPERIENCE_LABELS[profile.experience]}
            </Text>
            {!editing && (
              <TouchableOpacity onPress={() => setEditing(true)} style={styles.editToggle}>
                <Ionicons name="pencil-outline" size={14} color={Colors.primary} />
                <Text style={styles.editToggleLabel}>Edit Profile</Text>
              </TouchableOpacity>
            )}
          </View>

          <SectionHeader title="Personal Info" />

          <InfoCard
            icon="person-outline"
            label="Name"
            editing={editing}
            renderValue={() => <Text style={styles.infoValue}>{profile.name}</Text>}
            renderEdit={() => (
              <TextInput
                style={styles.infoInput}
                value={form.name}
                onChangeText={(v) => setForm((f) => f ? { ...f, name: v } : f)}
                autoCapitalize="words"
              />
            )}
          />
          <InfoCard
            icon="calendar-outline"
            label="Age"
            editing={editing}
            renderValue={() => <Text style={styles.infoValue}>{profile.age} years</Text>}
            renderEdit={() => (
              <TextInput
                style={styles.infoInput}
                value={form.age}
                onChangeText={(v) => setForm((f) => f ? { ...f, age: v } : f)}
                keyboardType="number-pad"
              />
            )}
          />
          <InfoCard
            icon="scale-outline"
            label="Weight"
            editing={editing}
            renderValue={() => <Text style={styles.infoValue}>{profile.weight} lbs</Text>}
            renderEdit={() => (
              <TextInput
                style={styles.infoInput}
                value={form.weight}
                onChangeText={(v) => setForm((f) => f ? { ...f, weight: v } : f)}
                keyboardType="decimal-pad"
              />
            )}
          />
          <InfoCard
            icon="body-outline"
            label="Height"
            editing={editing}
            renderValue={() => <Text style={styles.infoValue}>{profile.height}</Text>}
            renderEdit={() => (
              <TextInput
                style={styles.infoInput}
                value={form.height}
                onChangeText={(v) => setForm((f) => f ? { ...f, height: v } : f)}
                placeholder="e.g. 5'10&quot;"
                placeholderTextColor={Colors.textMuted}
              />
            )}
          />

          <SectionHeader title="Training Settings" />

          <InfoCard
            icon="trophy-outline"
            label="Goal"
            editing={editing}
            renderValue={() => <Text style={styles.infoValue}>{GOAL_LABELS[profile.goal]}</Text>}
            renderEdit={() => (
              <View style={styles.optionRow}>
                {GOAL_OPTIONS.map((g) => (
                  <TouchableOpacity
                    key={g}
                    onPress={() => setForm((f) => f ? { ...f, goal: g } : f)}
                    style={[styles.optionChip, form.goal === g && styles.optionChipActive]}
                  >
                    <Text style={[styles.optionChipText, form.goal === g && styles.optionChipTextActive]}>
                      {GOAL_LABELS[g]}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          />

          <InfoCard
            icon="barbell-outline"
            label="Experience"
            editing={editing}
            renderValue={() => <Text style={styles.infoValue}>{EXPERIENCE_LABELS[profile.experience]}</Text>}
            renderEdit={() => (
              <View style={styles.optionRow}>
                {EXPERIENCE_OPTIONS.map((e) => (
                  <TouchableOpacity
                    key={e}
                    onPress={() => setForm((f) => f ? { ...f, experience: e } : f)}
                    style={[styles.optionChip, form.experience === e && styles.optionChipActive]}
                  >
                    <Text style={[styles.optionChipText, form.experience === e && styles.optionChipTextActive]}>
                      {EXPERIENCE_LABELS[e]}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          />

          <InfoCard
            icon="time-outline"
            label="Training Days / Week"
            editing={editing}
            renderValue={() => <Text style={styles.infoValue}>{profile.trainingDays} days</Text>}
            renderEdit={() => (
              <View style={styles.optionRow}>
                {[2, 3, 4, 5, 6].map((d) => (
                  <TouchableOpacity
                    key={d}
                    onPress={() => setForm((f) => f ? { ...f, trainingDays: d } : f)}
                    style={[styles.optionChip, form.trainingDays === d && styles.optionChipActive]}
                  >
                    <Text style={[styles.optionChipText, form.trainingDays === d && styles.optionChipTextActive]}>
                      {d}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          />

          <InfoCard
            icon="home-outline"
            label="Equipment"
            editing={editing}
            renderValue={() => <Text style={styles.infoValue}>{EQUIPMENT_LABELS[profile.equipment]}</Text>}
            renderEdit={() => (
              <View style={styles.optionRow}>
                {EQUIPMENT_OPTIONS.map((e) => (
                  <TouchableOpacity
                    key={e}
                    onPress={() => setForm((f) => f ? { ...f, equipment: e } : f)}
                    style={[styles.optionChip, form.equipment === e && styles.optionChipActive]}
                  >
                    <Text style={[styles.optionChipText, form.equipment === e && styles.optionChipTextActive]}>
                      {EQUIPMENT_LABELS[e]}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          />

          {editing && (
            <View style={styles.saveRow}>
              <Button label="Cancel" onPress={handleCancel} variant="outline" style={styles.flex} />
              <Button label="Save Changes" onPress={handleSave} loading={saving} style={styles.flex} />
            </View>
          )}

          <SectionHeader title="Danger Zone" />

          <Button
            label="Reset App & Redo Onboarding"
            onPress={handleReset}
            variant="danger"
            style={styles.resetBtn}
          />

          <View style={styles.bottomPad} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function SectionHeader({ title }: { title: string }) {
  return <Text style={styles.sectionHeader}>{title}</Text>;
}

function InfoCard({
  icon,
  label,
  editing,
  renderValue,
  renderEdit,
}: {
  icon: string;
  label: string;
  editing: boolean;
  renderValue: () => React.ReactNode;
  renderEdit: () => React.ReactNode;
}) {
  return (
    <View style={styles.infoCard}>
      <View style={styles.infoLabelRow}>
        <Ionicons name={icon as any} size={15} color={Colors.textMuted} />
        <Text style={styles.infoLabel}>{label}</Text>
      </View>
      {editing ? renderEdit() : renderValue()}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  flex: { flex: 1 },
  scroll: { flex: 1 },
  content: { padding: 20, paddingBottom: 40 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: Colors.textSecondary, fontSize: 16 },
  header: {
    alignItems: 'center',
    marginBottom: 28,
    paddingTop: 8,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.primaryDark + '44',
    borderWidth: 2,
    borderColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  avatarLetter: {
    color: Colors.primary,
    fontSize: 32,
    fontWeight: '700',
  },
  profileName: {
    color: Colors.text,
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 4,
  },
  profileSub: {
    color: Colors.textSecondary,
    fontSize: 14,
    marginBottom: 12,
  },
  editToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.primary + '55',
  },
  editToggleLabel: {
    color: Colors.primary,
    fontSize: 13,
    fontWeight: '600',
  },
  sectionHeader: {
    color: Colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: 10,
    marginTop: 20,
  },
  infoCard: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    marginBottom: 8,
  },
  infoLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  infoLabel: {
    color: Colors.textMuted,
    fontSize: 12,
    fontWeight: '500',
  },
  infoValue: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: '500',
  },
  infoInput: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.primary + '44',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: Colors.text,
    fontSize: 15,
  },
  optionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  optionChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  optionChipActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryDark + '33',
  },
  optionChipText: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '500',
  },
  optionChipTextActive: {
    color: Colors.primary,
    fontWeight: '600',
  },
  saveRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
  },
  resetBtn: {
    marginTop: 4,
  },
  bottomPad: { height: 24 },
});
