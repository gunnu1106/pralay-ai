import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Animated, ActivityIndicator, StatusBar, RefreshControl,
  Dimensions, Modal,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { Colors, getDisaster, getRisk, RiskLevel, DisasterType } from '../theme/colors';
import {
  fetchEarthquakes, fetchWeather, assessDisasterRisk, DisasterRisk,
} from '../services/api';

const { width } = Dimensions.get('window');

interface AlertEntry extends DisasterRisk {
  locationName: string;
  lat: number;
  lon: number;
  id: string;
  fetchedAt: number;
}

const MONITOR_LOCATIONS = [
  { name: 'Mumbai', lat: 19.076, lon: 72.877, flag: '🇮🇳' },
  { name: 'Tokyo', lat: 35.689, lon: 139.692, flag: '🇯🇵' },
  { name: 'Los Angeles', lat: 34.052, lon: -118.244, flag: '🇺🇸' },
  { name: 'Jakarta', lat: -6.208, lon: 106.845, flag: '🇮🇩' },
  { name: 'Istanbul', lat: 41.015, lon: 28.979, flag: '🇹🇷' },
  { name: 'Manila', lat: 14.599, lon: 120.984, flag: '🇵🇭' },
  { name: 'Lima', lat: -12.046, lon: -77.043, flag: '🇵🇪' },
  { name: 'Tehran', lat: 35.689, lon: 51.389, flag: '🇮🇷' },
  { name: 'Delhi', lat: 28.614, lon: 77.209, flag: '🇮🇳' },
  { name: 'Mexico City', lat: 19.433, lon: -99.133, flag: '🇲🇽' },
];

const RISK_ORDER: Record<RiskLevel, number> = { critical: 5, high: 4, medium: 3, low: 2, safe: 1 };

const DISASTER_INFO: Record<DisasterType, { title: string; what: string; doList: string[]; dontList: string[]; video: string }> = {
  earthquake: {
    title: 'Earthquake Safety',
    what: 'Ground shaking caused by tectonic plate movement. Can trigger tsunamis, landslides, and building collapses.',
    doList: ['DROP, COVER, and HOLD ON under sturdy furniture', 'Move away from windows and exterior walls', 'If outdoors, move away from buildings', 'After shaking stops, check for injuries', 'Expect aftershocks'],
    dontList: ["Don't run outside during shaking", "Don't use elevators", "Don't light matches or candles", "Don't drive near bridges"],
    video: 'earthquake',
  },
  flood: {
    title: 'Flood Safety',
    what: 'Overflow of water onto normally dry land. Flash floods can occur within minutes without warning.',
    doList: ['Move to higher ground immediately', 'Avoid walking in moving water', 'Turn off utilities at main switches', 'Disconnect electrical appliances', 'Follow evacuation orders immediately'],
    dontList: ["Don't drive through flooded roads", "Don't walk through moving water", "Don't drink flood water", "Don't return home until authorities say safe"],
    video: 'flood',
  },
  cyclone: {
    title: 'Cyclone / Hurricane Safety',
    what: 'Rapidly rotating storm system with low pressure center, strong winds, and heavy rain.',
    doList: ['Board up windows and doors', 'Stock emergency supplies for 3+ days', 'Evacuate if ordered', 'Stay indoors during the storm', 'Keep away from flooded areas'],
    dontList: ["Don't go outside during the eye of the storm", "Don't shelter under trees", "Don't use candles if gas might be leaking", "Don't wait too long to evacuate"],
    video: 'cyclone',
  },
  tsunami: {
    title: 'Tsunami Safety',
    what: 'Series of ocean waves with very long wavelengths, usually caused by earthquakes, volcanic eruptions, or submarine landslides.',
    doList: ['Move immediately to high ground', 'A strong earthquake near coast = go to high ground NOW', 'Stay there until officials say safe', 'Listen to emergency alerts', 'Know your local evacuation routes'],
    dontList: ["Don't go to the coast to watch waves", "Don't wait for an official warning", "Don't return to low-lying areas too early", "Don't swim or surf in warning areas"],
    video: 'tsunami',
  },
  landslide: {
    title: 'Landslide Safety',
    what: 'Movement of rock, earth, or debris down a slope. Heavy rain, earthquakes, and human activity are major causes.',
    doList: ['Evacuate if you notice cracking ground', 'Listen for rumbling or cracking sounds', 'Move away from natural disaster path', 'Contact local emergency services', 'Alert neighbors in risk areas'],
    dontList: ["Don't remain near steep hillsides during heavy rain", "Don't cross flooded streams", "Don't return until geologist confirms safety", "Don't build near unstable slopes"],
    video: 'landslide',
  },
  volcano: {
    title: 'Volcano Safety',
    what: 'Eruption of molten rock, ash, and gases from a vent in the Earth\'s surface.',
    doList: ['Follow evacuation orders immediately', 'Wear N95 masks against ash', 'Protect your eyes with goggles', 'Stay indoors, close windows', 'Cover water tanks and food stores'],
    dontList: ["Don't ignore evacuation warnings", "Don't go near lava flows", "Don't stand on ridges near eruption", "Don't drive through thick ash without filter"],
    video: 'volcano',
  },
};

