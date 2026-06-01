import {
  UserProfile,
  FitnessPlan,
  WorkoutLog,
  BodyAnalysis,
  CheckInRecord,
  FoodPreferences,
  PersonalizedMealPlan,
} from '@/types';

const API_URL = 'https://api.anthropic.com/v1/messages';

function getApiKey(): string {
  const key = process.env.EXPO_PUBLIC_ANTHROPIC_API_KEY;
  if (!key || key === 'your_api_key_here') {
    throw new Error('Anthropic API key not configured. Set EXPO_PUBLIC_ANTHROPIC_API_KEY in .env');
  }
  return key;
}

const GOAL_LABELS: Record<UserProfile['goal'], string> = {
  lose_fat: 'lose body fat',
  build_muscle: 'build muscle mass',
  get_stronger: 'get stronger and increase strength',
  athletic_performance: 'improve overall athletic performance',
};

const EQUIPMENT_LABELS: Record<UserProfile['equipment'], string> = {
  full_gym: 'full gym with barbells, machines, cables, and dumbbells',
  dumbbells_only: 'dumbbells only',
  home_gym: 'home gym with basic equipment (dumbbells, resistance bands, pull-up bar)',
  no_equipment: 'no equipment — bodyweight exercises only',
};

const TIMELINE_LABELS: Record<string, string> = {
  '3_months': '3 months',
  '6_months': '6 months',
  '1_year': '1 year',
  'no_rush': '6+ months (no specific deadline)',
};

export async function analyzePhysique(
  photos: { front: string; back: string; side: string },
  profile: Pick<UserProfile, 'goalText' | 'timeline' | 'name' | 'age' | 'weight' | 'height' | 'trainingDays' | 'equipment'>
): Promise<BodyAnalysis> {
  const timelineLabel = TIMELINE_LABELS[profile.timeline] ?? profile.timeline;
  const equipmentLabel = EQUIPMENT_LABELS[profile.equipment] ?? profile.equipment;

  const prompt = `You are an expert fitness coach and body composition analyst. Analyze the 3 physique photos (front view, back view, side view) for a person with the following profile:

Goal: ${profile.goalText}
Target timeline: ${timelineLabel}
Age: ${profile.age} years
Weight: ${profile.weight} lbs
Height: ${profile.height}
Training days per week: ${profile.trainingDays}
Equipment: ${equipmentLabel}

Carefully examine muscle development, proportions, symmetry, and body composition visible in the photos.

Return ONLY a valid JSON object — no markdown, no code blocks, no explanation, just raw JSON:
{
  "bodyFatEstimate": "estimated body fat percentage range (e.g. '15-18%')",
  "overallAssessment": "2-3 sentence honest and encouraging overall physique assessment",
  "strongPoints": ["3-5 muscle groups or areas that appear well developed"],
  "weakPoints": [
    {
      "muscle": "underdeveloped muscle group name",
      "explanation": "specific reason this needs work and how developing it directly helps achieve their stated goal"
    }
  ],
  "timeline": [
    {
      "month": 1,
      "milestone": "specific, realistic, measurable achievement for this month"
    }
  ],
  "workoutPlan": "Complete personalized workout plan prioritizing the underdeveloped muscles. Include day-by-day breakdown with specific exercises, sets, reps, and rest periods. Format with clear day headers."
}

The timeline array must have one entry per month for their entire ${timelineLabel} timeline.
The workout plan must be detailed enough to follow immediately on day 1.`;

  const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': getApiKey(),
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-opus-4-6',
      max_tokens: 4096,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: { type: 'base64', media_type: 'image/jpeg', data: photos.front },
            },
            {
              type: 'image',
              source: { type: 'base64', media_type: 'image/jpeg', data: photos.back },
            },
            {
              type: 'image',
              source: { type: 'base64', media_type: 'image/jpeg', data: photos.side },
            },
            { type: 'text', text: prompt },
          ],
        },
      ],
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`API error ${response.status}: ${err}`);
  }

  const data = await response.json();
  const text: string = data.content[0].text;

  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('No JSON found in analysis response');

  const parsed = JSON.parse(jsonMatch[0]);
  return { ...parsed, analyzedAt: new Date().toISOString() };
}

