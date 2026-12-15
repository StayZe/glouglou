import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Animated,
  AppState,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';

// ---------- Données ----------

type Day = { ml: number; goal: number };
type Store = { goal: number; days: Record<string, Day> };

const STORAGE_KEY = 'glouglou:v1';
const DEFAULT_GOAL = 2000;
const GOAL_STEP = 250;
const GOAL_MIN = 500;
const GOAL_MAX = 6000;
const KEEP_DAYS = 30;
// Boutons à droite de la bouteille, de haut en bas (en ml).
const AMOUNTS = [100, 500, -100];

function dayKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function daysAgo(n: number): Date {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - n);
  return d;
}

function prune(days: Record<string, Day>): Record<string, Day> {
  const oldest = dayKey(daysAgo(KEEP_DAYS));
  return Object.fromEntries(Object.entries(days).filter(([k]) => k >= oldest));
}

function formatMl(ml: number): string {
  return ml >= 1000 ? `${String(Number((ml / 1000).toFixed(2))).replace('.', ',')} L` : `${ml} ml`;
}

async function loadStore(): Promise<Store> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) {
      const s = JSON.parse(raw) as Store;
      if (typeof s.goal === 'number' && s.days && typeof s.days === 'object') return s;
    }
  } catch {
    // Données illisibles : on repart de zéro plutôt que de planter.
  }
  return { goal: DEFAULT_GOAL, days: {} };
}

// ---------- Couleurs ----------

const C = {
  bg: '#FFF1C9',
  ink: '#111111',
  water: '#2E9BFF',
  waterLight: '#7CC4FF',
  pink: '#FF5DA2',
  green: '#3DDC84',
  yellow: '#FFD23F',
  white: '#FFFFFF',
};
const BUTTON_COLORS = [C.yellow, C.green, C.pink];

// ---------- Bouton énorme ----------

function FatButton({
  onPress,
  color,
  children,
  style,
  label,
}: {
  onPress: () => void;
  color: string;
  children: ReactNode;
  style?: ViewStyle;
  label: string;
}) {
  return (
    <View style={[styles.fatWrap, style]}>
      <View style={styles.fatShadow} />
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => [
          styles.fatFace,
          { backgroundColor: color },
          pressed && { transform: [{ translateX: 8 }, { translateY: 8 }] },
        ]}
      >
        {children}
      </Pressable>
    </View>
  );
}

// ---------- Bouteille ----------

function Bottle({ ratio }: { ratio: number }) {
  const fill = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(fill, {
      toValue: Math.min(ratio, 1),
      friction: 6,
      tension: 40,
      useNativeDriver: false,
    }).start();
  }, [ratio, fill]);

  const height = fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <View style={styles.bottle} accessibilityLabel={`Bouteille remplie à ${Math.round(ratio * 100)} %`}>
      <View style={styles.cap} />
      <View style={styles.neck} />
      <View style={styles.body}>
        <Animated.View style={[styles.water, { height }]}>
          <View style={styles.waterTop} />
        </Animated.View>
        <View style={styles.label}>
          <Text style={styles.percent}>{Math.round(ratio * 100)}%</Text>
        </View>
      </View>
    </View>
  );
}

// ---------- Historique 7 jours ----------

const WEEKDAYS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

function History({ days, goal }: { days: Record<string, Day>; goal: number }) {
  const list = [7, 6, 5, 4, 3, 2, 1].map((n) => {
    const d = daysAgo(n);
    const entry = days[dayKey(d)];
    return { label: WEEKDAYS[d.getDay()], ml: entry?.ml ?? 0, goal: entry?.goal ?? goal };
  });
  const max = Math.max(...list.map((x) => Math.max(x.ml, x.goal)));

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>LES 7 DERNIERS JOURS</Text>
      <View style={styles.chart}>
        {list.map((x, i) => {
          const ok = x.ml >= x.goal;
          return (
            <View key={i} style={styles.barCol} accessibilityLabel={`${x.label} : ${formatMl(x.ml)}`}>
              <Text style={styles.barValue}>{(x.ml / 1000).toFixed(1).replace('.', ',')}</Text>
              <View style={styles.barTrack}>
                <View style={[styles.goalLine, { bottom: `${(x.goal / max) * 100}%` }]} />
                <View
                  style={[
                    styles.bar,
                    { height: `${(x.ml / max) * 100}%`, backgroundColor: ok ? C.green : C.water },
                  ]}
                />
              </View>
              <Text style={styles.barLabel}>{x.label}</Text>
              <Text style={styles.barCheck}>{ok ? '✔' : ' '}</Text>
            </View>
          );
        })}
      </View>
      <Text style={styles.legend}>en litres · trait = objectif · vert = réussi</Text>
    </View>
  );
}

