import { Redirect, useLocalSearchParams } from 'expo-router';

import { SetupStepScreen, STEPS, type StepKey } from '@/features/setup';

export default function SetupStep() {
  const { step } = useLocalSearchParams<{ step: string }>();
  if (!STEPS.includes(step as StepKey)) return <Redirect href="/setup" />;
  return <SetupStepScreen key={step} step={step as StepKey} />;
}
