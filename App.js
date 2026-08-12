import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  ScrollView,
  Modal,
  Alert,
  TextInput,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { setNotificationHandler, scheduleNotificationAsync, cancelAllScheduledNotificationsAsync, requestPermissionsAsync } from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { dailyAdvice, monthOverview } from './src/lunar';
import cropsData from './src/crops.json';
import {
  loadPremium,
  savePremium,
  loadNotifHour,
  saveNotifHour,
  loadNotifEnabled,
  saveNotifEnabled,
  loadNotes,
  saveNote,
} from './src/storage';

setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// Paleta "huerto lunar": verde profundo + crema + acentos
const C = {
  bg: '#0f2a1a',
  card: '#1b3f2a',
  card2: '#265a3d',
  accent: '#9fce63',
  moon: '#e9f2e4',
  gold: '#e8c56a',
  text: '#eaf5ec',
  textDim: '#a8c8b2',
  border: 'rgba(233,245,236,0.12)',
};

const TABS = [
  { key: 'hoy', label: 'Hoy', icon: '🌙' },
  { key: 'cal', label: 'Calendario', icon: '📅' },
  { key: 'guia', label: 'Guía', icon: '🥕' },
  { key: 'prem', label: 'Premium', icon: '⭐' },
];

const WEEK = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

const PRICING = [
  { key: 'mes', label: '1 mes', price: '2,99 €', sub: 'Se renueva cada mes', best: false },
  { key: 'año', label: '1 año', price: '14,99 €', sub: '2 meses gratis', best: true },
  { key: 'vitalicio', label: 'Vitalicio', price: '9,99 €', sub: 'Pago único', best: false },
];

const FREE_CROPS = 10; // cuántas fichas de cultivo gratis