export async function compareCheckin(
  newPhotos: { front: string; back: string; side: string },
  originalAnalysis: BodyAnalysis,
  profile: Pick<UserProfile, 'goalText' | 'name'>
): Promise<Omit<CheckInRecord, 'id' | 'date'>> {
  const originalDate = new Date(originalAnalysis.analyzedAt).toLocaleDateString();

  const prompt = `You are ${profile.name}'s personal fitness coach reviewing their progress.

Their goal: ${profile.goalText}

Original body analysis (from ${originalDate}):
- Body fat estimate: ${originalAnalysis.bodyFatEstimate}
- Strong points: ${originalAnalysis.strongPoints.join(', ')}
- Areas needing work: ${originalAnalysis.weakPoints.map((w) => `${w.muscle} (${w.explanation})`).join('; ')}

Examine the new front, back, and side progress photos and compare honestly to the original analysis findings.

Return ONLY a valid JSON object — no markdown, no code blocks, just raw JSON:
{
  "improved": ["specific muscle groups or areas showing visible improvement"],
  "stillNeedsWork": ["areas that still need development based on the new photos"],
  "updatedTimeline": "updated honest assessment of how they're tracking toward their goal — are they ahead, on track, or behind? What's a realistic revised timeline?",
  "coachNotes": "2-3 sentences of warm, direct coach feedback: acknowledge specific progress visible in the photos, highlight what's working, give one concrete actionable tip for the next phase"
}`;

  const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': getApiKey(),
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-opus-4-6',
      max_tokens: 1024,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: { type: 'base64', media_type: 'image/jpeg', data: newPhotos.front },
            },
            {
              type: 'image',
              source: { type: 'base64', media_type: 'image/jpeg', data: newPhotos.back },
            },
            {
              type: 'image',
              source: { type: 'base64', media_type: 'image/jpeg', data: newPhotos.side },
            },
            { type: 'text', text: prompt },
          ],
        },
      ],
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`API error ${response.status}: ${err}`);
  }

  const data = await response.json();
  const text: string = data.content[0].text;

  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('No JSON found in check-in response');

  return JSON.parse(jsonMatch[0]);
}

const CUISINE_LABELS: Record<string, string> = {
  american: 'American comfort food style',
  mexican: 'Mexican cuisine style',
  asian: 'Asian cuisine style',
  mediterranean: 'Mediterranean cuisine style',
  any: 'any cuisine style',
};

const DIETARY_LABELS: Record<string, string> = {
  none: 'no dietary restrictions',
  vegetarian: 'vegetarian (no meat or fish)',
  vegan: 'vegan (no animal products)',
  gluten_free: 'gluten-free (no wheat, barley, or rye)',
  dairy_free: 'dairy-free (no milk, cheese, or butter)',
};

export async function generatePersonalizedMealPlan(
  prefs: FoodPreferences,
  targets: { calories: number; protein: number; carbs: number; fat: number },
  goalText: string
): Promise<PersonalizedMealPlan> {
  const cuisineLabel = CUISINE_LABELS[prefs.cuisine] ?? prefs.cuisine;
  const dietaryLabel = DIETARY_LABELS[prefs.dietary] ?? prefs.dietary;
  const foodList = prefs.favoriteFoods.length > 0
    ? prefs.favoriteFoods.join(', ')
    : 'common healthy whole foods';

  const prompt = `You are a professional nutritionist and meal prep chef creating a personalized 7-day meal plan.

Client details:
- Favorite foods: ${foodList}
- Preferred cuisine style: ${cuisineLabel}
- Dietary restrictions: ${dietaryLabel}
- Daily calorie target: ${targets.calories} kcal
- Daily protein target: ${targets.protein}g
- Daily carbs target: ${targets.carbs}g
- Daily fat target: ${targets.fat}g
- Fitness goal: ${goalText}

Create a 7-day meal plan (Monday through Sunday) using their favorite foods in creative, delicious ways. Make healthier versions of meals they already love. Each day includes breakfast, lunch, dinner, and 1 snack (4 meals total). Hit the macro targets as closely as possible. Strictly respect dietary restrictions.

Return ONLY valid JSON — no markdown, no code blocks, just raw JSON:
{
  "days": [
    {
      "day": "Monday",
      "meals": [
        {
          "name": "Meal Name",
          "calories": 450,
          "protein": 38,
          "carbs": 42,
          "fat": 10,
          "ingredients": ["6 oz chicken breast", "1 cup rice", "1 tbsp olive oil", "garlic, salt, pepper"],
          "instructions": "1. Season chicken. 2. Cook 6 min per side. 3. Serve over rice with seasoning.",
          "prepTime": "20 min"
        }
      ],
      "totalCalories": 2050,
      "totalProtein": 172,
      "totalCarbs": 218,
      "totalFat": 75
    }
  ]
}

All 7 days must be included. Each day must have exactly 4 meals. Instructions should be 2-5 numbered steps. Ingredients should include quantities.`;

  const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': getApiKey(),
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-opus-4-6',
      max_tokens: 8192,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`API error ${response.status}: ${err}`);
  }

  const data = await response.json();
  const text: string = data.content[0].text;

  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('No JSON found in meal plan response');

  const parsed = JSON.parse(jsonMatch[0]);
  return { ...parsed, generatedAt: new Date().toISOString() };
}

