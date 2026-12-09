import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider } from '../stores/authStore';

const queryClient = new QueryClient();

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerShown: false,
            animation: 'slide_from_right',
            animationDuration: 240,
            gestureEnabled: true,
          }}
        >
          <Stack.Screen name="scan-qr" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="qr-tags" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="notifications" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="settings" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="legal" options={{ animation: 'slide_from_bottom' }} />
        </Stack>
      </AuthProvider>
    </QueryClientProvider>
  );
}