// ---------- App ----------

export default function App() {
  const [store, setStore] = useState<Store | null>(null);
  const [today, setToday] = useState(() => dayKey(new Date()));
  const [editingGoal, setEditingGoal] = useState(false);
  const [draftGoal, setDraftGoal] = useState(DEFAULT_GOAL);

  useEffect(() => {
    loadStore().then(setStore);
    // Si l'app reste ouverte après minuit, on bascule sur le nouveau jour au retour.
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setToday(dayKey(new Date()));
    });
    return () => sub.remove();
  }, []);

  function save(next: Store) {
    const pruned = { ...next, days: prune(next.days) };
    setStore(pruned);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(pruned)).catch(() => {});
  }

  if (!store) return <View style={styles.screen} />;

  const todayDay = store.days[today] ?? { ml: 0, goal: store.goal };
  const ratio = todayDay.ml / store.goal;

  function add(ml: number) {
    const key = dayKey(new Date());
    setToday(key);
    const cur = store!.days[key]?.ml ?? 0;
    save({ ...store!, days: { ...store!.days, [key]: { ml: Math.max(0, cur + ml), goal: store!.goal } } });
  }

  function saveGoal() {
    const days = { ...store!.days };
    if (days[today]) days[today] = { ...days[today], goal: draftGoal };
    save({ goal: draftGoal, days });
    setEditingGoal(false);
  }

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>GLOU GLOU</Text>

        <View style={styles.row}>
          <Bottle ratio={ratio} />
          <View style={styles.column}>
            {AMOUNTS.map((ml, i) => (
              <FatButton
                key={ml}
                label={ml > 0 ? `Ajouter ${ml / 10} cl` : `Retirer ${-ml / 10} cl`}
                color={BUTTON_COLORS[i]}
                onPress={() => add(ml)}
                style={styles.columnItem}
              >
                <Text style={styles.fatText}>
                  {ml > 0 ? '+' : '−'}
                  {Math.abs(ml) / 10}
                </Text>
                <Text style={styles.unit}>cl</Text>
              </FatButton>
            ))}
          </View>
        </View>

        <Text style={styles.amount}>
          {formatMl(todayDay.ml)} <Text style={styles.amountGoal}>/ {formatMl(store.goal)}</Text>
        </Text>
        <Text style={styles.cheer}>
          {ratio >= 1 ? 'OBJECTIF ATTEINT 🎉' : `Encore ${formatMl(store.goal - todayDay.ml)} !`}
        </Text>


        <FatButton
          label="Changer l'objectif journalier"
          color={C.white}
          onPress={() => {
            setDraftGoal(store.goal);
            setEditingGoal(true);
          }}
          style={styles.goalButton}
        >
          <Text style={styles.goalButtonSmall}>OBJECTIF DU JOUR</Text>
          <Text style={styles.goalButtonBig}>{formatMl(store.goal)}</Text>
        </FatButton>

        <History days={store.days} goal={store.goal} />
      </ScrollView>

      <Modal visible={editingGoal} transparent animationType="slide" onRequestClose={() => setEditingGoal(false)}>
        <View style={styles.modalBg}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>OBJECTIF</Text>
            <Text style={styles.modalGoal}>{formatMl(draftGoal)}</Text>
            <View style={styles.modalRow}>
              <FatButton
                label="Diminuer l'objectif"
                color={C.pink}
                onPress={() => setDraftGoal((g) => Math.max(GOAL_MIN, g - GOAL_STEP))}
                style={styles.modalStep}
              >
                <Text style={styles.stepText}>−</Text>
              </FatButton>
              <FatButton
                label="Augmenter l'objectif"
                color={C.green}
                onPress={() => setDraftGoal((g) => Math.min(GOAL_MAX, g + GOAL_STEP))}
                style={styles.modalStep}
              >
                <Text style={styles.stepText}>+</Text>
              </FatButton>
            </View>
            <FatButton label="Valider l'objectif" color={C.yellow} onPress={saveGoal} style={styles.okButton}>
              <Text style={styles.okText}>OK !</Text>
            </FatButton>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ---------- Styles ----------

