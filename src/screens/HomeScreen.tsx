import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  Animated, RefreshControl, Dimensions, StatusBar,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import * as Location from 'expo-location';
import { Ionicons, MaterialCommunityIcons, FontAwesome5 } from '@expo/vector-icons';
import {
  fetchWeather, fetchEarthquakes, assessDisasterRisk, geocodeLocation,
  WeatherData, DisasterRisk,
} from '../services/api';
import { Colors, getRisk, getDisaster, DisasterType } from '../theme/colors';

const { width, height } = Dimensions.get('window');

const WMO_BG: Record<number, string[]> = {
  0:  ['#87CEEB','#4682B4'],
  1:  ['#87CEEB','#5B92B5'],
  2:  ['#7BA7BC','#4A7FA5'],
  3:  ['#6E8C9E','#3D5F73'],
  45: ['#9BA8B0','#6B7A82'],
  48: ['#9BA8B0','#6B7A82'],
  51: ['#5B7FA6','#3D5F85'],
  61: ['#4A6FA5','#2C4A7C'],
  63: ['#3A5A8C','#1E3A6E'],
  65: ['#2A4A7C','#0E2A5E'],
  80: ['#4A6FA5','#2C4A7C'],
  81: ['#3A5A8C','#1E3A6E'],
  95: ['#2C3E50','#1A252F'],
};

function getBgColors(code: number): readonly [string, string] {
  const entry = Object.entries(WMO_BG).find(([k]) => parseInt(k) === code);
  return (entry?.[1] as [string,string]) ?? ['#87CEEB','#4682B4'];
}

function getWeatherEmoji(code: number): string {
  if (code === 0) return '☀️';
  if (code <= 2) return '🌤️';
  if (code <= 3) return '☁️';
  if (code <= 48) return '🌫️';
  if (code <= 67) return '🌧️';
  if (code <= 77) return '❄️';
  if (code <= 82) return '🌦️';
  if (code <= 99) return '⛈️';
  return '🌡️';
}

function getWindDir(deg: number): string {
  const dirs = ['N','NE','E','SE','S','SW','W','NW'];
  return dirs[Math.round(deg / 45) % 8];
}

function timeAgo(ts: number): string {
  const m = Math.floor((Date.now() - ts) / 60000);
  if (m < 60) return `${m}m ago`;
  return `${Math.floor(m / 60)}h ago`;
}

interface Props {
  navigation: { navigate: (screen: string, params?: object) => void };
  route?: { params?: { customLocation?: { name: string; lat: number; lon: number; country: string; state: string } } };
}

