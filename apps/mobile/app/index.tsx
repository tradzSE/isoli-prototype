import { useState } from 'react';
import { Redirect } from 'expo-router';
import { Preloader } from '../components/Preloader';
import { useAuth } from '../stores/authStore';

export default function IndexScreen() {
  const { user, loading } = useAuth();
  const [introDone, setIntroDone] = useState(false);

  if (loading || !introDone) {
    return <Preloader onComplete={() => setIntroDone(true)} />;
  }

  if (user) {
    return <Redirect href="/(tabs)/home" />;
  }

  return <Redirect href="/(auth)/login" />;
}