export default function App() {
  const [tab, setTab] = useState('hoy');
  const [premium, setPremium] = useState(false);
  const [notifHour, setNotifHour] = useState(8);
  const [notifEnabled, setNotifEnabled] = useState(false);
  const [notes, setNotes] = useState({});
  const [selectedDay, setSelectedDay] = useState(null);
  const [monthOffset, setMonthOffset] = useState(0);

  useEffect(() => { (async () => {
    setPremium(await loadPremium());
    setNotifHour(await loadNotifHour());
    setNotifEnabled(await loadNotifEnabled());
    setNotes(await loadNotes());
  })(); }, []);

  const today = new Date();
  const todayKey = today.toISOString().slice(0, 10);
  const todayAdv = dailyAdvice(today);

  const togglePremium = async (v) => { setPremium(v); await savePremium(v); };

  const setHour = async (h) => { setNotifHour(h); await saveNotifHour(h); if (notifEnabled) await applyNotification(h); };

  const toggleNotif = async (v) => {
    setNotifEnabled(v);
    await saveNotifEnabled(v);
    if (v) {
      await applyNotification(notifHour);
    } else {
      await cancelAllScheduledNotificationsAsync();
    }
  };

  const applyNotification = async (hour) => {
    const { status } = await requestPermissionsAsync();
    if (status !== 'granted') { Alert.alert('Permiso necesario', 'Activa las notificaciones en ajustes del sistema.'); return; }
    await cancelAllScheduledNotificationsAsync();
    const adv = dailyAdvice(new Date());
    const trigger = {
      type: 'daily',
      hour,
      minute: 0,
    };
    await scheduleNotificationAsync({
      content: { title: `${adv.icon} ${adv.name}`, body: adv.advice, sound: 'default' },
      trigger,
    });
  };

  // Contador hasta la próxima luna nueva/llena
  const nextKeyPhase = useCallback(() => {
    for (let i = 1; i <= 30; i++) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
      const b = dailyAdvice(d).broad;
      if (b === 'nueva') return { days: i, label: 'luna nueva', icon: '🌑' };
      if (b === 'llena') return { days: i, label: 'luna llena', icon: '🌕' };
    }
    return { days: 0, label: '', icon: '' };
  }, []);

  const nkp = nextKeyPhase();

  const baseMonth = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
  const monthDays = monthOverview(baseMonth.getFullYear(), baseMonth.getMonth());
  const firstWeekday = (baseMonth.getDay() + 6) % 7; // lunes=0

  const renderDayModal = () => {
    if (!selectedDay) return null;
    const date = new Date(today.getFullYear(), today.getMonth() + monthOffset, selectedDay.day, 12);
    const adv = dailyAdvice(date);
    return (
      <Modal transparent visible animationType="fade" onRequestClose={() => setSelectedDay(null)}>
        <View style={styles.modalWrap}>
          <View style={styles.modalCard}>
            <Text style={styles.modalDate}>{selectedDay.day} · {MESES[baseMonth.getMonth()]} {baseMonth.getFullYear()}</Text>
            <Text style={styles.modalIcon}>{adv.icon}</Text>
            <Text style={styles.modalTitle}>{adv.name}</Text>
            <Text style={styles.modalDim}>Iluminación {adv.fraction}% · Luna {adv.ascending ? 'ascendente ↑' : 'descendente ↓'}</Text>
            <Text style={styles.modalText}>{adv.advice}</Text>
            {!premium && monthOffset !== 0 ? (
              <Text style={styles.modalLock}>🔒 Los consejos de otros meses son Premium</Text>
            ) : null}
            <TouchableOpacity style={styles.btn} onPress={() => setSelectedDay(null)}>
              <Text style={styles.btnText}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    );
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#16351f', '#0f2a1a']} style={styles.header}>
        <Text style={styles.appTitle}>🌿 Calendario Lunar del Huerto</Text>
        {premium ? <View style={styles.premBadge}><Text style={styles.premBadgeText}>⭐ Premium</Text></View> : null}
      </LinearGradient>

      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        {tab === 'hoy' && (
          <HomeTab adv={todayAdv} date={today} nkp={nkp} notes={notes} todayKey={todayKey}
            onSaveNote={async (t) => { await saveNote(todayKey, t); setNotes(await loadNotes()); }} />
        )}
        {tab === 'cal' && (
          <CalTab baseMonth={baseMonth} monthOffset={monthOffset} setMonthOffset={setMonthOffset}
            monthDays={monthDays} firstWeekday={firstWeekday} setSelectedDay={setSelectedDay}
            premium={premium} />
        )}
        {tab === 'guia' && <GuiaTab premium={premium} onUpgrade={() => setTab('prem')} />}
        {tab === 'prem' && (
          <PremTab premium={premium} onBuy={togglePremium} notifHour={notifHour} setHour={setHour}
            notifEnabled={notifEnabled} toggleNotif={toggleNotif} />
        )}
      </ScrollView>

      <View style={styles.tabbar}>
        {TABS.map(t => (
          <TouchableOpacity key={t.key} style={[styles.tabItem, tab === t.key && styles.tabItemActive]}
            onPress={() => setTab(t.key)}>
            <Text style={styles.tabIcon}>{t.icon}</Text>
            <Text style={[styles.tabLabel, tab === t.key && styles.tabLabelActive]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {renderDayModal()}
    </View>
  );
}

function HomeTab({ adv, date, nkp, notes, todayKey, onSaveNote }) {
  const [noteDraft, setNoteDraft] = useState(notes[todayKey] || '');
  return (
    <View>
      <View style={styles.card}>
        <Text style={styles.bigIcon}>{adv.icon}</Text>
        <Text style={styles.bigTitle}>{adv.name}</Text>
        <Text style={styles.dateLine}>
          {date.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}
        </Text>
        <View style={styles.chipRow}>
          <View style={styles.chip}><Text style={styles.chipText}>Iluminación {adv.fraction}%</Text></View>
          <View style={styles.chip}><Text style={styles.chipText}>{adv.ascending ? '🌙 ascendente ↑' : '🌙 descendente ↓'}</Text></View>
          <View style={styles.chip}><Text style={styles.chipText}>{adv.zodiac.sym} Luna en {adv.zodiac.name}</Text></View>
        </View>
        {nkp.days > 0 && (
          <Text style={styles.nextPhase}>En {nkp.days} día{nkp.days > 1 ? 's' : ''}: {nkp.icon} {nkp.label}</Text>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>🌱 Qué hacer hoy en el huerto</Text>
        <Text style={styles.cardText}>{adv.advice}</Text>
        <View style={styles.cropChips}>
          {adv.crops.map(c => <View key={c} style={styles.cropChip}><Text style={styles.cropChipText}>{c}</Text></View>)}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>📝 Nota del día</Text>
        <TextInput
          style={styles.noteInput}
          value={noteDraft}
          onChangeText={setNoteDraft}
          placeholder="Ej: he sembrado 2 hileras de zanahorias"
          placeholderTextColor={C.textDim}
          multiline
          maxLength={240}
        />
        <TouchableOpacity
          style={[styles.btn, styles.btnSmall]}
          onPress={() => { onSaveNote(noteDraft); Alert.alert('Guardado', 'Nota del huerto guardada.'); }}>
          <Text style={styles.btnText}>Guardar nota</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function CalTab({ baseMonth, monthOffset, setMonthOffset, monthDays, firstWeekday, setSelectedDay, premium }) {
  const cells = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(<View key={'pad' + i} style={styles.calCell} />);
  monthDays.forEach(d => {
    const locked = monthOffset !== 0 && !premium;
    cells.push(
      <TouchableOpacity key={d.day} style={[styles.calCell, locked && styles.calCellLocked]}
        onPress={() => setSelectedDay(d)}>
        <Text style={styles.calDayNum}>{d.day}</Text>
        <Text style={styles.calIcon}>{locked ? '🔒' : d.icon}</Text>
      </TouchableOpacity>
    );
  });
  return (
    <View>
      <View style={styles.calHeader}>
        <TouchableOpacity onPress={() => setMonthOffset(monthOffset - 1)}><Text style={styles.calNav}>‹</Text></TouchableOpacity>
        <Text style={styles.calMonth}>{MESES[baseMonth.getMonth()]} {baseMonth.getFullYear()}</Text>
        <TouchableOpacity onPress={() => setMonthOffset(monthOffset + 1)}><Text style={styles.calNav}>›</Text></TouchableOpacity>
      </View>
      <View style={styles.weekRow}>{WEEK.map(w => <Text key={w} style={styles.weekDay}>{w}</Text>)}</View>
      <View style={styles.calGrid}>{cells}</View>
      {monthOffset !== 0 && !premium && (
        <Text style={styles.lockHint}>🔒 Desbloquea el historial completo y futuros meses con Premium</Text>
      )}
    </View>
  );
}

function GuiaTab({ premium, onUpgrade }) {
  const groups = ['raiz', 'hoja', 'fruto'];
  const labels = { raiz: '🥕 Raíces y bulbos', hoja: '🥬 Hoja', fruto: '🍅 Fruto' };
  const items = groups.flatMap(g => cropsData.cultivos.filter(c => c.type === g).map(c => ({ ...c, group: g })));
  const visible = premium ? items : items.slice(0, FREE_CROPS);
  return (
    <View>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>🥕 Guía de siembra</Text>
        <Text style={styles.cardText}>
          {premium
            ? 'Toda la guía desbloqueada. Toca un cultivo para ver cuándo sembrarlo según la Luna.'
            : `Prueba ${FREE_CROPS} fichas gratis. Hazte Premium para desbloquear la guía completa.`}
        </Text>
      </View>
      {visible.map(c => (
        <View key={c.name} style={[styles.card, styles.cropCard]}>
          <Text style={styles.cropName}>{c.name} <Text style={styles.cropType}>· {labels[c.group]}</Text></Text>
          <Text style={styles.cropMonths}>Siembra: {c.sow.map(m => MESES[m - 1]).join(', ')}</Text>
          <Text style={styles.cropNote}>{c.note}</Text>
        </View>
      ))}
      {!premium && (
        <TouchableOpacity style={[styles.btn, styles.btnGold]} onPress={onUpgrade}>
          <Text style={styles.btnTextDark}>⭐ Desbloquear guía completa</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

function PremTab({ premium, onBuy, notifHour, setHour, notifEnabled, toggleNotif }) {
  return (
    <View>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>⭐ Premium</Text>
        {premium ? (
          <Text style={styles.cardText}>¡Gracias! Tienes Premium activo. Disfruta de la guía completa, todos los meses del calendario y el planificador ilimitado.</Text>
        ) : (
          <Text style={styles.cardText}>
            Desbloquea todo el huerto lunar: guía completa de cultivos, calendario de todos los meses y consejos de siembra personalizados.
            {'\n\n'}Pago único o suscripción. Sin anuncios, nunca.
          </Text>
        )}
      </View>

      {!premium && (
        <View>
          {PRICING.map(p => (
            <TouchableOpacity key={p.key} style={[styles.card, styles.priceCard, p.best && styles.priceCardBest]}
              onPress={() => onBuy(true)}>
              {p.best && <View style={styles.bestTag}><Text style={styles.bestTagText}>RECOMENDADO</Text></View>}
              <Text style={styles.priceLabel}>{p.label}</Text>
              <Text style={styles.priceValue}>{p.price}</Text>
              <Text style={styles.priceSub}>{p.sub}</Text>
            </TouchableOpacity>
          ))}
          <Text style={styles.smallPrint}>
            Por ahora la compra es simulada (sin pasarela). La integración real con Google Play Billing / RevenueCat
            llegará al publicar. El precio vitalicio de 9,99 € no volverá a estar disponible.
          </Text>
        </View>
      )}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>🔔 Recordatorio diario</Text>
        <Text style={styles.cardText}>Recibe cada mañana el consejo lunar para tu huerto.</Text>
        <View style={styles.hourRow}>
          <Text style={styles.hourLabel}>Hora</Text>
          <TouchableOpacity style={styles.hourBtn} onPress={() => setHour((notifHour + 23) % 24)}><Text style={styles.hourBtnText}>−</Text></TouchableOpacity>
          <Text style={styles.hourValue}>{String(notifHour).padStart(2, '0')}:00</Text>
          <TouchableOpacity style={styles.hourBtn} onPress={() => setHour((notifHour + 1) % 24)}><Text style={styles.hourBtnText}>+</Text></TouchableOpacity>
        </View>
        <TouchableOpacity
          style={[styles.btn, notifEnabled && styles.btnOn]}
          onPress={() => toggleNotif(!notifEnabled)}>
          <Text style={styles.btnText}>{notifEnabled ? '✅ Recordatorio activado' : 'Activar recordatorio diario'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: { paddingTop: 54, paddingBottom: 14, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  appTitle: { color: C.text, fontSize: 18, fontWeight: '700' },
  premBadge: { backgroundColor: C.gold, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 3 },
  premBadgeText: { color: '#3a2d00', fontSize: 11, fontWeight: '700' },
  body: { flex: 1 },
  bodyContent: { padding: 14, paddingBottom: 90 },
  tabbar: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: C.card, flexDirection: 'row', borderTopWidth: 1, borderTopColor: C.border, paddingBottom: 8 },
  tabItem: { flex: 1, alignItems: 'center', paddingVertical: 8 },
  tabItemActive: { backgroundColor: 'rgba(159,206,99,0.14)' },
  tabIcon: { fontSize: 18 },
  tabLabel: { color: C.textDim, fontSize: 11, marginTop: 2 },
  tabLabelActive: { color: C.accent, fontWeight: '700' },
  card: { backgroundColor: C.card, borderRadius: 14, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: C.border },
  cardTitle: { color: C.text, fontSize: 16, fontWeight: '700', marginBottom: 6 },
  cardText: { color: C.textDim, fontSize: 14, lineHeight: 21 },
  bigIcon: { fontSize: 64, textAlign: 'center' },
  bigTitle: { color: C.text, fontSize: 22, fontWeight: '800', textAlign: 'center', marginTop: 6 },
  dateLine: { color: C.textDim, fontSize: 14, textAlign: 'center', marginTop: 2, textTransform: 'capitalize' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginTop: 12 },
  chip: { backgroundColor: C.card2, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5 },
  chipText: { color: C.text, fontSize: 12 },
  nextPhase: { color: C.gold, fontSize: 13, textAlign: 'center', marginTop: 12, fontWeight: '600' },
  cropChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  cropChip: { backgroundColor: 'rgba(159,206,99,0.16)', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5 },
  cropChipText: { color: C.accent, fontSize: 12, fontWeight: '600' },
  noteInput: { backgroundColor: C.bg, color: C.text, borderRadius: 10, padding: 10, minHeight: 52, marginTop: 8, textAlignVertical: 'top', borderWidth: 1, borderColor: C.border },
  btn: { backgroundColor: C.accent, borderRadius: 12, paddingVertical: 13, alignItems: 'center', marginTop: 12 },
  btnSmall: { paddingVertical: 10 },
  btnText: { color: '#16351f', fontSize: 14, fontWeight: '700' },
  btnTextDark: { color: '#3a2d00', fontSize: 14, fontWeight: '700' },
  btnGold: { backgroundColor: C.gold },
  btnOn: { backgroundColor: C.gold },
  calHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, marginBottom: 8 },
  calNav: { color: C.accent, fontSize: 28, fontWeight: '700', paddingHorizontal: 10 },
  calMonth: { color: C.text, fontSize: 16, fontWeight: '700', textTransform: 'capitalize' },
  weekRow: { flexDirection: 'row', marginBottom: 4 },
  weekDay: { flex: 1, textAlign: 'center', color: C.textDim, fontSize: 12, fontWeight: '700' },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap', backgroundColor: C.card, borderRadius: 14, padding: 6, borderWidth: 1, borderColor: C.border },
  calCell: { width: '14.28%', aspectRatio: 0.9, alignItems: 'center', justifyContent: 'center', paddingVertical: 4 },
  calCellLocked: { opacity: 0.55 },
  calDayNum: { color: C.textDim, fontSize: 11 },
  calIcon: { fontSize: 18, marginTop: 1 },
  lockHint: { color: C.gold, fontSize: 12, textAlign: 'center', marginTop: 10 },
  cropCard: {},
  cropName: { color: C.text, fontSize: 15, fontWeight: '700' },
  cropType: { color: C.textDim, fontSize: 12, fontWeight: '400' },
  cropMonths: { color: C.accent, fontSize: 13, marginTop: 4, fontWeight: '600' },
  cropNote: { color: C.textDim, fontSize: 13, marginTop: 4, lineHeight: 18 },
  priceCard: { borderWidth: 1, borderColor: C.border },
  priceCardBest: { borderColor: C.gold, backgroundColor: 'rgba(232,197,106,0.08)' },
  bestTag: { position: 'absolute', top: -8, right: 12, backgroundColor: C.gold, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 },
  bestTagText: { color: '#3a2d00', fontSize: 9, fontWeight: '800' },
  priceLabel: { color: C.textDim, fontSize: 13 },
  priceValue: { color: C.text, fontSize: 24, fontWeight: '800', marginVertical: 2 },
  priceSub: { color: C.textDim, fontSize: 12 },
  smallPrint: { color: C.textDim, fontSize: 11, lineHeight: 15, marginTop: 8, textAlign: 'center', paddingHorizontal: 10 },
  hourRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, marginTop: 10 },
  hourLabel: { color: C.textDim, fontSize: 14 },
  hourBtn: { backgroundColor: C.card2, borderRadius: 10, width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  hourBtnText: { color: C.text, fontSize: 20, fontWeight: '700' },
  hourValue: { color: C.text, fontSize: 22, fontWeight: '800', minWidth: 64, textAlign: 'center' },
  modalWrap: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  modalCard: { backgroundColor: C.card, borderRadius: 16, padding: 22, width: '100%', maxWidth: 420, borderWidth: 1, borderColor: C.border },
  modalDate: { color: C.textDim, fontSize: 13, textAlign: 'center', textTransform: 'capitalize' },
  modalIcon: { fontSize: 52, textAlign: 'center', marginVertical: 8 },
  modalTitle: { color: C.text, fontSize: 18, fontWeight: '800', textAlign: 'center' },
  modalDim: { color: C.textDim, fontSize: 13, textAlign: 'center', marginTop: 4 },
  modalText: { color: C.text, fontSize: 14, lineHeight: 20, marginTop: 12, textAlign: 'center' },
  modalLock: { color: C.gold, fontSize: 12, textAlign: 'center', marginTop: 10 },
});
