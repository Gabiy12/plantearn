import { initializeApp } from "firebase/app";
import {
  getAuth,
  connectAuthEmulator,
  type User,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  signOut,
} from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  connectFirestoreEmulator,
  onSnapshot,
  collectionGroup,
  limit,
  orderBy,
  query,
  startAfter,
  where,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { connectFunctionsEmulator, getFunctions, httpsCallable } from "firebase/functions";
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { catalog, defaultPesoPrices } from "../functions/game.js";
import {
  set,
  restoreGuest,
  get,
  remoteHandler,
  notify,
  type Farm,
  type Item,
} from "./state";
const env = import.meta.env;
const app = initializeApp({
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  appId: env.VITE_FIREBASE_APP_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
});
const auth = getAuth(app),
  db = getFirestore(app),
  fn = getFunctions(app);
if (env.VITE_FIREBASE_PROJECT_ID === "demo-plantearn" &&
    ["127.0.0.1", "localhost"].includes(location.hostname)) {
  connectAuthEmulator(auth, "http://127.0.0.1:9097", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8087);
  connectFunctionsEmulator(fn, "127.0.0.1", 5001);
}
export const payoutAction = (a: Record<string, unknown>) =>
  httpsCallable(fn, "rewardWithdrawal")(a);
export type RewardPolicy = { enabled: boolean; terms: string };
export type PayoutRow = {
  id: string;
  uid: string;
  amount: number;
  method: string;
  masked: string;
  created: number;
  status: string;
  destination?: string;
  operator?: string;
  reference?: string;
  reason?: string;
};
export function watchPayouts(
  onPolicy: (p: RewardPolicy) => void,
  onBalance: (b: { available: number; held: number }) => void,
  onRows: (r: PayoutRow[]) => void,
  admin = false,
) {
  const uid = auth.currentUser?.uid,
    stops = [
      onSnapshot(
        doc(db, "shop", "withdrawals"),
        (d) =>
          onPolicy((d.data() as RewardPolicy) ?? { enabled: false, terms: "" }),
        (e) => notify(e.message),
      ),
    ];
  if (uid && auth.currentUser?.emailVerified) {
    stops.push(
      onSnapshot(
        doc(db, "rewardWallets", uid),
        (d) =>
          onBalance({
            available: d.data()?.available ?? 0,
            held: d.data()?.held ?? 0,
          }),
        (e) => notify(e.message),
      ),
    );
    const rows = admin
      ? query(
          collection(db, "payoutRequests"),
          where("status", "in", ["pending", "processing"]),
        )
      : query(
          collection(db, "rewardWallets", uid, "withdrawals"),
          orderBy("created", "desc"),
          limit(50),
        );
    stops.push(
      onSnapshot(
        rows,
        (d) =>
          onRows(
            d.docs
              .map((v) => ({ ...v.data(), id: v.id }) as PayoutRow)
              .sort((a, b) => b.created - a.created),
          ),
        (e) => notify(e.message),
      ),
    );
  }
  return () => stops.forEach((stop) => stop());
}
export const currentPayoutOperator = () => auth.currentUser?.uid;
const call = httpsCallable(fn, "farmAction");
remoteHandler(async (a) => {
  let r;
  try {
    r = await call(a);
  } catch (error) {
    if (
      !["functions/unavailable", "functions/deadline-exceeded"].includes(
        (error as any).code,
      )
    )
      throw error;
    r = await call(a);
  }
  set({ offset: (r.data as any).now - Date.now() });
  return r.data;
});
export function connect() {
  onSnapshot(doc(db, "shop", "conversion"), snap =>
    set({ coinsPerPeso: snap.data()?.coinsPerPeso ?? 100 }));
  onSnapshot(
    doc(db, "shop", "prices"),
    (snap) => set({ pesoPrices: { ...defaultPesoPrices, ...snap.data() } }),
    (e) => notify(e.message),
  );
  let unsub = () => {},
    generation = 0;
  onSnapshot(
    collection(db, "plants"),
    (snap) => {
      const items: Record<string, Item> = { ...catalog };
      snap.forEach((d) => {
        const item = d.data() as Item;
        const defaultImage = items[d.id]?.image;
        items[d.id] =
          !item.image && defaultImage ? { ...item, image: defaultImage } : item;
      });
      set({ items });
    },
    (e) => notify(e.message),
  );
  async function openFarm(u: User | null) {
    const g = ++generation;
    unsub();
    if (!u) {
      restoreGuest();
      return;
    }
    set({
      user: u.email || u.uid,
      verified: u.emailVerified,
      admin: false,
      ready: false,
      selected: null,
    });
    if (!u.emailVerified) {
      set({ panel: "Settings" });
      notify("Open the verification email, then reload your farm.");
      return;
    }
    try {
      const token = await u.getIdTokenResult();
      const r = await call({ type: "join", requestId: crypto.randomUUID() });
      if (g !== generation) return;
      set({
        admin: token.claims.admin === true,
        offset: (r.data as any).now - Date.now(),
      });
      unsub = onSnapshot(
        doc(db, "farms", u.uid),
        (d) => {
          if (d.exists()) set({ farm: d.data() as Farm, ready: true });
        },
        (e) => notify(e.message),
      );
    } catch (e) {
      notify((e as Error).message);
    }
  }
  onAuthStateChanged(auth, openFarm);
  window.addEventListener("online", () => {
    if (auth.currentUser && !get().ready) void openFarm(auth.currentUser);
  });
}
export async function login(email: string, pw: string, register: boolean) {
  if (register) {
    const c = await createUserWithEmailAndPassword(auth, email, pw);
    await sendEmailVerification(c.user);
  } else await signInWithEmailAndPassword(auth, email, pw);
}
export const logout = () => signOut(auth);
export type Standings = {
  rows: { name: string; score: number; rank: number }[];
  personal: { rank: number; score: number };
};
export async function standings(board: string) {
  return (
    await httpsCallable<{ board: string }, Standings>(
      fn,
      "farmStandings",
    )({ board })
  ).data;
}
export async function startCheckout(id: string, amount: number, coinsPerPeso?: number) {
  const result = await httpsCallable<
    { id: string; amount: number; coinsPerPeso?: number },
    { url?: string; fulfilled?: boolean }
  >(
    fn,
    "createCheckout",
  )({ id, amount, coinsPerPeso });
  if (result.data.fulfilled) notify("Purchase delivered to your farm.", "success");
  else if (result.data.url) window.location.assign(result.data.url);
}
export const manage = async (a: any) =>
  (await httpsCallable(fn, "manageGame")(a)).data as any;
export async function upload(file: File) {
  const loc = ref(
    getStorage(app),
    "catalog/" + crypto.randomUUID() + "-" + file.name,
  );
  await uploadBytes(loc, file, {
    contentType: file.name.endsWith(".glb") ? "model/gltf-binary" : file.type,
  });
  return getDownloadURL(loc);
}
export async function inspect(uid: string) {
  return (await getDoc(doc(db, "farms", uid))).data();
}
export async function logs(after?: QueryDocumentSnapshot) {
  const page = await getDocs(
    query(
      collectionGroup(db, "actions"),
      orderBy("time", "desc"),
      ...(after ? [startAfter(after)] : []),
      limit(100),
    ),
  );
  return {
    rows: page.docs.map((d) => d.data()),
    next: page.size === 100 ? page.docs.at(-1) : null,
  };
}
export async function settings() {
  return (await getDoc(doc(db, "settings/game"))).data();
}
export async function events() {
  return (await getDocs(collection(db, "events"))).docs
    .map((d) => d.data())
    .filter((e) => e.until > Date.now());
}
