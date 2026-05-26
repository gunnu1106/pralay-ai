import React, { useState, useRef, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, FlatList, StyleSheet,
  Animated, ActivityIndicator, KeyboardAvoidingView, Platform, StatusBar,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { Colors, getDisaster } from '../theme/colors';
import { geocodeLocation, fetchWeather, fetchEarthquakes, assessDisasterRisk, DisasterRisk, LocationInfo } from '../services/api';

interface SearchResult {
  location: LocationInfo;
  topRisk: DisasterRisk | null;
}

const RECENT = ['Mumbai, India', 'Tokyo, Japan', 'Los Angeles, USA', 'Istanbul, Turkey'];

export default function SearchScreen({ navigation }: any) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searched, setSearched] = useState(false);
  const inputRef = useRef<TextInput>(null);

  const glowAnim = useRef(new Animated.Value(0)).current;
  const listAnim = useRef(new Animated.Value(0)).current;

  const onFocus = () => {
    Animated.timing(glowAnim, { toValue: 1, duration: 300, useNativeDriver: false }).start();
  };
  const onBlur = () => {
    Animated.timing(glowAnim, { toValue: 0, duration: 300, useNativeDriver: false }).start();
  };

  const glowBorder = glowAnim.interpolate({ inputRange: [0, 1], outputRange: ['rgba(249,115,22,0.15)', 'rgba(249,115,22,0.7)'] });
  const glowShadow = glowAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 20] });

  const search = useCallback(async (q: string) => {
    const term = q.trim();
    if (!term) return;
    setLoading(true);
    setSearched(true);
    listAnim.setValue(0);

    const loc = await geocodeLocation(term);
    if (!loc) {
      setResults([]);
      setLoading(false);
      return;
    }

    const [weather, earthquakes] = await Promise.all([
      fetchWeather(loc.lat, loc.lon),
      fetchEarthquakes(7, 2.5),
    ]);
    const risks = await assessDisasterRisk(loc.lat, loc.lon, weather, earthquakes);
    const topRisk = risks[0] || null;

    setResults([{ location: loc, topRisk }]);
    setLoading(false);
    Animated.spring(listAnim, { toValue: 1, useNativeDriver: true, tension: 60, friction: 8 }).start();
  }, []);

  const goToLocation = (item: SearchResult) => {
    navigation.navigate('HomeTab', {
      screen: 'Home',
      params: { customLocation: item.location },
    });
  };

  const RISK_COLOR: Record<string, string> = {
    critical: Colors.red, high: Colors.orange, medium: Colors.yellow,
    low: Colors.green, safe: Colors.cyan,
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#020817', '#0F172A', '#020817']} style={StyleSheet.absoluteFill} />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Search Location</Text>
        <Text style={styles.sub}>Get real-time disaster risk for any place</Text>
      </View>

      {/* Search Bar */}
      <Animated.View style={[styles.searchWrap, { borderColor: glowBorder, shadowRadius: glowShadow, shadowColor: Colors.orange }]}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          ref={inputRef}
          style={styles.input}
          placeholder="City, region, or country..."
          placeholderTextColor={Colors.textMuted}
          value={query}
          onChangeText={setQuery}
          onFocus={onFocus}
          onBlur={onBlur}
          onSubmitEditing={() => search(query)}
          returnKeyType="search"
          autoCapitalize="words"
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => { setQuery(''); setResults([]); setSearched(false); }}>
            <Text style={styles.clearBtn}>✕</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity style={styles.searchBtn} onPress={() => search(query)}>
          <LinearGradient colors={Colors.gradOrange} style={styles.searchBtnGrad}>
            <Text style={styles.searchBtnText}>Go</Text>
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>

      {/* Loading */}
      {loading && (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={Colors.orange} />
          <Text style={styles.loadingText}>Analyzing disaster risks...</Text>
        </View>
      )}

      {/* No Results */}
      {searched && !loading && results.length === 0 && (
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyIcon}>🌐</Text>
          <Text style={styles.emptyText}>Location not found</Text>
          <Text style={styles.emptySub}>Try a different city or country name</Text>
        </View>
      )}

      {/* Results */}
      {!loading && results.length > 0 && (
        <Animated.View style={{ opacity: listAnim, transform: [{ translateY: listAnim.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) }] }}>
          {results.map((item, i) => {
            const dis = item.topRisk ? getDisaster(item.topRisk.type) : null;
            const riskColor = item.topRisk ? RISK_COLOR[item.topRisk.risk] : Colors.green;
            return (
              <TouchableOpacity key={i} onPress={() => goToLocation(item)} activeOpacity={0.8}>
                <View style={[styles.resultCard, { borderColor: `${riskColor}33` }]}>
                  <LinearGradient colors={[`${riskColor}15`, 'transparent']} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
                  <View style={styles.resultLeft}>
                    <Text style={styles.resultIcon}>{dis?.icon || '📍'}</Text>
                    <View>
                      <Text style={styles.resultName}>{item.location.name}</Text>
                      <Text style={styles.resultSub}>{item.location.state}{item.location.state ? ', ' : ''}{item.location.country}</Text>
                      <Text style={styles.resultCoords}>{item.location.lat.toFixed(3)}° N, {item.location.lon.toFixed(3)}° E</Text>
                    </View>
                  </View>
                  <View style={styles.resultRight}>
                    {item.topRisk && (
                      <>
                        <View style={[styles.riskPill, { backgroundColor: `${riskColor}22`, borderColor: `${riskColor}55` }]}>
                          <Text style={[styles.riskPillText, { color: riskColor }]}>{item.topRisk.risk.toUpperCase()}</Text>
                        </View>
                        <Text style={[styles.riskType, { color: Colors.textSub }]}>{item.topRisk.type}</Text>
                        <Text style={[styles.riskProb, { color: riskColor }]}>{item.topRisk.probability}%</Text>
                      </>
                    )}
                    <Text style={styles.arrowIcon}>→</Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
        </Animated.View>
      )}

      {/* Recent Searches */}
      {!searched && (
        <View style={styles.recentWrap}>
          <Text style={styles.recentTitle}>Quick Search</Text>
          <View style={styles.recentChips}>
            {RECENT.map((r, i) => (
              <TouchableOpacity key={i} onPress={() => { setQuery(r); search(r); }} style={styles.chip}>
                <Text style={styles.chipText}>{r}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <View style={styles.tipsCard}>
            <Text style={styles.tipsTitle}>What Pralay Monitors</Text>
            {[
              { icon: '🌍', text: 'USGS real-time earthquake data (M2.5+)' },
              { icon: '🌊', text: 'Open-Meteo flood & rainfall forecasts' },
              { icon: '🌀', text: 'Cyclone formation risk by wind speed' },
              { icon: '⛰️', text: 'Landslide probability from terrain + rain' },
              { icon: '🌐', text: 'Tsunami triggers from offshore quakes' },
              { icon: '🌋', text: 'Volcanic zone proximity (Ring of Fire)' },
            ].map((tip, i) => (
              <View key={i} style={styles.tipRow}>
                <Text style={styles.tipIcon}>{tip.icon}</Text>
                <Text style={styles.tipText}>{tip.text}</Text>
              </View>
            ))}
          </View>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bg },
  header: { paddingTop: 60, paddingHorizontal: 20, paddingBottom: 20 },
  title: { fontSize: 28, fontWeight: '800', color: Colors.text, letterSpacing: -0.5 },
  sub: { fontSize: 14, color: Colors.textSub, marginTop: 4 },
  searchWrap: {
    marginHorizontal: 16, flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.bgCard, borderRadius: 16, borderWidth: 1.5,
    paddingHorizontal: 12, paddingVertical: 6, marginBottom: 20,
    shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.6,
  },
  searchIcon: { fontSize: 16, marginRight: 8 },
  input: { flex: 1, fontSize: 16, color: Colors.text, height: 44 },
  clearBtn: { color: Colors.textMuted, fontSize: 14, paddingHorizontal: 8 },
  searchBtn: { marginLeft: 6 },
  searchBtnGrad: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10 },
  searchBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  loadingWrap: { alignItems: 'center', paddingTop: 60 },
  loadingText: { color: Colors.textSub, marginTop: 12, fontSize: 14 },
  emptyWrap: { alignItems: 'center', paddingTop: 60 },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyText: { color: Colors.text, fontSize: 18, fontWeight: '700' },
  emptySub: { color: Colors.textSub, fontSize: 14, marginTop: 4 },
  resultCard: {
    marginHorizontal: 16, marginBottom: 12, borderRadius: 20, borderWidth: 1,
    padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: Colors.bgCard, overflow: 'hidden',
  },
  resultLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  resultIcon: { fontSize: 36, marginRight: 12 },
  resultName: { fontSize: 18, fontWeight: '700', color: Colors.text },
  resultSub: { fontSize: 13, color: Colors.textSub, marginTop: 2 },
  resultCoords: { fontSize: 11, color: Colors.textMuted, marginTop: 2 },
  resultRight: { alignItems: 'flex-end', gap: 4 },
  riskPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1 },
  riskPillText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  riskType: { fontSize: 11, textTransform: 'capitalize', marginTop: 2 },
  riskProb: { fontSize: 20, fontWeight: '800' },
  arrowIcon: { color: Colors.textMuted, fontSize: 18, marginTop: 4 },
  recentWrap: { paddingHorizontal: 16 },
  recentTitle: { fontSize: 16, fontWeight: '700', color: Colors.textSub, marginBottom: 12 },
  recentChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 24 },
  chip: {
    backgroundColor: Colors.bgCard, borderRadius: 20, paddingHorizontal: 14,
    paddingVertical: 8, borderWidth: 1, borderColor: Colors.border,
  },
  chipText: { color: Colors.textSub, fontSize: 13 },
  tipsCard: {
    backgroundColor: Colors.bgCard, borderRadius: 20, padding: 16,
    borderWidth: 1, borderColor: Colors.border,
  },
  tipsTitle: { fontSize: 15, fontWeight: '700', color: Colors.text, marginBottom: 12 },
  tipRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  tipIcon: { fontSize: 16, marginRight: 10, width: 24 },
  tipText: { color: Colors.textSub, fontSize: 13, flex: 1 },
});
