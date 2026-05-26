import 'react-native-gesture-handler';
import React, { useRef, useEffect } from 'react';
import { Animated, View, Text, StyleSheet, StatusBar, Platform } from 'react-native';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createStackNavigator } from '@react-navigation/stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors } from './src/theme/colors';

import HomeScreen from './src/screens/HomeScreen';
import SearchScreen from './src/screens/SearchScreen';
import MapScreen from './src/screens/MapScreen';
import AlertsScreen from './src/screens/AlertsScreen';

const Tab = createBottomTabNavigator();
const Stack = createStackNavigator();

const NAV_THEME = {
  ...DefaultTheme,
  dark: true,
  colors: {
    ...DefaultTheme.colors,
    background: Colors.bg,
    card: Colors.bgCard,
    border: 'transparent',
    text: Colors.text,
    primary: Colors.orange,
    notification: Colors.red,
  },
};

function TabIcon({ icon, label, focused }: { icon: string; label: string; focused: boolean }) {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (focused) {
      Animated.parallel([
        Animated.spring(scaleAnim, { toValue: 1.15, useNativeDriver: true, tension: 80, friction: 6 }),
        Animated.timing(glowAnim, { toValue: 1, duration: 250, useNativeDriver: false }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true, tension: 80, friction: 6 }),
        Animated.timing(glowAnim, { toValue: 0, duration: 200, useNativeDriver: false }),
      ]).start();
    }
  }, [focused]);

  const glowOpacity = glowAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 0.35] });

  return (
    <View style={tabStyles.iconWrap}>
      {focused && (
        <Animated.View style={[tabStyles.glow, { opacity: glowOpacity }]} />
      )}
      <Animated.Text style={[tabStyles.iconText, { transform: [{ scale: scaleAnim }] }]}>
        {icon}
      </Animated.Text>
      <Text style={[tabStyles.label, focused && tabStyles.labelActive]}>
        {label}
      </Text>
    </View>
  );
}

function TabBar({ state, descriptors, navigation }: any) {
  return (
    <View style={tabStyles.container}>
      <LinearGradient
        colors={['rgba(2,8,23,0.0)', 'rgba(2,8,23,0.98)']}
        style={tabStyles.gradient}
        pointerEvents="none"
      />
      <View style={tabStyles.bar}>
        <LinearGradient colors={['#0F172A', '#0A1020']} style={tabStyles.barBg} />
        {state.routes.map((route: any, index: number) => {
          const { options } = descriptors[route.key];
          const focused = state.index === index;
          const onPress = () => {
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };
          return (
            <Animated.View
              key={route.key}
              style={tabStyles.tabItem}
            >
              <Text onPress={onPress} style={tabStyles.tabTouchable}>
                {options.tabBarIcon?.({ focused, color: '', size: 0 })}
              </Text>
            </Animated.View>
          );
        })}
      </View>
    </View>
  );
}

function HomeStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Home" component={HomeScreen} />
    </Stack.Navigator>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <NavigationContainer theme={NAV_THEME}>
        <StatusBar barStyle="light-content" backgroundColor={Colors.bg} />
        <Tab.Navigator
          tabBar={props => <TabBar {...props} />}
          screenOptions={{ headerShown: false }}
        >
          <Tab.Screen
            name="HomeTab"
            component={HomeStack}
            options={{
              tabBarIcon: ({ focused }) => (
                <TabIcon icon="🏠" label="Home" focused={focused} />
              ),
            }}
          />
          <Tab.Screen
            name="Search"
            component={SearchScreen}
            options={{
              tabBarIcon: ({ focused }) => (
                <TabIcon icon="🔍" label="Search" focused={focused} />
              ),
            }}
          />
          <Tab.Screen
            name="Map"
            component={MapScreen}
            options={{
              tabBarIcon: ({ focused }) => (
                <TabIcon icon="🗺️" label="Map" focused={focused} />
              ),
            }}
          />
          <Tab.Screen
            name="Alerts"
            component={AlertsScreen}
            options={{
              tabBarIcon: ({ focused }) => (
                <TabIcon icon="🚨" label="Alerts" focused={focused} />
              ),
            }}
          />
        </Tab.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

const tabStyles = StyleSheet.create({
  container: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    paddingBottom: Platform.OS === 'ios' ? 28 : 12,
  },
  gradient: {
    position: 'absolute', top: -40, left: 0, right: 0, bottom: 0,
  },
  bar: {
    flexDirection: 'row', marginHorizontal: 20, borderRadius: 28,
    overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)',
    shadowColor: Colors.orange, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18, shadowRadius: 20, elevation: 16,
  },
  barBg: { ...StyleSheet.absoluteFill },
  tabItem: { flex: 1 },
  tabTouchable: { flex: 1 },
  iconWrap: {
    alignItems: 'center', paddingVertical: 10, gap: 2,
  },
  glow: {
    position: 'absolute', top: 2, width: 40, height: 40, borderRadius: 20,
    backgroundColor: Colors.orange,
    shadowColor: Colors.orange, shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1, shadowRadius: 16,
  },
  iconText: { fontSize: 22 },
  label: { fontSize: 10, color: Colors.textMuted, fontWeight: '600' },
  labelActive: { color: Colors.orange },
});
