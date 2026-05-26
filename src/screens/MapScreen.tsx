import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Animated,
  StatusBar, ScrollView, ActivityIndicator, TextInput,
  FlatList, KeyboardAvoidingView, Platform, Keyboard,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors } from '../theme/colors';
import { fetchEarthquakes, EarthquakeFeature, geocodeLocation } from '../services/api';

const MAG_FILTERS = [
  { label: 'All M2.5+', val: 0 },
  { label: 'M4+', val: 4 },
  { label: 'M5+', val: 5 },
  { label: 'M6+', val: 6 },
];

interface SugResult { name: string; display: string; lat: number; lon: number; }

export default function MapScreen() {
  const [quakes, setQuakes] = useState<EarthquakeFeature[]>([]);
  const [loading, setLoading] = useState(true);
  const [magFilter, setMagFilter] = useState(0);
  const [searchText, setSearchText] = useState('');
  const [suggestions, setSuggestions] = useState<SugResult[]>([]);
  const [searching, setSearching] = useState(false);
  const webRef = useRef<WebView>(null);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const mapReady = useRef(false);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const filtered = magFilter === 0 ? quakes : quakes.filter(q => q.properties.mag >= magFilter);

  useEffect(() => {
    fetchEarthquakes(7, 2.5).then(d => { setQuakes(d); setLoading(false); });
  }, []);

  const inject = useCallback((js: string) => {
    webRef.current?.injectJavaScript(js + '; true;');
  }, []);

  const sendQuakes = useCallback((list: EarthquakeFeature[]) => {
    inject(`window.loadQuakes && window.loadQuakes(${JSON.stringify(list)})`);
  }, [inject]);

  useEffect(() => { if (mapReady.current) sendQuakes(filtered); }, [filtered]);

  const onMapReady = () => {
    if (mapReady.current) return;
    mapReady.current = true;
    Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }).start();
    setTimeout(() => sendQuakes(filtered), 1000);
  };

  // Search with Nominatim from RN (reliable, no WebView fetch issues)
  const onSearchChange = (text: string) => {
    setSearchText(text);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    if (text.trim().length < 3) { setSuggestions([]); return; }
    searchTimer.current = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(text)}&format=json&limit=6&addressdetails=1`,
          { headers: { 'User-Agent': 'PralayAI/1.0', 'Accept-Language': 'en' } }
        );
        const data = await res.json();
        setSuggestions(data.map((r: any) => ({
          name: r.display_name.split(',')[0],
          display: r.display_name.split(',').slice(0, 3).join(', '),
          lat: parseFloat(r.lat),
          lon: parseFloat(r.lon),
        })));
      } catch { setSuggestions([]); }
      setSearching(false);
    }, 400);
  };

  const goToLocation = (item: SugResult) => {
    Keyboard.dismiss();
    setSuggestions([]);
    setSearchText(item.name);
    inject(`map.flyTo([${item.lat}, ${item.lon}], 17, {duration:1.2}); true;`);
  };

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" />

      <Animated.View style={[StyleSheet.absoluteFill, { opacity: fadeAnim }]}>
        <WebView
          ref={webRef}
          style={s.map}
          source={{ html: buildHTML(), baseUrl: 'https://pralay-app.local' }}
          originWhitelist={['*']}
          javaScriptEnabled
          domStorageEnabled
          geolocationEnabled
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          mixedContentMode="always"
          onLoadEnd={onMapReady}
          onMessage={e => {
            try {
              const m = JSON.parse(e.nativeEvent.data);
              if (m.type === 'ready') onMapReady();
            } catch {}
          }}
          cacheEnabled={false}
          scrollEnabled={false}
          bounces={false}
        />
      </Animated.View>

      {loading && (
        <View style={s.loader}>
          <ActivityIndicator size="large" color={Colors.orange} />
          <Text style={s.loaderTxt}>Loading USGS earthquake data...</Text>
        </View>
      )}

      {/* Top overlay */}
      <View style={s.top} pointerEvents="box-none">
        <LinearGradient
          colors={['rgba(2,8,23,0.97)', 'rgba(2,8,23,0.7)', 'transparent']}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        <View style={s.headerRow} pointerEvents="auto">
          <View>
            <Text style={s.title}>World Map</Text>
            <Text style={s.sub}>{filtered.length} live earthquakes • Satellite</Text>
          </View>
          <View style={s.liveBadge}>
            <View style={s.liveDot} />
            <Text style={s.liveTxt}>LIVE</Text>
          </View>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterRow} pointerEvents="auto">
          {MAG_FILTERS.map(f => (
            <TouchableOpacity
              key={f.val}
              onPress={() => setMagFilter(f.val)}
              style={[s.chip, magFilter === f.val && s.chipOn]}
            >
              <Text style={[s.chipTxt, magFilter === f.val && s.chipTxtOn]}>{f.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* RN-side search bar */}
        <View style={s.searchWrap} pointerEvents="auto">
          <View style={s.searchRow}>
            <TextInput
              style={s.searchInput}
              value={searchText}
              onChangeText={onSearchChange}
              placeholder="🔍  Search colony, sector, city, pincode..."
              placeholderTextColor="#475569"
              returnKeyType="search"
              onSubmitEditing={() => {
                if (suggestions.length > 0) goToLocation(suggestions[0]);
              }}
            />
            {searching && <ActivityIndicator size="small" color={Colors.orange} style={s.searchSpinner} />}
          </View>
          {suggestions.length > 0 && (
            <View style={s.sugBox}>
              <FlatList
                data={suggestions}
                keyExtractor={(_, i) => String(i)}
                keyboardShouldPersistTaps="always"
                renderItem={({ item }) => (
                  <TouchableOpacity style={s.sugItem} onPress={() => goToLocation(item)}>
                    <Text style={s.sugName} numberOfLines={1}>📍 {item.name}</Text>
                    <Text style={s.sugSub} numberOfLines={1}>{item.display}</Text>
                  </TouchableOpacity>
                )}
                ItemSeparatorComponent={() => <View style={s.sugSep} />}
              />
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

function buildHTML(): string {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1.0,maximum-scale=1.0,user-scalable=no"/>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<style>
*{margin:0;padding:0;box-sizing:border-box}
html,body,#map{width:100%;height:100%;overflow:hidden;background:#020817}

/* Bottom toolbar */
#toolbar{
  position:absolute;bottom:14px;left:12px;right:12px;z-index:1000;
  display:flex;gap:6px;flex-wrap:wrap;justify-content:center;
}
.tool-btn{
  background:rgba(10,16,28,0.97);color:#94A3B8;
  border:1px solid rgba(255,255,255,0.1);border-radius:20px;
  padding:8px 13px;font-size:12px;font-weight:600;cursor:pointer;
  font-family:-apple-system,sans-serif;display:flex;align-items:center;gap:4px;
  box-shadow:0 4px 12px rgba(0,0,0,0.4);
}
.tool-btn.active{background:rgba(249,115,22,0.25);color:#F97316;border-color:rgba(249,115,22,0.5)}

/* Locate me button */
#locateBtn{
  position:absolute;right:14px;bottom:70px;z-index:1000;
  background:rgba(10,16,28,0.97);border:1px solid rgba(255,255,255,0.12);
  border-radius:14px;width:44px;height:44px;display:flex;align-items:center;
  justify-content:center;font-size:20px;cursor:pointer;
  box-shadow:0 4px 12px rgba(0,0,0,0.4);
}

/* Bookmarks button */
#bmBtn{
  position:absolute;right:14px;bottom:124px;z-index:1000;
  background:rgba(10,16,28,0.97);border:1px solid rgba(255,255,255,0.12);
  border-radius:14px;width:44px;height:44px;display:flex;align-items:center;
  justify-content:center;font-size:20px;cursor:pointer;
  box-shadow:0 4px 12px rgba(0,0,0,0.4);
}

/* Info panel */
#infoPanel{
  position:absolute;bottom:60px;left:12px;right:66px;z-index:1000;
  background:rgba(10,16,28,0.97);border-radius:18px;
  border:1px solid rgba(255,255,255,0.1);padding:12px 36px 12px 14px;
  display:none;box-shadow:0 8px 32px rgba(0,0,0,0.5);
}
#infoTitle{color:#F8FAFC;font-size:13px;font-weight:700;margin-bottom:2px;font-family:-apple-system,sans-serif}
#infoSub{color:#94A3B8;font-size:11px;line-height:1.5;font-family:-apple-system,sans-serif}
#infoClose{position:absolute;top:10px;right:12px;color:#475569;font-size:16px;cursor:pointer}

/* Measure tip */
#measureTip{
  position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);
  background:rgba(249,115,22,0.92);color:#fff;border-radius:10px;
  padding:8px 16px;font-size:13px;font-weight:700;z-index:1000;
  display:none;font-family:-apple-system,sans-serif;white-space:nowrap;pointer-events:none;
}

/* Bookmarks panel */
#bookmarkPanel{
  position:absolute;bottom:130px;right:66px;z-index:1000;
  background:rgba(10,16,28,0.97);border-radius:16px;
  border:1px solid rgba(255,255,255,0.1);padding:12px;
  display:none;max-height:260px;overflow-y:auto;min-width:210px;
  box-shadow:0 8px 32px rgba(0,0,0,0.5);
}
.bm-title{color:#94A3B8;font-size:11px;font-weight:700;letter-spacing:.5px;
  text-transform:uppercase;margin-bottom:8px;font-family:-apple-system,sans-serif}
.bm-item{
  color:#F8FAFC;font-size:13px;padding:7px 8px;border-radius:10px;cursor:pointer;
  display:flex;align-items:center;gap:6px;font-family:-apple-system,sans-serif;
  border-bottom:1px solid rgba(255,255,255,0.05);
}

/* Toast */
#toast{
  position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);
  background:rgba(15,23,42,0.97);color:#F8FAFC;padding:10px 18px;
  border-radius:12px;font-size:13px;display:none;z-index:1100;
  border:1px solid rgba(255,255,255,0.1);font-family:-apple-system,sans-serif;
  box-shadow:0 8px 32px rgba(0,0,0,0.5);pointer-events:none;
}

/* Leaflet overrides */
.leaflet-control-zoom{border:none!important;box-shadow:0 4px 12px rgba(0,0,0,0.4)!important;margin-bottom:160px!important}
.leaflet-control-zoom a{
  background:rgba(10,16,28,0.97)!important;color:#94A3B8!important;
  border:1px solid rgba(255,255,255,0.1)!important;width:34px!important;height:34px!important;
  line-height:34px!important;font-size:18px!important;
}
.leaflet-control-zoom a:hover{background:rgba(30,40,60,0.97)!important;color:#F8FAFC!important}
.leaflet-control-attribution{display:none!important}
.leaflet-popup-content-wrapper{
  background:rgba(10,16,28,0.97)!important;color:#F8FAFC!important;
  border:1px solid rgba(255,255,255,0.1)!important;border-radius:14px!important;
  box-shadow:0 8px 32px rgba(0,0,0,0.5)!important;
}
.leaflet-popup-tip-container{display:none}
.leaflet-popup-content{margin:10px 14px!important;font-size:13px!important;
  font-family:-apple-system,sans-serif!important;line-height:1.6!important}
.leaflet-popup-close-button{color:#94A3B8!important;top:6px!important;right:8px!important}
</style>
</head>
<body>
<div id="map"></div>

<!-- Bottom toolbar -->
<div id="toolbar">
  <div class="tool-btn active" id="btn-sat" onclick="setLayer('sat')">🛰️ Satellite</div>
  <div class="tool-btn" id="btn-hybrid" onclick="setLayer('hybrid')">🏙️ Labels</div>
  <div class="tool-btn" id="btn-road" onclick="setLayer('road')">🗺️ Road</div>
  <div class="tool-btn" id="btn-terrain" onclick="setLayer('terrain')">🗻 Terrain</div>
  <div class="tool-btn" id="btn-heat" onclick="toggleHeatmap()">🔥 Heatmap</div>
  <div class="tool-btn" id="btn-measure" onclick="toggleMeasure()">📏 Measure</div>
</div>

<div id="locateBtn" onclick="locateMe()">📍</div>
<div id="bmBtn" onclick="toggleBookmarks()">⭐</div>

<div id="measureTip">📏 Tap two points</div>

<div id="infoPanel">
  <div id="infoClose" onclick="document.getElementById('infoPanel').style.display='none'">✕</div>
  <div id="infoTitle"></div>
  <div id="infoSub"></div>
</div>

<div id="bookmarkPanel">
  <div class="bm-title">⭐ Saved Locations</div>
  <div id="bmList"></div>
</div>

<div id="toast"></div>

<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script src="https://unpkg.com/leaflet.heat@0.2.0/dist/leaflet-heat.js"></script>
<script>
// ── Tile layers ───────────────────────────────────────────────────────────────
// Google Satellite — zoom 21, full India coverage, gali/colony level detail
var satTile = L.tileLayer('https://mt{s}.google.com/vt/lyrs=s&x={x}&y={y}&z={z}', {
  maxZoom:21, subdomains:['0','1','2','3']
});
// Google Hybrid — satellite + colony names, sector, street labels (best for India)
var labelTile = L.tileLayer('https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', {
  maxZoom:21, subdomains:['0','1','2','3']
});
// Google Road — full road map with Hindi/English labels
var roadTile = L.tileLayer('https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
  maxZoom:21, subdomains:['0','1','2','3']
});
// Google Terrain — elevation + roads
var terrainTile = L.tileLayer('https://mt{s}.google.com/vt/lyrs=p&x={x}&y={y}&z={z}', {
  maxZoom:21, subdomains:['0','1','2','3']
});

var map = L.map('map', { center:[20,10], zoom:2, zoomControl:true, layers:[satTile], tap:false });
map.zoomControl.setPosition('bottomright');

var currentLayerKey = 'sat';
var eqGroup = L.layerGroup().addTo(map);
var heatLayer = null, heatOn = false;
var measureMode = false, measurePts = [], measureObjs = [];
var bookmarks = [];
try { bookmarks = JSON.parse(localStorage.getItem('pralay_bm')||'[]'); } catch(e){}

// ── Layer switch ──────────────────────────────────────────────────────────────
function setLayer(type) {
  [satTile,labelTile,roadTile,terrainTile].forEach(function(t){ map.removeLayer(t); });
  currentLayerKey = type;
  if (type === 'sat') {
    satTile.addTo(map); satTile.bringToBack();
  } else if (type === 'hybrid') {
    // Google Hybrid — satellite + colony/sector/street names
    labelTile.addTo(map); labelTile.bringToBack();
  } else if (type === 'road') {
    roadTile.addTo(map); roadTile.bringToBack();
  } else if (type === 'terrain') {
    terrainTile.addTo(map); terrainTile.bringToBack();
  }
  ['sat','hybrid','road','terrain'].forEach(function(k){
    var btn = document.getElementById('btn-'+k);
    if(btn) btn.classList.toggle('active', k===type);
  });
}

// ── Earthquake markers ────────────────────────────────────────────────────────
function magColor(m) {
  if(m>=7) return '#DC2626'; if(m>=6) return '#EA580C';
  if(m>=5) return '#D97706'; if(m>=4) return '#CA8A04';
  return '#16A34A';
}

window.loadQuakes = function(data) {
  eqGroup.clearLayers();
  var heat = [];
  data.forEach(function(q) {
    var coords = q.geometry.coordinates;
    var lat=coords[1], lng=coords[0], mag=q.properties.mag;
    var r = Math.max(6, mag*4), col = magColor(mag);
    var c = L.circleMarker([lat,lng],{radius:r,color:col,fillColor:col,fillOpacity:0.55,weight:1.5,opacity:0.85});
    c.bindPopup(
      '<b style="color:#F97316">M'+mag.toFixed(1)+'</b><br/>'+
      '<span style="color:#CBD5E1">'+(q.properties.place||'Unknown')+'</span><br/>'+
      '<span style="color:#475569;font-size:11px">'+new Date(q.properties.time).toUTCString()+'</span>'
    );
    eqGroup.addLayer(c);
    heat.push([lat,lng,mag/10]);
  });
  if(heatLayer) map.removeLayer(heatLayer);
  heatLayer = L.heatLayer(heat,{radius:28,blur:20,maxZoom:8,gradient:{0.2:'#16A34A',0.4:'#CA8A04',0.6:'#EA580C',0.8:'#DC2626',1:'#7C3AED'}});
  if(heatOn) heatLayer.addTo(map);
};

// ── Heatmap ───────────────────────────────────────────────────────────────────
function toggleHeatmap() {
  heatOn = !heatOn;
  var btn = document.getElementById('btn-heat');
  if(heatOn){ if(heatLayer) heatLayer.addTo(map); eqGroup.remove(); btn.classList.add('active'); }
  else { if(heatLayer) map.removeLayer(heatLayer); eqGroup.addTo(map); btn.classList.remove('active'); }
}

// ── Measure ───────────────────────────────────────────────────────────────────
function toggleMeasure() {
  measureMode = !measureMode;
  var btn = document.getElementById('btn-measure');
  var tip = document.getElementById('measureTip');
  btn.classList.toggle('active', measureMode);
  tip.style.display = measureMode ? 'block' : 'none';
  if(measureMode){ measurePts=[]; measureObjs.forEach(function(o){map.removeLayer(o);}); measureObjs=[]; }
}

map.on('click', function(e) {
  if(measureMode) {
    measurePts.push(e.latlng);
    var dot = L.circleMarker(e.latlng,{radius:5,color:'#F97316',fillColor:'#F97316',fillOpacity:1,weight:2}).addTo(map);
    measureObjs.push(dot);
    if(measurePts.length===2) {
      var line = L.polyline(measurePts,{color:'#F97316',weight:2,dashArray:'6,4'}).addTo(map);
      measureObjs.push(line);
      var km = (measurePts[0].distanceTo(measurePts[1])/1000).toFixed(2);
      document.getElementById('measureTip').textContent = '📏 '+km+' km';
      measurePts=[];
      setTimeout(function(){ measureObjs.forEach(function(o){map.removeLayer(o);}); measureObjs=[];
        document.getElementById('measureTip').textContent='📏 Tap two points'; }, 4000);
    }
    return;
  }
  // Reverse geocode via RN postMessage
  notify({ type:'reverseGeocode', lat:e.latlng.lat, lng:e.latlng.lng });
  showInfo('📍 '+e.latlng.lat.toFixed(5)+', '+e.latlng.lng.toFixed(5), 'Loading address...');
});

// ── Info panel ────────────────────────────────────────────────────────────────
function showInfo(title, sub) {
  document.getElementById('infoTitle').textContent = title;
  document.getElementById('infoSub').textContent = sub;
  document.getElementById('infoPanel').style.display = 'block';
}

// ── Locate me ─────────────────────────────────────────────────────────────────
function locateMe() {
  toast('📍 Getting location...');
  navigator.geolocation.getCurrentPosition(function(pos){
    map.flyTo([pos.coords.latitude, pos.coords.longitude], 17, {duration:1.5});
    hideToast();
  }, function(){ toast('Location access denied', 2000); });
}

// ── Bookmarks ─────────────────────────────────────────────────────────────────
function toggleBookmarks() {
  var p = document.getElementById('bookmarkPanel');
  p.style.display = p.style.display==='none'?'block':'none';
  renderBookmarks();
}
function renderBookmarks() {
  var list = document.getElementById('bmList');
  if(!bookmarks.length){ list.innerHTML='<div style="color:#475569;font-size:12px;padding:6px;font-family:-apple-system,sans-serif">No saved locations</div>'; return; }
  list.innerHTML = bookmarks.map(function(b,i){
    return '<div class="bm-item" onclick="goTo('+b.lat+','+b.lng+')">📍 '+b.name.slice(0,24)+
      '<span onclick="delBm('+i+');event.stopPropagation()" style="margin-left:auto;color:#EF4444;padding:2px 6px">✕</span></div>';
  }).join('');
}
function goTo(lat,lng){ map.flyTo([lat,lng],16,{duration:1.2}); document.getElementById('bookmarkPanel').style.display='none'; }
function delBm(i){ bookmarks.splice(i,1); try{localStorage.setItem('pralay_bm',JSON.stringify(bookmarks));}catch(e){} renderBookmarks(); }

// RN can call this to save bookmark
window.saveBookmark = function(name, lat, lng) {
  bookmarks = bookmarks.filter(function(b){ return b.name!==name; });
  bookmarks.unshift({name:name, lat:lat, lng:lng});
  if(bookmarks.length>20) bookmarks=bookmarks.slice(0,20);
  try{localStorage.setItem('pralay_bm',JSON.stringify(bookmarks));}catch(e){}
  toast('⭐ Saved!', 1500);
  renderBookmarks();
};

// ── Toast ─────────────────────────────────────────────────────────────────────
var toastTimer = null;
function toast(msg, ms) {
  var el = document.getElementById('toast');
  el.textContent=msg; el.style.display='block';
  clearTimeout(toastTimer);
  if(ms) toastTimer=setTimeout(hideToast,ms);
}
function hideToast(){ document.getElementById('toast').style.display='none'; }

// ── Notify RN ─────────────────────────────────────────────────────────────────
function notify(obj){ window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify(obj)); }
map.whenReady(function(){ notify({type:'ready'}); });
</script>
</body>
</html>`;
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#020817' },
  map: { flex: 1, backgroundColor: '#020817' },
  loader: { ...StyleSheet.absoluteFill, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(2,8,23,0.93)' },
  loaderTxt: { color: Colors.text, marginTop: 14, fontSize: 15, fontWeight: '700' },
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingBottom: 8 },
  headerRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingTop: 56, paddingHorizontal: 20, marginBottom: 10,
  },
  title: { fontSize: 24, fontWeight: '800', color: Colors.text },
  sub: { fontSize: 13, color: Colors.textSub, marginTop: 2 },
  liveBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: 'rgba(239,68,68,0.18)', borderRadius: 20,
    paddingHorizontal: 10, paddingVertical: 6,
    borderWidth: 1, borderColor: 'rgba(239,68,68,0.4)',
  },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: Colors.red },
  liveTxt: { color: Colors.red, fontSize: 11, fontWeight: '800' },
  filterRow: { gap: 8, paddingHorizontal: 16, paddingBottom: 2 },
  chip: {
    paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  chipOn: { backgroundColor: 'rgba(249,115,22,0.22)', borderColor: 'rgba(249,115,22,0.5)' },
  chipTxt: { color: Colors.textSub, fontSize: 13, fontWeight: '600' },
  chipTxtOn: { color: Colors.orange },
  // Search
  searchWrap: { marginHorizontal: 12, marginTop: 8 },
  searchRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(10,16,28,0.97)',
    borderWidth: 1.5, borderColor: 'rgba(249,115,22,0.4)',
    borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10,
  },
  searchInput: {
    flex: 1, color: Colors.text, fontSize: 14,
    fontWeight: '500', padding: 0,
  },
  searchSpinner: { marginLeft: 8 },
  sugBox: {
    backgroundColor: 'rgba(10,16,28,0.98)',
    borderRadius: 14, marginTop: 4,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5, shadowRadius: 16, elevation: 12,
    maxHeight: 260,
  },
  sugItem: { paddingHorizontal: 14, paddingVertical: 11 },
  sugName: { color: Colors.text, fontSize: 14, fontWeight: '600' },
  sugSub: { color: Colors.textSub, fontSize: 12, marginTop: 2 },
  sugSep: { height: 1, backgroundColor: 'rgba(255,255,255,0.05)' },
});