export async function generateFitnessPlan(profile: UserProfile): Promise<FitnessPlan> {
  const goalLabel = profile.goalText || GOAL_LABELS[profile.goal] || 'build muscle';

  const prompt = `You are an expert personal trainer and nutritionist. Create a complete personalized fitness and nutrition plan.

Client Profile:
- Name: ${profile.name}
- Age: ${profile.age} years old
- Weight: ${profile.weight} lbs
- Height: ${profile.height}
- Goal: ${goalLabel}
- Experience Level: ${profile.experience}
- Training Days Per Week: ${profile.trainingDays}
- Equipment: ${EQUIPMENT_LABELS[profile.equipment]}

Return ONLY a valid JSON object with NO markdown formatting, NO code blocks, NO explanation — raw JSON only:
{
  "weeklySchedule": [
    {
      "day": "Monday",
      "muscleGroup": "Chest & Triceps",
      "isRest": false,
      "exercises": [
        {
          "name": "Barbell Bench Press",
          "sets": 4,
          "reps": "8-10",
          "rest": "90 sec",
          "tip": "Keep shoulder blades pinched back and drive feet into the floor"
        }
      ]
    },
    {
      "day": "Tuesday",
      "muscleGroup": "Rest Day",
      "isRest": true,
      "exercises": []
    }
  ],
  "nutrition": {
    "calories": 2400,
    "protein": 180,
    "carbs": 240,
    "fat": 80,
    "meals": [
      {
        "name": "Breakfast — Greek Yogurt Parfait with Oats",
        "calories": 480,
        "protein": 32,
        "carbs": 58,
        "fat": 12
      }
    ]
  }
}

Rules:
- weeklySchedule must have exactly 7 days: Monday, Tuesday, Wednesday, Thursday, Friday, Saturday, Sunday
- Include exactly ${profile.trainingDays} training days and ${7 - profile.trainingDays} rest days
- Each training day: 4-6 exercises appropriate for the equipment available
- Sets/reps should match experience level and goal
- Nutrition calories and macros should match the client's stats and goal
- Include 4-5 meals in the meals array with realistic calories and macros that sum near the daily target`;

  const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': getApiKey(),
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-opus-4-6',
      max_tokens: 4096,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`API error ${response.status}: ${err}`);
  }

  const data = await response.json();
  const text: string = data.content[0].text;

  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('No JSON found in AI response');

  const parsed = JSON.parse(jsonMatch[0]) as Omit<FitnessPlan, 'generatedAt'>;
  return { ...parsed, generatedAt: new Date().toISOString() };
}

export async function generateWeeklyCheckIn(
  profile: UserProfile,
  recentLogs: WorkoutLog[]
): Promise<string> {
  const logsText =
    recentLogs.length === 0
      ? 'No workouts logged in the past 7 days.'
      : recentLogs
          .map(
            (log) =>
              `${log.date} — ${log.muscleGroup}: ${log.exercises
                .map((e) => `${e.name} (${e.sets.length} sets)`)
                .join(', ')}`
          )
          .join('\n');

  const goalLabel = profile.goalText || GOAL_LABELS[profile.goal] || 'build muscle';

  const prompt = `You are ${profile.name}'s personal AI fitness coach. Review their past week and give honest, motivating feedback.

Client: ${profile.name}, goal is to ${goalLabel}, ${profile.experience} level, targeting ${profile.trainingDays} workouts/week.

Past 7 days of logged workouts:
${logsText}

Write 3-4 sentences as their coach: acknowledge what they did, point out one thing done well or one gap, and give one specific actionable tip for next week. Be warm, direct, and like a real coach — not generic or robotic. No headers or bullet points.`;

  const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': getApiKey(),
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 400,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!response.ok) {
    throw new Error(`API error ${response.status}`);
  }

  const data = await response.json();
  return data.content[0].text as string;
}