// Animated pulsing ring for critical alerts
function PulseRing({ color }: { color: string }) {
  const scale = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(0.8)).current;
  useEffect(() => {
    Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(scale, { toValue: 1.8, duration: 1000, useNativeDriver: true }),
          Animated.timing(scale, { toValue: 1, duration: 1000, useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.timing(opacity, { toValue: 0, duration: 1000, useNativeDriver: true }),
          Animated.timing(opacity, { toValue: 0.8, duration: 1000, useNativeDriver: true }),
        ]),
      ])
    ).start();
  }, []);
  return (
    <Animated.View style={[styles.pulseRing, {
      borderColor: color, transform: [{ scale }], opacity,
    }]} />
  );
}

export default function AlertsScreen() {
  const [alerts, setAlerts] = useState<AlertEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<RiskLevel | 'all'>('all');
  const [selected, setSelected] = useState<AlertEntry | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const fadeAnims = useRef<Animated.Value[]>([]);
  const slideAnim = useRef(new Animated.Value(600)).current;
  const headerAnim = useRef(new Animated.Value(0)).current;
  const countAnim = useRef(new Animated.Value(0)).current;

  const loadAlerts = useCallback(async () => {
    const earthquakes = await fetchEarthquakes(7, 2.5);
    const all: AlertEntry[] = [];

    await Promise.all(
      MONITOR_LOCATIONS.map(async loc => {
        const weather = await fetchWeather(loc.lat, loc.lon);
        const risks = await assessDisasterRisk(loc.lat, loc.lon, weather, earthquakes);
        risks.filter(r => r.risk !== 'safe').forEach(r => {
          all.push({ ...r, locationName: loc.name, lat: loc.lat, lon: loc.lon, id: `${loc.name}-${r.type}`, fetchedAt: Date.now() });
        });
      })
    );

    all.sort((a, b) => RISK_ORDER[b.risk] - RISK_ORDER[a.risk] || b.probability - a.probability);

    // Ensure enough fade anims
    while (fadeAnims.current.length < all.length) fadeAnims.current.push(new Animated.Value(0));
    fadeAnims.current.forEach(a => a.setValue(0));

    setAlerts(all);
    setLoading(false);
    setRefreshing(false);

    // Staggered card animations
    Animated.parallel([
      Animated.timing(headerAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
      ...all.map((_, i) =>
        Animated.timing(fadeAnims.current[i], {
          toValue: 1, duration: 500, delay: 100 + i * 70, useNativeDriver: true,
        })
      ),
    ]).start();
  }, []);

  useEffect(() => { loadAlerts(); }, []);

  const onRefresh = () => {
    setRefreshing(true);
    headerAnim.setValue(0);
    fadeAnims.current.forEach(a => a.setValue(0));
    loadAlerts();
  };

  const openDetail = (alert: AlertEntry) => {
    setSelected(alert);
    setModalVisible(true);
    slideAnim.setValue(600);
    Animated.spring(slideAnim, { toValue: 0, useNativeDriver: true, tension: 55, friction: 9 }).start();
  };

  const closeDetail = () => {
    Animated.timing(slideAnim, { toValue: 600, duration: 300, useNativeDriver: true }).start(() => {
      setModalVisible(false);
      setSelected(null);
    });
  };

  const filtered = filter === 'all' ? alerts : alerts.filter(a => a.risk === filter);
  const criticalCount = alerts.filter(a => a.risk === 'critical').length;
  const highCount = alerts.filter(a => a.risk === 'high').length;

  const FILTERS: Array<{ label: string; val: RiskLevel | 'all' }> = [
    { label: '🌐 All', val: 'all' },
    { label: '🔴 Critical', val: 'critical' },
    { label: '🟠 High', val: 'high' },
    { label: '🟡 Medium', val: 'medium' },
    { label: '🟢 Low', val: 'low' },
  ];

  function timeAgo(ms: number) {
    const s = Math.round((Date.now() - ms) / 1000);
    if (s < 60) return `${s}s ago`;
    return `${Math.round(s / 60)}m ago`;
  }

  const loc = selected ? MONITOR_LOCATIONS.find(l => l.name === selected.locationName) : null;
  const info = selected ? DISASTER_INFO[selected.type] : null;

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#020817', '#080E1E', '#020817']} style={StyleSheet.absoluteFill} />

      {/* ── Header ── */}
      <Animated.View style={{ opacity: headerAnim, transform: [{ translateY: headerAnim.interpolate({ inputRange: [0, 1], outputRange: [-20, 0] }) }] }}>
        <LinearGradient colors={['#0F172A', 'transparent']} style={styles.headerGrad}>
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.title}>Global Alerts</Text>
              <Text style={styles.sub}>{MONITOR_LOCATIONS.length} cities • Real-time monitoring</Text>
            </View>
            {criticalCount > 0 && (
              <View style={styles.critBadge}>
                <PulseRing color={Colors.red} />
                <Text style={styles.critTxt}>{criticalCount} CRITICAL</Text>
              </View>
            )}
          </View>

          {/* Stats strip */}
          {!loading && (
            <View style={styles.statsStrip}>
              {[
                { n: criticalCount, label: 'Critical', color: Colors.red },
                { n: highCount, label: 'High', color: Colors.orange },
                { n: alerts.filter(a => a.risk === 'medium').length, label: 'Medium', color: Colors.yellow },
                { n: alerts.length, label: 'Total', color: Colors.textSub },
              ].map(st => (
                <View key={st.label} style={styles.statCell}>
                  <Text style={[styles.statNum, { color: st.color }]}>{st.n}</Text>
                  <Text style={styles.statLabel}>{st.label}</Text>
                </View>
              ))}
            </View>
          )}

          {/* Filters */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {FILTERS.map(f => {
              const risk = f.val !== 'all' ? getRisk(f.val as RiskLevel) : null;
              const active = filter === f.val;
              return (
                <TouchableOpacity key={f.val} onPress={() => setFilter(f.val)}
                  style={[styles.chip, active && risk ? { backgroundColor: risk.bg, borderColor: risk.border } : active ? styles.chipAllActive : null]}>
                  <Text style={[styles.chipTxt, active && risk ? { color: risk.text } : active ? { color: Colors.orange } : null]}>{f.label}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </LinearGradient>
      </Animated.View>

      {/* ── Content ── */}
      {loading ? (
        <View style={styles.loaderWrap}>
          <Animated.View style={{ opacity: countAnim }}>
            <ActivityIndicator size="large" color={Colors.orange} />
          </Animated.View>
          <ActivityIndicator size="large" color={Colors.orange} />
          <Text style={styles.loaderTxt}>Scanning {MONITOR_LOCATIONS.length} cities...</Text>
          <Text style={styles.loaderSub}>USGS + Open-Meteo + AI Assessment</Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.orange} />}
        >
          {filtered.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyIcon}>✅</Text>
              <Text style={styles.emptyTxt}>No {filter === 'all' ? '' : filter + ' '}alerts right now</Text>
              <Text style={styles.emptySub}>All monitored regions look safe</Text>
            </View>
          ) : (
            filtered.map((alert, i) => {
              const dis = getDisaster(alert.type);
              const risk = getRisk(alert.risk);
              const anim = fadeAnims.current[i] || new Animated.Value(1);
              const locData = MONITOR_LOCATIONS.find(l => l.name === alert.locationName);
              return (
                <Animated.View key={alert.id} style={{
                  opacity: anim,
                  transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }],
                }}>
                  <TouchableOpacity onPress={() => openDetail(alert)} activeOpacity={0.88}>
                    <View style={[styles.card, { borderColor: risk.border }]}>
                      <LinearGradient
                        colors={[risk.bg, 'transparent']}
                        style={StyleSheet.absoluteFill}
                        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                      />

                      {/* Critical pulse */}
                      {alert.risk === 'critical' && (
                        <View style={styles.pulseWrap}>
                          <PulseRing color={risk.color} />
                          <View style={[styles.pulseCore, { backgroundColor: risk.color }]} />
                        </View>
                      )}

                      {/* Top row */}
                      <View style={styles.cardTop}>
                        <View style={[styles.iconCircle, { backgroundColor: `${dis.color}22`, borderColor: `${dis.color}44` }]}>
                          <Text style={styles.cardIcon}>{dis.icon}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.cardType}>{alert.type.toUpperCase()}</Text>
                          <Text style={styles.cardLoc}>{locData?.flag} {alert.locationName}</Text>
                        </View>
                        <View>
                          <View style={[styles.riskBadge, { backgroundColor: risk.bg, borderColor: risk.border }]}>
                            <Text style={[styles.riskTxt, { color: risk.text }]}>{alert.risk.toUpperCase()}</Text>
                          </View>
                          <Text style={[styles.probNum, { color: risk.color }]}>{alert.probability}%</Text>
                        </View>
                      </View>

                      {/* Reason */}
                      <Text style={styles.reason}>{alert.reason}</Text>
                      <Text style={styles.details}>{alert.details}</Text>

                      {/* Probability bar */}
                      <View style={styles.probRow}>
                        <View style={styles.probTrack}>
                          <LinearGradient
                            colors={[risk.color, `${risk.color}66`]}
                            style={[styles.probFill, { width: `${Math.min(100, alert.probability)}%` as any }]}
                            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                          />
                        </View>
                        <Text style={[styles.probPct, { color: risk.color }]}>{alert.probability}%</Text>
                      </View>

                      {/* Footer */}
                      <View style={styles.cardFooter}>
                        <Text style={styles.sourceLabel}>{alert.dataSource}</Text>
                        <TouchableOpacity onPress={() => openDetail(alert)} style={styles.detailBtn}>
                          <Text style={styles.detailBtnTxt}>Safety Guide →</Text>
                        </TouchableOpacity>
                      </View>

                      {alert.risk === 'critical' && (
                        <TouchableOpacity style={styles.evacBtn} activeOpacity={0.85}>
                          <LinearGradient colors={Colors.gradRed} style={styles.evacGrad}>
                            <Text style={styles.evacTxt}>⚠️  EVACUATE NOW</Text>
                          </LinearGradient>
                        </TouchableOpacity>
                      )}
                    </View>
                  </TouchableOpacity>
                </Animated.View>
              );
            })
          )}
        </ScrollView>
      )}

      {/* ── Detail Modal ── */}
      <Modal visible={modalVisible} transparent animationType="none" onRequestClose={closeDetail}>
        <View style={styles.modalOverlay}>
          <TouchableOpacity style={StyleSheet.absoluteFill} onPress={closeDetail} />
          <Animated.View style={[styles.modalSheet, { transform: [{ translateY: slideAnim }] }]}>
            {selected && info && (() => {
              const dis = getDisaster(selected.type);
              const risk = getRisk(selected.risk);
              return (
                <>
                  <LinearGradient colors={['#0F172A', '#020817']} style={StyleSheet.absoluteFill} />

                  {/* Handle */}
                  <View style={styles.handle} />

                  {/* Modal header */}
                  <View style={[styles.modalHeader, { borderColor: risk.border }]}>
                    <LinearGradient colors={[risk.bg, 'transparent']} style={StyleSheet.absoluteFill} />
                    <Text style={styles.modalIcon}>{dis.icon}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.modalTitle}>{info.title}</Text>
                      <Text style={styles.modalLoc}>{loc?.flag} {selected.locationName} • {selected.risk.toUpperCase()}</Text>
                    </View>
                    <TouchableOpacity onPress={closeDetail} style={styles.closeBtn}>
                      <Text style={styles.closeTxt}>✕</Text>
                    </TouchableOpacity>
                  </View>

                  <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
                    {/* Risk probability */}
                    <View style={styles.modalSection}>
                      <View style={styles.probBig}>
                        <Text style={[styles.probBigNum, { color: risk.color }]}>{selected.probability}%</Text>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.probBigLabel}>Risk Probability</Text>
                          <Text style={styles.probBigSub}>{selected.reason}</Text>
                        </View>
                      </View>
                      <View style={styles.probTrackBig}>
                        <LinearGradient
                          colors={[risk.color, `${risk.color}44`]}
                          style={[styles.probFillBig, { width: `${Math.min(100, selected.probability)}%` as any }]}
                          start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                        />
                      </View>
                      <Text style={styles.detailsTxt}>{selected.details}</Text>
                      <Text style={styles.sourceTxt}>Data: {selected.dataSource}</Text>
                    </View>

                    {/* What is it */}
                    <View style={styles.modalSection}>
                      <Text style={styles.sectionTitle}>📖 What is {selected.type}?</Text>
                      <Text style={styles.sectionBody}>{info.what}</Text>
                    </View>

                    {/* DO list */}
                    <View style={[styles.modalSection, { borderColor: 'rgba(34,197,94,0.2)', borderWidth: 1 }]}>
                      <LinearGradient colors={['rgba(34,197,94,0.08)', 'transparent']} style={StyleSheet.absoluteFill} />
                      <Text style={[styles.sectionTitle, { color: Colors.green }]}>✅ What TO DO</Text>
                      {info.doList.map((item, i) => (
                        <View key={i} style={styles.listRow}>
                          <View style={[styles.listDot, { backgroundColor: Colors.green }]} />
                          <Text style={styles.listTxt}>{item}</Text>
                        </View>
                      ))}
                    </View>

                    {/* DON'T list */}
                    <View style={[styles.modalSection, { borderColor: 'rgba(239,68,68,0.2)', borderWidth: 1 }]}>
                      <LinearGradient colors={['rgba(239,68,68,0.08)', 'transparent']} style={StyleSheet.absoluteFill} />
                      <Text style={[styles.sectionTitle, { color: Colors.red }]}>❌ What NOT to do</Text>
                      {info.dontList.map((item, i) => (
                        <View key={i} style={styles.listRow}>
                          <View style={[styles.listDot, { backgroundColor: Colors.red }]} />
                          <Text style={styles.listTxt}>{item}</Text>
                        </View>
                      ))}
                    </View>

                    {/* Emergency contacts */}
                    <View style={styles.modalSection}>
                      <Text style={styles.sectionTitle}>📞 Emergency Numbers (India)</Text>
                      {[
                        { label: 'NDRF (National Disaster)', num: '011-24363260' },
                        { label: 'Police', num: '100' },
                        { label: 'Ambulance', num: '108' },
                        { label: 'Fire Brigade', num: '101' },
                        { label: 'Disaster Helpline', num: '1078' },
                      ].map(c => (
                        <View key={c.num} style={styles.contactRow}>
                          <Text style={styles.contactLabel}>{c.label}</Text>
                          <Text style={styles.contactNum}>{c.num}</Text>
                        </View>
                      ))}
                    </View>

                    <View style={{ height: 40 }} />
                  </ScrollView>
                </>
              );
            })()}
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bg },
  headerGrad: { paddingBottom: 8 },
  headerRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end',
    paddingTop: 56, paddingHorizontal: 20, paddingBottom: 12,
  },
  title: { fontSize: 28, fontWeight: '800', color: Colors.text, letterSpacing: -0.5 },
  sub: { fontSize: 13, color: Colors.textSub, marginTop: 4 },
  critBadge: {
    backgroundColor: 'rgba(239,68,68,0.15)', borderRadius: 12,
    paddingHorizontal: 10, paddingVertical: 6,
    borderWidth: 1, borderColor: 'rgba(239,68,68,0.4)',
    alignItems: 'center', justifyContent: 'center', position: 'relative',
  },
  critTxt: { color: Colors.red, fontSize: 11, fontWeight: '800' },
  pulseRing: {
    position: 'absolute', width: 44, height: 44, borderRadius: 22,
    borderWidth: 2,
  },
  statsStrip: {
    flexDirection: 'row', marginHorizontal: 16, marginBottom: 12,
    backgroundColor: Colors.bgCard, borderRadius: 16, padding: 12,
    borderWidth: 1, borderColor: Colors.border,
  },
  statCell: { flex: 1, alignItems: 'center' },
  statNum: { fontSize: 22, fontWeight: '800' },
  statLabel: { fontSize: 10, color: Colors.textMuted, marginTop: 2, textTransform: 'uppercase' },
  filterRow: { gap: 8, paddingHorizontal: 16, paddingBottom: 4 },
  chip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
    backgroundColor: Colors.bgCard, borderWidth: 1, borderColor: Colors.border,
  },
  chipAllActive: { backgroundColor: 'rgba(249,115,22,0.15)', borderColor: 'rgba(249,115,22,0.4)' },
  chipTxt: { color: Colors.textSub, fontSize: 13, fontWeight: '600' },
  loaderWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 8 },
  loaderTxt: { color: Colors.text, fontSize: 16, fontWeight: '700' },
  loaderSub: { color: Colors.textSub, fontSize: 13 },
  listContent: { paddingHorizontal: 16, paddingBottom: 100, paddingTop: 8 },
  empty: { alignItems: 'center', paddingTop: 80 },
  emptyIcon: { fontSize: 56, marginBottom: 16 },
  emptyTxt: { color: Colors.text, fontSize: 20, fontWeight: '700' },
  emptySub: { color: Colors.textSub, fontSize: 14, marginTop: 6 },
  card: {
    borderRadius: 22, borderWidth: 1, padding: 16, marginBottom: 14,
    overflow: 'hidden', backgroundColor: Colors.bgCard, position: 'relative',
  },
  pulseWrap: {
    position: 'absolute', top: 14, right: 14,
    width: 44, height: 44, alignItems: 'center', justifyContent: 'center',
  },
  pulseCore: { width: 8, height: 8, borderRadius: 4 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  iconCircle: {
    width: 48, height: 48, borderRadius: 24, borderWidth: 1,
    justifyContent: 'center', alignItems: 'center',
  },
  cardIcon: { fontSize: 22 },
  cardType: { fontSize: 13, fontWeight: '800', color: Colors.text, letterSpacing: 0.5 },
  cardLoc: { fontSize: 12, color: Colors.textSub, marginTop: 2 },
  riskBadge: {
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8,
    borderWidth: 1, alignSelf: 'flex-end',
  },
  riskTxt: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  probNum: { fontSize: 22, fontWeight: '800', textAlign: 'right', marginTop: 2 },
  reason: { fontSize: 13, color: Colors.text, marginBottom: 4 },
  details: { fontSize: 12, color: Colors.textSub, marginBottom: 10 },
  probRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  probTrack: { flex: 1, height: 5, backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: 3, overflow: 'hidden' },
  probFill: { height: '100%', borderRadius: 3 },
  probPct: { fontSize: 12, fontWeight: '700', width: 36, textAlign: 'right' },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sourceLabel: { fontSize: 11, color: Colors.textMuted },
  detailBtn: {},
  detailBtnTxt: { color: Colors.orange, fontSize: 12, fontWeight: '700' },
  evacBtn: { marginTop: 12, borderRadius: 14, overflow: 'hidden' },
  evacGrad: { paddingVertical: 12, alignItems: 'center' },
  evacTxt: { color: '#fff', fontWeight: '800', fontSize: 14, letterSpacing: 0.5 },

  // Modal
  modalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' },
  modalSheet: {
    height: '88%', borderTopLeftRadius: 30, borderTopRightRadius: 30,
    overflow: 'hidden', borderWidth: 1, borderColor: Colors.border,
  },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: Colors.textMuted, alignSelf: 'center', marginVertical: 14 },
  modalHeader: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20,
    paddingBottom: 16, gap: 14, borderBottomWidth: 1, overflow: 'hidden',
  },
  modalIcon: { fontSize: 40 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: Colors.text },
  modalLoc: { fontSize: 12, color: Colors.textSub, marginTop: 3 },
  closeBtn: { padding: 8, marginLeft: 'auto' },
  closeTxt: { color: Colors.textMuted, fontSize: 18 },
  modalSection: {
    margin: 16, marginBottom: 0, borderRadius: 18, padding: 16,
    backgroundColor: Colors.bgCard, overflow: 'hidden',
  },
  probBig: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 10 },
  probBigNum: { fontSize: 40, fontWeight: '800' },
  probBigLabel: { fontSize: 14, fontWeight: '700', color: Colors.text },
  probBigSub: { fontSize: 12, color: Colors.textSub, marginTop: 2 },
  probTrackBig: { height: 8, backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: 4, overflow: 'hidden', marginBottom: 10 },
  probFillBig: { height: '100%', borderRadius: 4 },
  detailsTxt: { fontSize: 13, color: Colors.textSub, marginBottom: 4 },
  sourceTxt: { fontSize: 11, color: Colors.textMuted },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: Colors.text, marginBottom: 10 },
  sectionBody: { fontSize: 13, color: Colors.textSub, lineHeight: 20 },
  listRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 8 },
  listDot: { width: 6, height: 6, borderRadius: 3, marginTop: 6, flexShrink: 0 },
  listTxt: { fontSize: 13, color: Colors.textSub, flex: 1, lineHeight: 20 },
  contactRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  contactLabel: { fontSize: 13, color: Colors.textSub },
  contactNum: { fontSize: 13, fontWeight: '700', color: Colors.orange },
});