const BORDER = 5;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  scroll: { paddingTop: 56, paddingHorizontal: 18, paddingBottom: 48, alignItems: 'center' },
  title: {
    fontSize: 54,
    fontWeight: '900',
    color: C.ink,
    letterSpacing: -2,
    marginBottom: 18,
    transform: [{ rotate: '-3deg' }],
  },

  // Bouteille
  bottle: { alignItems: 'center' },
  cap: {
    width: 78,
    height: 34,
    backgroundColor: C.pink,
    borderWidth: BORDER,
    borderColor: C.ink,
    borderRadius: 10,
  },
  neck: {
    width: 58,
    height: 34,
    marginTop: -BORDER,
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderWidth: BORDER,
    borderColor: C.ink,
    borderTopWidth: 0,
  },
  body: {
    width: 158,
    height: 300,
    marginTop: -2,
    borderWidth: BORDER,
    borderColor: C.ink,
    borderRadius: 52,
    borderTopLeftRadius: 70,
    borderTopRightRadius: 70,
    backgroundColor: 'rgba(255,255,255,0.7)',
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  water: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: C.water },
  waterTop: { height: 14, backgroundColor: C.waterLight, borderBottomWidth: 3, borderColor: C.ink },
  label: {
    backgroundColor: C.white,
    borderWidth: BORDER,
    borderColor: C.ink,
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 14,
    transform: [{ rotate: '4deg' }],
  },
  percent: { fontSize: 30, fontWeight: '900', color: C.ink },

  amount: { fontSize: 38, fontWeight: '900', color: C.ink },
  amountGoal: { fontSize: 26, color: '#555' },
  cheer: { fontSize: 20, fontWeight: '800', color: C.ink, marginBottom: 22 },

  // Boutons
  fatWrap: { paddingRight: 8, paddingBottom: 8 },
  fatShadow: {
    position: 'absolute',
    top: 8,
    left: 8,
    right: 0,
    bottom: 0,
    backgroundColor: C.ink,
    borderRadius: 32,
  },
  fatFace: {
    flex: 1,
    borderWidth: BORDER,
    borderColor: C.ink,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  row: { width: '100%', flexDirection: 'row', alignItems: 'flex-end', gap: 14, marginBottom: 16 },
  column: { flex: 1, gap: 10 },
  columnItem: { height: 124 },
  fatText: { fontSize: 50, fontWeight: '900', color: C.ink, lineHeight: 56 },
  unit: { fontSize: 22, fontWeight: '900', color: C.ink },

  goalButton: { width: '100%', height: 130, marginTop: 14, marginBottom: 24 },
  goalButtonSmall: { fontSize: 18, fontWeight: '900', color: C.ink, letterSpacing: 2 },
  goalButtonBig: { fontSize: 52, fontWeight: '900', color: C.ink },

  // Historique
  card: {
    width: '100%',
    backgroundColor: C.white,
    borderWidth: BORDER,
    borderColor: C.ink,
    borderRadius: 28,
    padding: 16,
  },
  cardTitle: { fontSize: 20, fontWeight: '900', color: C.ink, marginBottom: 12, textAlign: 'center' },
  chart: { flexDirection: 'row', justifyContent: 'space-between', height: 220 },
  barCol: { flex: 1, alignItems: 'center' },
  barValue: { fontSize: 13, fontWeight: '800', color: C.ink, marginBottom: 4 },
  barTrack: { flex: 1, width: 30, justifyContent: 'flex-end' },
  bar: { width: '100%', borderWidth: 3, borderColor: C.ink, borderRadius: 8, minHeight: 6 },
  goalLine: { position: 'absolute', left: -6, right: -6, height: 3, backgroundColor: C.pink, zIndex: 1 },
  barLabel: { fontSize: 14, fontWeight: '900', color: C.ink, marginTop: 6 },
  barCheck: { fontSize: 16, fontWeight: '900', color: C.green },
  legend: { fontSize: 12, color: '#555', textAlign: 'center', marginTop: 6 },

  // Modale objectif
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modal: {
    backgroundColor: C.bg,
    borderTopWidth: BORDER,
    borderColor: C.ink,
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    padding: 22,
    paddingBottom: 40,
    alignItems: 'center',
  },
  modalTitle: { fontSize: 26, fontWeight: '900', color: C.ink, letterSpacing: 3 },
  modalGoal: { fontSize: 80, fontWeight: '900', color: C.ink, marginVertical: 8 },
  modalRow: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', marginBottom: 16 },
  modalStep: { width: '48%', height: 150 },
  stepText: { fontSize: 110, fontWeight: '900', color: C.ink, lineHeight: 120 },
  okButton: { width: '100%', height: 120 },
  okText: { fontSize: 56, fontWeight: '900', color: C.ink },
});