export default function HomeScreen({ navigation, route }: Props) {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [risks, setRisks] = useState<DisasterRisk[]>([]);
  const [locationName, setLocationName] = useState('Detecting location...');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [coords, setCoords] = useState({ lat: 28.6139, lon: 77.2090 });

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(40)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const rainAnim = useRef(new Animated.Value(0)).current;

  // Pulse for critical risk
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.05, duration: 1000, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 1000, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  // Rain animation
  useEffect(() => {
    Animated.loop(
      Animated.timing(rainAnim, { toValue: 1, duration: 2000, useNativeDriver: true })
    ).start();
  }, []);

  const loadData = useCallback(async (lat: number, lon: number, name?: string) => {
    try {
      const [w, eqs] = await Promise.all([
        fetchWeather(lat, lon),
        fetchEarthquakes(7, 2.5),
      ]);
      const r = await assessDisasterRisk(lat, lon, w, eqs);
      setWeather(w);
      setRisks(r);
      if (name) setLocationName(name);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const getLocation = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        const { latitude: lat, longitude: lon } = loc.coords;
        setCoords({ lat, lon });
        const geo = await geocodeLocation(`${lat},${lon}`);
        const name = geo ? `${geo.name}, ${geo.country}` : 'Your Location';
        setLocationName(name);
        await loadData(lat, lon, name);
      } else {
        await loadData(coords.lat, coords.lon, 'New Delhi, India');
      }
    } catch {
      await loadData(coords.lat, coords.lon, 'New Delhi, India');
    }
  }, [loadData]);

  useEffect(() => {
    const custom = route?.params?.customLocation;
    if (custom) {
      setLoading(true);
      setCoords({ lat: custom.lat, lon: custom.lon });
      const name = `${custom.name}${custom.country ? ', ' + custom.country : ''}`;
      setLocationName(name);
      loadData(custom.lat, custom.lon, name);
    } else {
      getLocation();
    }
  }, [route?.params?.customLocation]);

  useEffect(() => {
    if (!loading) {
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
        Animated.timing(slideAnim, { toValue: 0, duration: 600, useNativeDriver: true }),
      ]).start();
    }
  }, [loading]);

  const onRefresh = () => {
    setRefreshing(true);
    loadData(coords.lat, coords.lon);
  };

  const bgColors = weather ? getBgColors(weather.weatherCode) : ['#4682B4', '#2C5F8A'];
  const topRisk = risks[0];
  const criticalRisks = risks.filter(r => r.risk === 'critical' || r.risk === 'high');

  if (loading) {
    return (
      <LinearGradient colors={['#4682B4', '#1E3A6E']} style={styles.loadingScreen}>
        <StatusBar barStyle="light-content" />
        <Animated.View style={{ opacity: pulseAnim }}>
          <Text style={styles.loadingIcon}>⚡</Text>
        </Animated.View>
        <Text style={styles.loadingTitle}>Pralay AI</Text>
        <Text style={styles.loadingSubtitle}>Analyzing disaster risks...</Text>
        <ActivityIndicator color="#fff" style={{ marginTop: 20 }} />
      </LinearGradient>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      {/* Background gradient matching weather */}
      <LinearGradient
        colors={bgColors as [string, string]}
        style={StyleSheet.absoluteFill}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.3, y: 1 }}
      />

      {/* Weather particles / rain effect */}
      {weather?.isRaining && (
        <Animated.View style={[styles.rainOverlay, {
          opacity: rainAnim.interpolate({ inputRange: [0,0.5,1], outputRange: [0.3,0.7,0.3] }),
        }]}>
          {Array.from({ length: 20 }).map((_, i) => (
            <View key={i} style={[styles.raindrop, {
              left: (i * 47) % width,
              top: (i * 31) % 200,
              height: 15 + (i % 10) * 2,
              opacity: 0.3 + (i % 5) * 0.1,
            }]} />
          ))}
        </Animated.View>
      )}

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#fff" />}
        contentContainerStyle={{ paddingBottom: 100 }}
      >
        {/* ── TOP HEADER ── */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.locationRow}
            onPress={() => navigation.navigate('Search')}
          >
            <Ionicons name="location-sharp" size={16} color="#fff" />
            <Text style={styles.locationText} numberOfLines={1}>{locationName}</Text>
            <Ionicons name="chevron-down" size={14} color="rgba(255,255,255,0.7)" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => navigation.navigate('Alerts')}>
            <View style={styles.alertBtnWrap}>
              {criticalRisks.length > 0 && (
                <View style={styles.alertDot} />
              )}
              <Ionicons name="notifications-outline" size={22} color="#fff" />
            </View>
          </TouchableOpacity>
        </View>

        {/* ── HERO: BIG TEMPERATURE + WEATHER ── */}
        <Animated.View style={[styles.heroSection, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
          <View style={styles.tempRow}>
            <View>
              <Text style={styles.bigTemp}>
                {weather?.temperature ?? '--'}°
              </Text>
              <Text style={styles.weatherDesc}>{weather?.description ?? 'Loading...'}</Text>
              <Text style={styles.feelsLike}>
                Feels {weather?.feelsLike ?? '--'}° · H:{weather?.dailyMaxTemp?.[0] ?? '--'}° L:{weather?.dailyMinTemp?.[0] ?? '--'}°
              </Text>
            </View>
            <View style={styles.bigWeatherIcon}>
              <Text style={styles.weatherEmoji}>{weather ? getWeatherEmoji(weather.weatherCode) : '🌡️'}</Text>
            </View>
          </View>

          {/* ── WEATHER STATS ROW ── */}
          <BlurView intensity={30} tint="light" style={styles.statsBlur}>
            {[
              { icon: 'water-outline', val: `${weather?.humidity ?? '--'}%`, label: 'Humidity', color: '#60A5FA' },
              { icon: 'speedometer-outline', val: `${weather?.windSpeed ?? '--'}km/h`, label: getWindDir(weather?.windDir ?? 0), color: '#A78BFA' },
              { icon: 'umbrella-outline', val: `${weather?.rainfall ?? 0}mm`, label: 'Rain', color: '#34D399' },
              { icon: 'sunny-outline', val: `UV ${weather?.uvIndex ?? '--'}`, label: weather?.cloudCover != null ? weather.cloudCover + '%' : '--', color: '#FBBF24' },
            ].map((s, i) => (
              <View key={i} style={styles.statItem}>
                <Ionicons name={s.icon as any} size={18} color={s.color} />
                <Text style={styles.statVal}>{s.val}</Text>
                <Text style={styles.statLabel}>{s.label}</Text>
              </View>
            ))}
          </BlurView>
        </Animated.View>

        {/* ── DISASTER RISK HERO CARD ── */}
        {topRisk && (
          <Animated.View style={[styles.section, { opacity: fadeAnim }]}>
            <TouchableOpacity
              onPress={() => navigation.navigate('Search', { lat: coords.lat, lon: coords.lon })}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={
                  topRisk.risk === 'critical' ? ['#7F1D1D','#991B1B'] :
                  topRisk.risk === 'high' ? ['#7C2D12','#9A3412'] :
                  topRisk.risk === 'medium' ? ['#713F12','#92400E'] :
                  ['#14532D','#166534']
                }
                style={styles.riskHeroCard}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
              >
                <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill} />
                <View style={styles.riskHeroInner}>
                  <View>
                    <Text style={styles.riskHeroLabel}>⚡ TOP RISK RIGHT NOW</Text>
                    <Text style={styles.riskHeroType}>{getDisaster(topRisk.type as DisasterType).icon} {topRisk.type.toUpperCase()}</Text>
                    <Text style={styles.riskHeroReason}>{topRisk.reason}</Text>
                  </View>
                  <View style={styles.riskHeroRight}>
                    <Animated.Text style={[styles.riskHeroProb, { transform: [{ scale: pulseAnim }] }]}>
                      {topRisk.probability}%
                    </Animated.Text>
                    <View style={[styles.riskLevelBadge, { backgroundColor: getRisk(topRisk.risk).bg, borderColor: getRisk(topRisk.risk).border }]}>
                      <Text style={[styles.riskLevelText, { color: getRisk(topRisk.risk).text }]}>{topRisk.risk.toUpperCase()}</Text>
                    </View>
                  </View>
                </View>
                <View style={styles.probBar}>
                  <View style={[styles.probFill, {
                    width: `${topRisk.probability}%`,
                    backgroundColor: getRisk(topRisk.risk).color,
                  }]} />
                </View>
              </LinearGradient>
            </TouchableOpacity>
          </Animated.View>
        )}

        {/* ── HOURLY RAIN FORECAST ── */}
        {weather && (
          <Animated.View style={[styles.section, { opacity: fadeAnim }]}>
            <Text style={styles.sectionTitle}>Hourly Rain Forecast</Text>
            <BlurView intensity={30} tint="light" style={styles.hourlyCard}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 8 }}>
                {weather.hourlyTemp.slice(0, 12).map((temp, i) => {
                  const rain = weather.hourlyRain[i] || 0;
                  const now = new Date();
                  now.setHours(now.getHours() + i);
                  const hour = now.getHours().toString().padStart(2, '0') + ':00';
                  const maxRain = Math.max(...weather.hourlyRain.slice(0, 12), 1);
                  return (
                    <View key={i} style={styles.hourlyItem}>
                      <Text style={styles.hourlyHour}>{i === 0 ? 'Now' : hour}</Text>
                      <View style={styles.rainBarWrap}>
                        <View style={[styles.rainBar, {
                          height: Math.max(4, (rain / maxRain) * 50),
                          backgroundColor: rain > 5 ? '#60A5FA' : rain > 0 ? '#93C5FD' : 'rgba(255,255,255,0.15)',
                        }]} />
                      </View>
                      <Text style={styles.hourlyRain}>{rain > 0 ? `${rain.toFixed(1)}` : '—'}</Text>
                      <Text style={styles.hourlyTemp}>{temp}°</Text>
                    </View>
                  );
                })}
              </ScrollView>
            </BlurView>
          </Animated.View>
        )}

        {/* ── ALL DISASTER RISKS ── */}
        <Animated.View style={[styles.section, { opacity: fadeAnim }]}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Disaster Risk Assessment</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Search', { lat: coords.lat, lon: coords.lon })}>
              <Text style={styles.seeAll}>See All →</Text>
            </TouchableOpacity>
          </View>
          {risks.map((risk, i) => {
            const d = getDisaster(risk.type as DisasterType);
            const r = getRisk(risk.risk);
            return (
              <TouchableOpacity
                key={i}
                style={[styles.riskCard, { borderColor: i === 0 ? r.border : 'rgba(255,255,255,0.1)' }]}
                activeOpacity={0.8}
              >
                <BlurView intensity={25} tint="light" style={StyleSheet.absoluteFill} />
                <View style={styles.riskCardInner}>
                  <LinearGradient
                    colors={[d.grad[0] + '30', d.grad[1] + '15']}
                    style={styles.riskIconBg}
                  >
                    <Text style={styles.riskIcon}>{d.icon}</Text>
                  </LinearGradient>
                  <View style={styles.riskCardContent}>
                    <View style={styles.riskCardTop}>
                      <Text style={styles.riskCardTitle}>{risk.type.charAt(0).toUpperCase() + risk.type.slice(1)}</Text>
                      <View style={[styles.riskBadge, { backgroundColor: r.bg, borderColor: r.border }]}>
                        {risk.risk === 'critical' && (
                          <Animated.View style={[styles.miniDot, { backgroundColor: r.color, opacity: pulseAnim }]} />
                        )}
                        <Text style={[styles.riskBadgeText, { color: r.text }]}>{risk.risk.toUpperCase()}</Text>
                      </View>
                    </View>
                    <Text style={styles.riskReason} numberOfLines={1}>{risk.reason}</Text>
                    <View style={styles.riskMeterRow}>
                      <View style={styles.riskMeter}>
                        <Animated.View style={[styles.riskMeterFill, {
                          width: `${risk.probability}%`,
                          backgroundColor: r.color,
                        }]} />
                      </View>
                      <Text style={[styles.riskProb, { color: r.color }]}>{risk.probability}%</Text>
                    </View>
                    <Text style={styles.riskSource}>📡 {risk.dataSource}</Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
        </Animated.View>

        {/* ── 7-DAY FORECAST ── */}
        {weather && (
          <Animated.View style={[styles.section, { opacity: fadeAnim }]}>
            <Text style={styles.sectionTitle}>7-Day Forecast</Text>
            <BlurView intensity={30} tint="light" style={styles.weekCard}>
              {weather.weekDays.map((day, i) => (
                <View key={i} style={[styles.weekRow, i < 6 && styles.weekRowBorder]}>
                  <Text style={styles.weekDay}>{i === 0 ? 'Today' : day}</Text>
                  <Text style={styles.weekIcon}>{getWeatherEmoji(0)}</Text>
                  <View style={styles.weekRain}>
                    {(weather.dailyRain[i] ?? 0) > 0 && (
                      <>
                        <Ionicons name="water" size={10} color="#60A5FA" />
                        <Text style={styles.weekRainVal}>{Math.round(weather.dailyRain[i])}mm</Text>
                      </>
                    )}
                  </View>
                  <View style={styles.weekTemps}>
                    <Text style={styles.weekHigh}>{weather.dailyMaxTemp[i]}°</Text>
                    <View style={styles.weekTempBar}>
                      <View style={[styles.weekTempFill, { width: '70%' }]} />
                    </View>
                    <Text style={styles.weekLow}>{weather.dailyMinTemp[i]}°</Text>
                  </View>
                </View>
              ))}
            </BlurView>
          </Animated.View>
        )}

        {/* ── SUN INFO + EXTRA STATS ── */}
        {weather && (
          <Animated.View style={[styles.section, { opacity: fadeAnim }]}>
            <View style={styles.extraGrid}>
              {[
                { label: 'Sunrise', val: weather.sunrise, icon: '🌅' },
                { label: 'Sunset', val: weather.sunset, icon: '🌇' },
                { label: 'Pressure', val: `${weather.pressure} hPa`, icon: '🌡️' },
                { label: 'Visibility', val: `${weather.visibility} km`, icon: '👁️' },
              ].map((item, i) => (
                <BlurView key={i} intensity={25} tint="light" style={styles.extraCard}>
                  <Text style={styles.extraIcon}>{item.icon}</Text>
                  <Text style={styles.extraVal}>{item.val}</Text>
                  <Text style={styles.extraLabel}>{item.label}</Text>
                </BlurView>
              ))}
            </View>
          </Animated.View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#4682B4' },
  loadingScreen: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loadingIcon: { fontSize: 60, marginBottom: 12 },
  loadingTitle: { fontSize: 32, fontWeight: '900', color: '#fff', letterSpacing: 1 },
  loadingSubtitle: { fontSize: 14, color: 'rgba(255,255,255,0.7)', marginTop: 6 },

  rainOverlay: { position: 'absolute', top: 0, left: 0, right: 0, height: 300, zIndex: 0 },
  raindrop: { position: 'absolute', width: 1.5, backgroundColor: 'rgba(255,255,255,0.6)', borderRadius: 1 },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingTop: 56, paddingBottom: 8,
  },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  locationText: { color: '#fff', fontSize: 15, fontWeight: '600', flex: 1 },
  alertBtnWrap: { position: 'relative', padding: 4 },
  alertDot: {
    position: 'absolute', top: 4, right: 4,
    width: 8, height: 8, borderRadius: 4, backgroundColor: '#EF4444', zIndex: 1,
  },

  heroSection: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 20 },
  tempRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 20 },
  bigTemp: { fontSize: 88, fontWeight: '900', color: '#fff', lineHeight: 90, letterSpacing: -4 },
  weatherDesc: { fontSize: 18, color: 'rgba(255,255,255,0.85)', fontWeight: '500', marginTop: 4 },
  feelsLike: { fontSize: 13, color: 'rgba(255,255,255,0.65)', marginTop: 4 },
  bigWeatherIcon: { alignItems: 'center', justifyContent: 'center', paddingTop: 10 },
  weatherEmoji: { fontSize: 72 },

  statsBlur: {
    flexDirection: 'row', borderRadius: 18,
    overflow: 'hidden', borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  statItem: { flex: 1, alignItems: 'center', paddingVertical: 14, gap: 4 },
  statVal: { color: '#fff', fontSize: 13, fontWeight: '700' },
  statLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 10, fontWeight: '500' },

  section: { paddingHorizontal: 16, marginBottom: 12 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#fff', marginBottom: 10 },
  seeAll: { fontSize: 13, color: 'rgba(255,255,255,0.6)', fontWeight: '500' },

  riskHeroCard: {
    borderRadius: 22, overflow: 'hidden',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)',
  },
  riskHeroInner: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', padding: 18,
  },
  riskHeroLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 10, fontWeight: '700', letterSpacing: 1, marginBottom: 4 },
  riskHeroType: { color: '#fff', fontSize: 22, fontWeight: '900', marginBottom: 4 },
  riskHeroReason: { color: 'rgba(255,255,255,0.75)', fontSize: 12, maxWidth: 200 },
  riskHeroRight: { alignItems: 'center', gap: 8 },
  riskHeroProb: { color: '#fff', fontSize: 38, fontWeight: '900', lineHeight: 40 },
  riskLevelBadge: {
    paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 8, borderWidth: 1,
  },
  riskLevelText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  probBar: { height: 3, backgroundColor: 'rgba(255,255,255,0.1)', marginHorizontal: 18, marginBottom: 14, borderRadius: 2 },
  probFill: { height: 3, borderRadius: 2 },

  hourlyCard: {
    borderRadius: 20, overflow: 'hidden',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
    paddingVertical: 14,
  },
  hourlyItem: { alignItems: 'center', width: 56, paddingHorizontal: 4 },
  hourlyHour: { color: 'rgba(255,255,255,0.65)', fontSize: 10, fontWeight: '500', marginBottom: 6 },
  rainBarWrap: { height: 56, justifyContent: 'flex-end', marginBottom: 4 },
  rainBar: { width: 8, borderRadius: 4, alignSelf: 'center' },
  hourlyRain: { color: '#93C5FD', fontSize: 10, fontWeight: '600', marginBottom: 2 },
  hourlyTemp: { color: '#fff', fontSize: 13, fontWeight: '700' },

  riskCard: {
    borderRadius: 18, overflow: 'hidden', marginBottom: 8,
    borderWidth: 1, position: 'relative',
  },
  riskCardInner: {
    flexDirection: 'row', alignItems: 'center',
    padding: 14, gap: 12,
  },
  riskIconBg: {
    width: 52, height: 52, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center',
  },
  riskIcon: { fontSize: 26 },
  riskCardContent: { flex: 1 },
  riskCardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 },
  riskCardTitle: { color: '#fff', fontSize: 15, fontWeight: '700' },
  riskBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 7, borderWidth: 1,
  },
  miniDot: { width: 5, height: 5, borderRadius: 3 },
  riskBadgeText: { fontSize: 9, fontWeight: '800', letterSpacing: 0.5 },
  riskReason: { color: 'rgba(255,255,255,0.6)', fontSize: 11, marginBottom: 6 },
  riskMeterRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 3 },
  riskMeter: { flex: 1, height: 4, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 2, overflow: 'hidden' },
  riskMeterFill: { height: 4, borderRadius: 2 },
  riskProb: { fontSize: 12, fontWeight: '800', minWidth: 36 },
  riskSource: { color: 'rgba(255,255,255,0.4)', fontSize: 9, fontWeight: '500' },

  weekCard: {
    borderRadius: 20, overflow: 'hidden',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 16,
  },
  weekRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  weekRowBorder: { borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.08)' },
  weekDay: { color: '#fff', fontSize: 14, fontWeight: '600', width: 52 },
  weekIcon: { fontSize: 20, width: 32 },
  weekRain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 3 },
  weekRainVal: { color: '#93C5FD', fontSize: 11 },
  weekTemps: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  weekHigh: { color: '#fff', fontSize: 14, fontWeight: '700', width: 32, textAlign: 'right' },
  weekTempBar: {
    width: 60, height: 4, backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 2, overflow: 'hidden',
  },
  weekTempFill: { height: 4, backgroundColor: '#FBBF24', borderRadius: 2 },
  weekLow: { color: 'rgba(255,255,255,0.5)', fontSize: 14, fontWeight: '600', width: 32 },

  extraGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  extraCard: {
    width: (width - 52) / 2, borderRadius: 16, overflow: 'hidden',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
    padding: 14, alignItems: 'center', gap: 4,
  },
  extraIcon: { fontSize: 28, marginBottom: 4 },
  extraVal: { color: '#fff', fontSize: 18, fontWeight: '800' },
  extraLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 11, fontWeight: '500' },
});
