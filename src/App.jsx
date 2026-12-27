import React, { useState, useEffect, useRef } from "react";
import {
  Plus,
  Trash2,
  Wallet,
  ShieldCheck,
  Sparkles,
  ArrowUpRight,
  ArrowDownRight,
  Search,
  ShoppingBag,
  CheckCircle2,
  AlertTriangle,
  Handshake,
  RotateCcw,
  Download,
  Upload,
  LogOut,
  Loader2,
} from "lucide-react";
import {
  signInWithRedirect,
  getRedirectResult,
  signOut,
  onAuthStateChanged,
} from "firebase/auth";
import { doc, onSnapshot, setDoc } from "firebase/firestore";
import { auth, googleProvider, db } from "./firebase";

const GROUPS = [
  { key: "Pendapatan", label: "Pendapatan", emoji: "💰" },
  { key: "Biaya Operasional", label: "Biaya Operasional", emoji: "🛠️" },
  { key: "Dividen (Hadiah)", label: "Dividen (Hadiah)", emoji: "🎁" },
];

const SUB_CATEGORIES = {
  Pendapatan: [
    { name: "Uang Saku", emoji: "💵" },
    { name: "Freelance", emoji: "💻" },
  ],
  "Biaya Operasional": [
    { name: "Biaya Transportasi (Gojek, Gofood, Shopeefood)", emoji: "🛵" },
    { name: "Bensin", emoji: "⛽" },
    { name: "Biaya Kos", emoji: "🏠" },
    { name: "Makan", emoji: "🍜" },
    { name: "Galon", emoji: "💧" },
  ],
  "Dividen (Hadiah)": [
    { name: "Shoping", emoji: "🛍️" },
    { name: "Jajan", emoji: "☕" },
    { name: "Games", emoji: "🎮" },
  ],
};

const MONTH_NAMES = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

export default function App() {
  // State Firebase Auth
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const [transactions, setTransactions] = useState([]);
  const [debts, setDebts] = useState([]);

  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth()); // 0–11
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());

  // State Form Catat Transaksi sesuai Excel
  const [txDate, setTxDate] = useState(() => now.toISOString().split("T")[0]);
  const [txGroup, setTxGroup] = useState("Biaya Operasional");
  const [txSubCategory, setTxSubCategory] = useState(
    SUB_CATEGORIES["Biaya Operasional"][0].name
  );
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [filterGroup, setFilterGroup] = useState("all");

  // State untuk Cek Kelayakan Beli (Aturan 10x)
  const [itemName, setItemName] = useState("");
  const [itemPrice, setItemPrice] = useState("");
  const [useManualSaving, setUseManualSaving] = useState(false);
  const [manualSaving, setManualSaving] = useState("");

  // State untuk Catatan Utang & Piutang
  const [debtType, setDebtType] = useState("owe");
  const [debtPerson, setDebtPerson] = useState("");
  const [debtAmount, setDebtAmount] = useState("");
  const [debtNote, setDebtNote] = useState("");
  const [debtDate, setDebtDate] = useState(
    () => new Date().toISOString().split("T")[0]
  );
  const [debtFilter, setDebtFilter] = useState("all");

  // State untuk navigasi tab responsif ("transaksi" | "cek10x" | "utang")
  const [activeTab, setActiveTab] = useState("transaksi");

  // Ref untuk input file Import JSON tersembunyi
  const fileInputRef = useRef(null);

  // Dengarkan status Login Google & tangkap hasil redirect
  useEffect(() => {
    getRedirectResult(auth).catch((error) => {
      console.error("Gagal redirect login:", error);
      alert("Gagal masuk dengan Google: " + error.code);
    });

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Sinkronisasi Real-Time dari Firestore per User (onSnapshot)
  useEffect(() => {
    if (!user) {
      setTransactions([]);
      setDebts([]);
      return;
    }

    setSyncing(true);
    const userDocRef = doc(db, "users", user.uid, "data", "tracker");

    const unsubscribe = onSnapshot(
      userDocRef,
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data();
          setTransactions(
            Array.isArray(data.smart_tracker_data)
              ? data.smart_tracker_data
              : []
          );
          setDebts(
            Array.isArray(data.debt_tracker_data) ? data.debt_tracker_data : []
          );
        } else {
          // Akun baru: mulai dari kosong
          setTransactions([]);
          setDebts([]);
        }
        setSyncing(false);
      },
      (error) => {
        console.error("Gagal membaca data Firestore:", error);
        setSyncing(false);
      }
    );

    return () => unsubscribe();
  }, [user]);

  // Helper simpan perubahan ke Cloud Firestore
  const saveToCloud = async (nextTransactions, nextDebts) => {
    if (!user) return;
    try {
      const userDocRef = doc(db, "users", user.uid, "data", "tracker");
      await setDoc(
        userDocRef,
        {
          smart_tracker_data: nextTransactions,
          debt_tracker_data: nextDebts,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
    } catch (error) {
      console.error("Gagal menyimpan ke Firestore:", error);
      alert("Gagal menyinkronkan data ke cloud. Periksa koneksi internetmu.");
    }
  };

  // Handler Login Google dengan Redirect (bebas blokir pop-up)
  const handleLogin = async () => {
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (error) {
      console.error("Gagal login Google:", error);
      alert("Gagal masuk dengan Google: " + error.code);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Gagal logout:", error);
    }
  };

  // Otomatis pilih sub-kategori pertama saat kelompok berubah
  const handleGroupChange = (newGroup) => {
    setTxGroup(newGroup);
    setTxSubCategory(SUB_CATEGORIES[newGroup][0].name);
  };

  const handleAdd = (e) => {
    e.preventDefault();
    if (!amount || Number(amount) <= 0) return;

    const newTx = {
      id: Date.now(),
      group: txGroup,
      category: txSubCategory,
      type: txGroup === "Pendapatan" ? "income" : "expense",
      amount: Number(amount),
      note: note.trim() || txSubCategory,
      date: txDate || new Date().toISOString().split("T")[0],
    };

    const nextTransactions = [newTx, ...transactions];
    setTransactions(nextTransactions);
    saveToCloud(nextTransactions, debts);
    setAmount("");
    setNote("");
  };

  const handleDelete = (id) => {
    const nextTransactions = transactions.filter((tx) => tx.id !== id);
    setTransactions(nextTransactions);
    saveToCloud(nextTransactions, debts);
  };

  const getEmoji = (subCatName) => {
    for (const grp of Object.values(SUB_CATEGORIES)) {
      const found = grp.find((c) => c.name === subCatName);
      if (found) return found.emoji;
    }
    return "📦";
  };

  // Normalisasi transaksi lama (jika ada) agar tetap terbaca aman
  const getTxGroup = (tx) => {
    if (tx.group) return tx.group;
    if (tx.type === "income") return "Pendapatan";
    if (tx.priority === "want") return "Dividen (Hadiah)";
    return "Biaya Operasional";
  };

  // Filter transaksi berdasarkan Bulan & Tahun terpilih
  const monthlyTransactions = transactions.filter((tx) => {
    if (!tx.date) return false;
    const [y, m] = tx.date.split("-").map(Number);
    return y === selectedYear && m - 1 === selectedMonth;
  });

  // Perhitungan Utama (Bulanan sesuai Excel)
  const totalPendapatan = monthlyTransactions
    .filter((t) => getTxGroup(t) === "Pendapatan")
    .reduce((acc, t) => acc + t.amount, 0);

  const totalOperasional = monthlyTransactions
    .filter((t) => getTxGroup(t) === "Biaya Operasional")
    .reduce((acc, t) => acc + t.amount, 0);

  const totalDividen = monthlyTransactions
    .filter((t) => getTxGroup(t) === "Dividen (Hadiah)")
    .reduce((acc, t) => acc + t.amount, 0);

  const labaDitahan = totalPendapatan - totalOperasional - totalDividen;
  const savingRate =
    totalPendapatan > 0 ? (labaDitahan / totalPendapatan) * 100 : 0;
  const isNormalSavingRate = savingRate >= 60;

  // Hitung total per sub-kategori pada bulan terpilih
  const getSubTotal = (groupKey, subName) =>
    monthlyTransactions
      .filter((t) => getTxGroup(t) === groupKey && t.category === subName)
      .reduce((acc, t) => acc + t.amount, 0);

  // Daftar tahun unik untuk dropdown (termasuk tahun saat ini & 2027)
  const availableYears = Array.from(
    new Set([
      now.getFullYear(),
      2027,
      ...transactions
        .map((t) => (t.date ? Number(t.date.split("-")[0]) : null))
        .filter(Boolean),
    ])
  ).sort((a, b) => a - b);

  const filteredTransactions = monthlyTransactions.filter((tx) => {
    if (filterGroup === "all") return true;
    return getTxGroup(tx) === filterGroup;
  });

  // Format Rupiah tanpa desimal (Rp0) & Persentase 2 desimal (0,00%)
  const formatRp = (num) => {
    const val = Math.round(num || 0);
    return val < 0
      ? `-Rp${Math.abs(val).toLocaleString("id-ID")}`
      : `Rp${val.toLocaleString("id-ID")}`;
  };

  const formatPct = (num) =>
    `${(Number.isFinite(num) ? num : 0).toFixed(2).replace(".", ",")}%`;

  // Menjaga tab "Cek 10x" tetap membaca saldo/tabungan dengan aman
  const currentBalance = labaDitahan;

  // Logika Perhitungan Cek Kelayakan Beli (Aturan 10x)
  const formatRupiah = (num) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(num || 0);

  const parsedPrice = Number(itemPrice) || 0;
  const activeSaving = useManualSaving
    ? Number(manualSaving) || 0
    : currentBalance;

  const targetTabungan = parsedPrice * 10;
  const rasio = parsedPrice > 0 ? activeSaving / parsedPrice : 0;
  const persentase =
    targetTabungan > 0
      ? Math.max(0, Math.min((activeSaving / targetTabungan) * 100, 100))
      : 0;
  const isLayak = parsedPrice > 0 && activeSaving >= targetTabungan;
  const kekurangan = Math.max(0, targetTabungan - activeSaving);

  // Ambil daftar nama teman unik
  const uniqueDebtNamesMap = new Map();
  const debtNameFrequency = new Map();

  debts.forEach((d) => {
    const cleanName = d.person.trim().replace(/\s+/g, " ");
    const key = cleanName.toLowerCase();
    if (!key) return;
    if (!uniqueDebtNamesMap.has(key)) {
      uniqueDebtNamesMap.set(key, cleanName);
    }
    debtNameFrequency.set(key, (debtNameFrequency.get(key) || 0) + 1);
  });

  const allUniqueDebtNames = Array.from(uniqueDebtNamesMap.values());

  const topDebtNames = Array.from(uniqueDebtNamesMap.entries())
    .sort(
      (a, b) =>
        (debtNameFrequency.get(b[0]) || 0) - (debtNameFrequency.get(a[0]) || 0)
    )
    .slice(0, 5)
    .map(([, displayName]) => displayName);

  // Handler & Logika Catatan Utang & Piutang
  const handleAddDebt = (e) => {
    e.preventDefault();
    if (!debtPerson.trim() || !debtAmount || Number(debtAmount) <= 0) return;

    const normalizedInput = debtPerson.trim().replace(/\s+/g, " ");
    const existingDisplayName = uniqueDebtNamesMap.get(
      normalizedInput.toLowerCase()
    );

    const newDebt = {
      id: Date.now(),
      type: debtType,
      person: existingDisplayName || normalizedInput,
      amount: Number(debtAmount),
      note:
        debtNote.trim() ||
        (debtType === "owe" ? "Utang ke teman" : "Teman ngutang"),
      date: debtDate || new Date().toISOString().split("T")[0],
      isPaid: false,
    };

    const nextDebts = [newDebt, ...debts];
    setDebts(nextDebts);
    saveToCloud(transactions, nextDebts);
    setDebtPerson("");
    setDebtAmount("");
    setDebtNote("");
    setDebtDate(new Date().toISOString().split("T")[0]);
  };

  const handleToggleDebtPaid = (id) => {
    const nextDebts = debts.map((item) =>
      item.id === id ? { ...item, isPaid: !item.isPaid } : item
    );
    setDebts(nextDebts);
    saveToCloud(transactions, nextDebts);
  };

  const handleDeleteDebt = (id) => {
    const nextDebts = debts.filter((item) => item.id !== id);
    setDebts(nextDebts);
    saveToCloud(transactions, nextDebts);
  };

  const handleSettlePerson = (normalizedKey) => {
    const nextDebts = debts.map((item) =>
      item.person.trim().toLowerCase() === normalizedKey && !item.isPaid
        ? { ...item, isPaid: true }
        : item
    );
    setDebts(nextDebts);
    saveToCloud(transactions, nextDebts);
  };

  // Logika Auto-Netting
  const netBalanceByPerson = Object.values(
    debts
      .filter((d) => !d.isPaid)
      .reduce((acc, item) => {
        const key = item.person.trim().toLowerCase();
        if (!acc[key]) {
          acc[key] = {
            key,
            displayName: item.person.trim(),
            totalAkuNgutang: 0,
            totalTemanNgutang: 0,
            unpaidCount: 0,
          };
        }
        if (item.type === "owe") {
          acc[key].totalAkuNgutang += item.amount;
        } else {
          acc[key].totalTemanNgutang += item.amount;
        }
        acc[key].unpaidCount += 1;
        return acc;
      }, {})
  )
    .map((entry) => ({
      ...entry,
      saldoBersih: entry.totalTemanNgutang - entry.totalAkuNgutang,
    }))
    .sort((a, b) => Math.abs(b.saldoBersih) - Math.abs(a.saldoBersih));

  const totalIOwe = debts
    .filter((d) => d.type === "owe" && !d.isPaid)
    .reduce((acc, d) => acc + d.amount, 0);

  const totalOwedToMe = debts
    .filter((d) => d.type === "owed" && !d.isPaid)
    .reduce((acc, d) => acc + d.amount, 0);

  const filteredDebts = debts.filter((d) => {
    if (debtFilter === "unpaid") return !d.isPaid;
    if (debtFilter === "paid") return d.isPaid;
    return true;
  });

  const navTabs = [
    { key: "transaksi", label: "Transaksi", icon: Wallet },
    { key: "cek10x", label: "Cek 10x", icon: ShoppingBag },
    { key: "utang", label: "Utang", icon: Handshake },
  ];

  // Export seluruh data ke file .json
  const handleExportData = () => {
    const today = new Date().toISOString().split("T")[0];
    const backupPayload = {
      app: "Expense & Saving Tracker",
      version: 1,
      exportedAt: new Date().toISOString(),
      smart_tracker_data: transactions,
      debt_tracker_data: debts,
    };

    const blob = new Blob([JSON.stringify(backupPayload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `backup-expense-tracker-${today}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Import & validasi file .json lalu langsung sinkron ke Firestore
  const handleImportData = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const parsed = JSON.parse(event.target?.result);
        const hasValidTransactions = Array.isArray(parsed?.smart_tracker_data);
        const hasValidDebts = Array.isArray(parsed?.debt_tracker_data);

        if (
          !parsed ||
          typeof parsed !== "object" ||
          (!hasValidTransactions && !hasValidDebts)
        ) {
          alert(
            "Format file JSON tidak valid! Pastikan kamu memilih file backup dari Expense & Saving Tracker."
          );
          return;
        }

        const confirmRestore = window.confirm(
          "Data cloud saat ini akan diganti dengan data dari file backup. Lanjutkan?"
        );
        if (!confirmRestore) return;

        const nextTransactions = hasValidTransactions
          ? parsed.smart_tracker_data
          : [];
        const nextDebts = hasValidDebts ? parsed.debt_tracker_data : [];

        setTransactions(nextTransactions);
        setDebts(nextDebts);
        await saveToCloud(nextTransactions, nextDebts);

        alert(
          `Data berhasil dipulihkan ke cloud! (${nextTransactions.length} transaksi & ${nextDebts.length} catatan utang-piutang).`
        );
      } catch {
        alert(
          "Gagal membaca file! Pastikan file yang dipilih berformat .json yang valid."
        );
      } finally {
        e.target.value = "";
      }
    };

    reader.readAsText(file);
  };

  // Tampilan Loading saat memeriksa sesi login
  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#0B0F19] text-slate-200 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-400" />
          <p className="text-sm text-slate-400">Memuat sesi akun...</p>
        </div>
      </div>
    );
  }

  // Tampilan Login Google jika belum masuk
  if (!user) {
    return (
      <div className="min-h-screen bg-[#0B0F19] text-slate-100 flex items-center justify-center p-4 font-sans">
        <div className="fixed inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-40 -left-40 w-96 h-96 bg-indigo-600/20 rounded-full blur-3xl" />
          <div className="absolute top-1/3 -right-40 w-96 h-96 bg-emerald-500/15 rounded-full blur-3xl" />
        </div>

        <div className="relative w-full max-w-md p-8 rounded-3xl bg-slate-900/80 border border-white/10 backdrop-blur-xl text-center space-y-6 shadow-2xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-400/20 text-indigo-300 text-xs font-medium">
            <Sparkles className="w-3.5 h-3.5" /> Cloud Sync Enabled
          </div>

          <div className="space-y-2">
            <h1 className="text-3xl font-bold tracking-tight text-white">
              Expense{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-sky-400 to-emerald-400">
                & Saving Tracker
              </span>
            </h1>
            <p className="text-sm text-slate-400">
              Masuk dengan akun Google agar catatan keuangan, aturan 10x, dan
              utang-piutangmu aman tersimpan di cloud serta sinkron otomatis di
              HP & PC.
            </p>
          </div>

          <button
            type="button"
            onClick={handleLogin}
            className="w-full py-3.5 px-4 rounded-2xl bg-white hover:bg-slate-100 text-slate-900 font-semibold text-sm flex items-center justify-center gap-3 shadow-lg transition cursor-pointer"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            Masuk dengan Google
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0F19] text-slate-100 p-4 pb-24 md:p-8 md:pb-8 font-sans selection:bg-indigo-500/30">
      {/* Efek cahaya latar belakang */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-indigo-600/20 rounded-full blur-3xl" />
        <div className="absolute top-1/3 -right-40 w-96 h-96 bg-emerald-500/15 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 left-1/3 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl" />
      </div>

      <div className="relative max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-400/20 text-indigo-300 text-xs font-medium mb-2">
              <Sparkles className="w-3.5 h-3.5" /> Smart Money Detector
              {syncing && (
                <Loader2 className="w-3 h-3 animate-spin ml-1 text-emerald-400" />
              )}
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-white">
              Expense{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-sky-400 to-emerald-400">
                & Saving Tracker
              </span>
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Lacak keuangan bulanan dengan struktur siap salin ke Excel.
            </p>
          </div>

          <div className="flex flex-col sm:items-end gap-3">
            {/* Info Akun Google & Logout */}
            <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-2xl bg-slate-900/80 border border-white/10 backdrop-blur-md">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || "User"}
                  className="w-6 h-6 rounded-full border border-white/20"
                />
              ) : (
                <div className="w-6 h-6 rounded-full bg-indigo-500/30 flex items-center justify-center text-xs font-bold text-indigo-200">
                  {(user.displayName || user.email || "U")[0].toUpperCase()}
                </div>
              )}
              <span className="text-xs font-medium text-slate-200 max-w-[140px] truncate">
                {user.displayName || user.email}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-[11px] font-semibold transition cursor-pointer"
                title="Keluar dari akun"
              >
                <LogOut className="w-3 h-3" />
                Keluar
              </button>
            </div>

            {/* Tombol Export & Import JSON */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportData}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-white/10 hover:border-indigo-400/40 text-slate-200 hover:text-white text-xs font-medium backdrop-blur-md transition cursor-pointer"
                title="Backup data ke file JSON"
              >
                <Download className="w-3.5 h-3.5 text-emerald-400" />
                Export
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-white/10 hover:border-sky-400/40 text-slate-200 hover:text-white text-xs font-medium backdrop-blur-md transition cursor-pointer"
                title="Pulihkan data dari file JSON"
              >
                <Upload className="w-3.5 h-3.5 text-sky-400" />
                Import
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                onChange={handleImportData}
                className="hidden"
              />
            </div>
          </div>
        </header>

        {/* Filter Bulan & Tahun */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-medium text-slate-400">
            Rekap Periode:{" "}
            <strong className="text-white">
              {MONTH_NAMES[selectedMonth]} {selectedYear}
            </strong>
          </p>
          <div className="flex items-center gap-2">
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="px-3 py-1.5 rounded-xl bg-slate-900/80 border border-white/10 text-white text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
            >
              {MONTH_NAMES.map((m, idx) => (
                <option key={m} value={idx} className="bg-slate-900">
                  {m}
                </option>
              ))}
            </select>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="px-3 py-1.5 rounded-xl bg-slate-900/80 border border-white/10 text-white text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
            >
              {availableYears.map((yr) => (
                <option key={yr} value={yr} className="bg-slate-900">
                  {yr}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Bento Grid: 4 Kartu Ringkasan Atas sesuai Excel */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          <div className="p-4 md:p-5 rounded-2xl bg-slate-900/70 border border-white/10 backdrop-blur-md hover:border-emerald-500/30 transition">
            <div className="flex items-center justify-between mb-2 md:mb-3">
              <span className="text-[11px] md:text-xs font-medium text-slate-400">
                Pendapatan
              </span>
              <div className="p-1.5 md:p-2 rounded-xl bg-emerald-500/15 text-emerald-400">
                <ArrowUpRight className="w-3.5 h-3.5 md:w-4 md:h-4" />
              </div>
            </div>
            <p className="text-lg md:text-2xl font-bold tracking-tight text-emerald-400">
              {formatRp(totalPendapatan)}
            </p>
            <p className="text-[10px] md:text-xs text-slate-500 mt-1">
              Uang Saku & Freelance
            </p>
          </div>

          <div className="p-4 md:p-5 rounded-2xl bg-slate-900/70 border border-white/10 backdrop-blur-md hover:border-sky-500/30 transition">
            <div className="flex items-center justify-between mb-2 md:mb-3">
              <span className="text-[11px] md:text-xs font-medium text-slate-400">
                Biaya Operasional
              </span>
              <div className="p-1.5 md:p-2 rounded-xl bg-sky-500/15 text-sky-400">
                <ShieldCheck className="w-3.5 h-3.5 md:w-4 md:h-4" />
              </div>
            </div>
            <p className="text-lg md:text-2xl font-bold tracking-tight text-slate-100">
              {formatRp(totalOperasional)}
            </p>
            <p className="text-[10px] md:text-xs text-slate-500 mt-1">
              Kebutuhan rutin bulanan
            </p>
          </div>

          <div className="p-4 md:p-5 rounded-2xl bg-gradient-to-br from-amber-500/15 to-slate-900/80 border border-amber-500/30 backdrop-blur-md hover:border-amber-400/50 transition">
            <div className="flex items-center justify-between mb-2 md:mb-3">
              <span className="text-[11px] md:text-xs font-medium text-amber-300">
                Dividen (Hadiah)
              </span>
              <div className="p-1.5 md:p-2 rounded-xl bg-amber-500/20 text-amber-400">
                <ArrowDownRight className="w-3.5 h-3.5 md:w-4 md:h-4" />
              </div>
            </div>
            <p className="text-lg md:text-2xl font-bold tracking-tight text-amber-400">
              {formatRp(totalDividen)}
            </p>
            <p className="text-[10px] md:text-xs text-amber-200/70 mt-1">
              Shoping, Jajan, Games
            </p>
          </div>

          <div
            className={`p-4 md:p-5 rounded-2xl border backdrop-blur-md transition ${
              isNormalSavingRate
                ? "bg-emerald-500/10 border-emerald-500/35"
                : "bg-slate-900/70 border-white/10"
            }`}
          >
            <div className="flex items-center justify-between mb-2 md:mb-3">
              <span className="text-[11px] md:text-xs font-medium text-slate-300">
                Laba Ditahan
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  isNormalSavingRate
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                    : "bg-slate-800 text-slate-300 border border-white/10"
                }`}
              >
                {formatPct(savingRate)}
              </span>
            </div>
            <p
              className={`text-lg md:text-2xl font-bold tracking-tight ${
                labaDitahan < 0
                  ? "text-rose-400"
                  : isNormalSavingRate
                  ? "text-emerald-400"
                  : "text-white"
              }`}
            >
              {formatRp(labaDitahan)}
            </p>
            <p className="text-[10px] md:text-xs text-slate-400 mt-1">
              Saving Rate (60–70% Normal)
            </p>
          </div>
        </div>

        {/* Navigasi Tab Desktop (Pill Tabs) */}
        <div className="hidden md:flex items-center gap-2 p-1.5 rounded-2xl bg-slate-900/80 border border-white/10 backdrop-blur-md w-fit">
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                  isActive
                    ? "bg-gradient-to-r from-indigo-500 to-sky-500 text-white shadow-lg shadow-indigo-500/20"
                    : "text-slate-400 hover:text-white hover:bg-white/5"
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: TRANSAKSI */}
        {activeTab === "transaksi" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleAdd}
                className="lg:col-span-4 p-6 rounded-3xl bg-slate-900/70 border border-white/10 backdrop-blur-md space-y-4 h-fit"
              >
                <h2 className="text-base font-semibold text-white flex items-center gap-2">
                  <span className="p-1.5 rounded-lg bg-indigo-500/20 text-indigo-400">
                    <Plus className="w-4 h-4" />
                  </span>
                  Catat Transaksi
                </h2>

                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">
                    Tanggal
                  </label>
                  <input
                    type="date"
                    value={txDate}
                    onChange={(e) => setTxDate(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">
                    Kelompok
                  </label>
                  <select
                    value={txGroup}
                    onChange={(e) => handleGroupChange(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
                  >
                    {GROUPS.map((grp) => (
                      <option
                        key={grp.key}
                        value={grp.key}
                        className="bg-slate-900"
                      >
                        {grp.emoji} {grp.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">
                    Sub-Kategori
                  </label>
                  <select
                    value={txSubCategory}
                    onChange={(e) => setTxSubCategory(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
                  >
                    {SUB_CATEGORIES[txGroup].map((sub) => (
                      <option
                        key={sub.name}
                        value={sub.name}
                        className="bg-slate-900"
                      >
                        {sub.emoji} {sub.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">
                    Nominal (Rp)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="Contoh: 25000"
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">
                    Catatan (opsional)
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Misal: Nasi goreng depan kos"
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-indigo-500 to-sky-500 hover:from-indigo-400 hover:to-sky-400 text-white text-sm font-semibold shadow-lg shadow-indigo-500/20 transition cursor-pointer"
                >
                  Simpan Transaksi
                </button>
              </form>

              <div className="lg:col-span-8 p-6 rounded-3xl bg-slate-900/70 border border-white/10 backdrop-blur-md">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                  <h2 className="text-base font-semibold text-white">
                    Riwayat {MONTH_NAMES[selectedMonth]} {selectedYear}
                  </h2>

                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { key: "all", label: "Semua" },
                      { key: "Pendapatan", label: "Pendapatan" },
                      { key: "Biaya Operasional", label: "Operasional" },
                      { key: "Dividen (Hadiah)", label: "Dividen" },
                    ].map((tab) => (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setFilterGroup(tab.key)}
                        className={`px-3 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
                          filterGroup === tab.key
                            ? "bg-white text-slate-950"
                            : "bg-slate-800/80 text-slate-400 hover:text-white"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredTransactions.length === 0 ? (
                  <div className="text-center py-14 text-slate-500">
                    <Search className="w-8 h-8 mx-auto mb-2 opacity-40" />
                    <p className="text-sm">
                      Belum ada transaksi di bulan dan filter ini.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                    {filteredTransactions.map((tx) => {
                      const grp = getTxGroup(tx);
                      return (
                        <div
                          key={tx.id}
                          className="group flex items-center justify-between p-3.5 rounded-2xl bg-slate-950/60 border border-white/5 hover:border-white/15 hover:bg-slate-800/40 transition"
                        >
                          <div className="flex items-center gap-3.5">
                            <div className="w-10 h-10 rounded-xl bg-slate-800/80 flex items-center justify-center text-lg">
                              {getEmoji(tx.category)}
                            </div>
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-sm text-white">
                                  {tx.note}
                                </span>
                                <span
                                  className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                                    grp === "Pendapatan"
                                      ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/20"
                                      : grp === "Dividen (Hadiah)"
                                      ? "bg-amber-500/15 text-amber-300 border border-amber-500/20"
                                      : "bg-sky-500/15 text-sky-300 border border-sky-500/20"
                                  }`}
                                >
                                  {grp}
                                </span>
                              </div>
                              <p className="text-xs text-slate-500 mt-0.5">
                                {tx.category} • {tx.date}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <span
                              className={`text-sm font-bold ${
                                grp === "Pendapatan"
                                  ? "text-emerald-400"
                                  : "text-slate-100"
                              }`}
                            >
                              {grp === "Pendapatan" ? "+" : "-"}
                              {formatRp(tx.amount)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDelete(tx.id)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                              title="Hapus"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="p-6 rounded-3xl bg-slate-900/70 border border-white/10 backdrop-blur-md space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    Rekap Bulanan (Siap Salin ke Excel)
                  </h2>
                  <p className="text-xs text-slate-400">
                    Urutan baris sama persis dengan tabel Excel periode{" "}
                    {MONTH_NAMES[selectedMonth]} {selectedYear}.
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-400/20 text-xs font-semibold">
                  {MONTH_NAMES[selectedMonth].slice(0, 3)} {selectedYear}
                </span>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-white/10">
                <table className="w-full text-sm text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-950/90 text-slate-300 border-b border-white/10">
                      <th className="py-2.5 px-4 font-semibold">
                        {selectedYear}
                      </th>
                      <th className="py-2.5 px-4 font-semibold text-right text-amber-300">
                        {MONTH_NAMES[selectedMonth].slice(0, 3)}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {GROUPS.map((grp) => {
                      const grpTotal =
                        grp.key === "Pendapatan"
                          ? totalPendapatan
                          : grp.key === "Biaya Operasional"
                          ? totalOperasional
                          : totalDividen;

                      return (
                        <React.Fragment key={grp.key}>
                          <tr className="bg-sky-500/15 font-bold text-white">
                            <td className="py-2 px-4">{grp.label}</td>
                            <td className="py-2 px-4 text-right">
                              {formatRp(grpTotal)}
                            </td>
                          </tr>
                          {SUB_CATEGORIES[grp.key].map((sub) => (
                            <tr
                              key={sub.name}
                              className="bg-slate-950/40 hover:bg-slate-800/40 text-slate-300"
                            >
                              <td className="py-1.5 pl-8 pr-4">{sub.name}</td>
                              <td className="py-1.5 px-4 text-right">
                                {formatRp(getSubTotal(grp.key, sub.name))}
                              </td>
                            </tr>
                          ))}
                        </React.Fragment>
                      );
                    })}

                    <tr className="bg-emerald-500/15 font-bold text-emerald-300 border-t border-emerald-500/30">
                      <td className="py-2.5 px-4">
                        Laba Ditahan (Uang bersih atau tabung)
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {formatRp(labaDitahan)}
                      </td>
                    </tr>

                    <tr className="bg-amber-500/15 font-bold border-t border-amber-500/30">
                      <td className="py-2.5 px-4 text-amber-200">
                        Margin (Saving Rate (60-70% Normal))
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right ${
                          isNormalSavingRate
                            ? "text-emerald-400"
                            : "text-amber-300"
                        }`}
                      >
                        {formatPct(savingRate)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: CEK 10X */}
        {activeTab === "cek10x" && (
          <section className="p-6 rounded-3xl bg-slate-900/70 border border-white/10 backdrop-blur-md space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-indigo-500/15 text-indigo-400 border border-indigo-400/20">
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-white">
                    Cek Kelayakan Beli (Aturan 10x)
                  </h2>
                  <p className="text-xs text-slate-400">
                    Idealnya tabunganmu minimal 10× lipat harga barang agar aman
                    dibeli.
                  </p>
                </div>
              </div>

              {parsedPrice > 0 && (
                <div
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border ${
                    isLayak
                      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                      : "bg-amber-500/15 text-amber-300 border-amber-500/30"
                  }`}
                >
                  {isLayak ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-400" />
                  )}
                  {isLayak ? "LAYAK BELI" : "BELUM LAYAK"}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">
                  Nama Barang
                </label>
                <input
                  type="text"
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="Misal: Sepatu lari"
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1.5">
                  Harga Barang (Rp)
                </label>
                <input
                  type="number"
                  min="0"
                  value={itemPrice}
                  onChange={(e) => setItemPrice(e.target.value)}
                  placeholder="Contoh: 500000"
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs text-slate-400">
                    Total Tabungan
                  </label>
                  <button
                    type="button"
                    onClick={() => setUseManualSaving(!useManualSaving)}
                    className="text-[11px] font-medium text-indigo-400 hover:text-indigo-300 transition cursor-pointer"
                  >
                    {useManualSaving
                      ? "Pakai Saldo Otomatis"
                      : "Input Manual (Simulasi)"}
                  </button>
                </div>
                {useManualSaving ? (
                  <input
                    type="number"
                    min="0"
                    value={manualSaving}
                    onChange={(e) => setManualSaving(e.target.value)}
                    placeholder="Masukkan simulasi tabungan"
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-950/70 border border-indigo-500/40 text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
                  />
                ) : (
                  <div className="w-full px-4 py-2.5 rounded-xl bg-slate-950/40 border border-white/10 text-slate-200 text-sm font-semibold">
                    {formatRupiah(currentBalance)}
                  </div>
                )}
              </div>
            </div>

            {parsedPrice > 0 && (
              <div className="p-4 rounded-2xl bg-slate-950/60 border border-white/5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-slate-400">
                    Target 10× {itemName ? `(${itemName})` : "harga barang"}:{" "}
                    <strong className="text-white">
                      {formatRupiah(targetTabungan)}
                    </strong>
                  </span>
                  <span className="font-semibold text-white">
                    {persentase.toFixed(0)}% tercapai
                  </span>
                </div>

                <div className="h-3.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    style={{ width: `${persentase}%` }}
                    className={`h-full transition-all duration-500 ${
                      isLayak
                        ? "bg-gradient-to-r from-emerald-500 to-teal-400"
                        : "bg-gradient-to-r from-amber-500 to-rose-500"
                    }`}
                  />
                </div>

                <p
                  className={`text-sm ${
                    isLayak ? "text-emerald-300" : "text-amber-200/90"
                  }`}
                >
                  {isLayak
                    ? `Mantap! Tabunganmu sudah ${rasio.toFixed(
                        1
                      )}× lipat dari harga ${
                        itemName || "barang ini"
                      }. Aman dibeli tanpa mengganggu tabungan.`
                    : `Tabunganmu baru ${rasio.toFixed(
                        1
                      )}× lipat. Kurang ${formatRupiah(
                        kekurangan
                      )} lagi agar aman dibeli tanpa mengganggu tabungan.`}
                </p>
              </div>
            )}
          </section>
        )}

        {/* TAB 3: UTANG */}
        {activeTab === "utang" && (
          <section className="p-6 rounded-3xl bg-slate-900/70 border border-white/10 backdrop-blur-md space-y-6">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-2xl bg-indigo-500/15 text-indigo-400 border border-indigo-400/20">
                <Handshake className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-white">
                  Catatan Utang & Piutang
                </h2>
                <p className="text-xs text-slate-400">
                  Pantau siapa yang harus kamu bayar dan uangmu yang masih di
                  teman.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl bg-gradient-to-br from-rose-500/15 to-slate-950/70 border border-rose-500/30">
                <p className="text-xs font-medium text-rose-300 mb-1">
                  Total yang Harus Aku Bayar (Aku Ngutang)
                </p>
                <p className="text-2xl font-bold tracking-tight text-rose-400">
                  {formatRupiah(totalIOwe)}
                </p>
                <p className="text-[11px] text-rose-200/60 mt-1">
                  Hanya menghitung catatan berstatus belum lunas
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-gradient-to-br from-sky-500/15 to-slate-950/70 border border-sky-500/30">
                <p className="text-xs font-medium text-sky-300 mb-1">
                  Total Uangku di Luar (Teman Ngutang)
                </p>
                <p className="text-2xl font-bold tracking-tight text-sky-400">
                  {formatRupiah(totalOwedToMe)}
                </p>
                <p className="text-[11px] text-sky-200/60 mt-1">
                  Hanya menghitung catatan berstatus belum lunas
                </p>
              </div>
            </div>

            {netBalanceByPerson.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-white">
                    Ringkasan Saldo per Orang (Auto-Netting)
                  </h3>
                  <span className="text-[11px] text-slate-400">
                    {netBalanceByPerson.length} orang dengan transaksi belum
                    lunas
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {netBalanceByPerson.map((person) => {
                    const isImpas = person.saldoBersih === 0;
                    const isIOweMore = person.saldoBersih < 0;

                    return (
                      <div
                        key={person.key}
                        className={`p-4 rounded-2xl border backdrop-blur-md flex flex-col justify-between gap-3 ${
                          isImpas
                            ? "bg-slate-950/60 border-white/10"
                            : isIOweMore
                            ? "bg-rose-500/10 border-rose-500/30"
                            : "bg-emerald-500/10 border-emerald-500/30"
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-sm text-white truncate">
                              {person.displayName}
                            </span>
                            {isImpas ? (
                              <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-slate-800 text-slate-300 border border-white/10 shrink-0">
                                Impas / Lunas
                              </span>
                            ) : (
                              <span
                                className={`text-xs font-bold shrink-0 ${
                                  isIOweMore
                                    ? "text-rose-400"
                                    : "text-emerald-400"
                                }`}
                              >
                                {isIOweMore ? "-" : "+"}
                                {formatRupiah(Math.abs(person.saldoBersih))}
                              </span>
                            )}
                          </div>

                          <p className="text-[11px] text-slate-400">
                            Utang: {formatRupiah(person.totalAkuNgutang)} |
                            Piutang: {formatRupiah(person.totalTemanNgutang)}
                          </p>

                          <p
                            className={`text-xs font-medium pt-1 ${
                              isImpas
                                ? "text-slate-300"
                                : isIOweMore
                                ? "text-rose-300"
                                : "text-emerald-300"
                            }`}
                          >
                            {isImpas
                              ? `Hitungan dengan ${person.displayName} sudah pas (Rp0).`
                              : isIOweMore
                              ? `Kamu masih utang ke ${
                                  person.displayName
                                } ${formatRupiah(Math.abs(person.saldoBersih))}`
                              : `${
                                  person.displayName
                                } masih utang ke kamu ${formatRupiah(
                                  person.saldoBersih
                                )}`}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleSettlePerson(person.key)}
                          className="w-full py-2 rounded-xl text-[11px] font-semibold bg-white/10 hover:bg-emerald-500/20 text-white hover:text-emerald-300 border border-white/10 hover:border-emerald-500/30 transition cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Lunasi Semua (Impas)
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleAddDebt}
                className="lg:col-span-5 p-5 rounded-2xl bg-slate-950/60 border border-white/10 space-y-4 h-fit"
              >
                <h3 className="text-sm font-semibold text-white">
                  Tambah Catatan Baru
                </h3>

                <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-900 border border-white/5 gap-1">
                  <button
                    type="button"
                    onClick={() => setDebtType("owe")}
                    className={`py-2 text-xs rounded-lg font-semibold transition cursor-pointer ${
                      debtType === "owe"
                        ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    Aku Ngutang
                  </button>
                  <button
                    type="button"
                    onClick={() => setDebtType("owed")}
                    className={`py-2 text-xs rounded-lg font-semibold transition cursor-pointer ${
                      debtType === "owed"
                        ? "bg-sky-500/20 text-sky-300 border border-sky-500/40"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    Teman Ngutang
                  </button>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">
                    Nama Orang / Teman
                  </label>
                  <input
                    type="text"
                    list="daftar-nama-teman"
                    value={debtPerson}
                    onChange={(e) => setDebtPerson(e.target.value)}
                    placeholder="Contoh: Budi"
                    autoComplete="off"
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
                    required
                  />
                  <datalist id="daftar-nama-teman">
                    {allUniqueDebtNames.map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>

                  {topDebtNames.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                      <span className="text-[10px] text-slate-500 mr-0.5">
                        Cepat:
                      </span>
                      {topDebtNames.map((name) => (
                        <button
                          key={name}
                          type="button"
                          onClick={() => setDebtPerson(name)}
                          className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-800/80 hover:bg-indigo-500/20 text-slate-300 hover:text-indigo-300 border border-white/10 hover:border-indigo-400/30 transition cursor-pointer"
                        >
                          {name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1.5">
                      Nominal (Rp)
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={debtAmount}
                      onChange={(e) => setDebtAmount(e.target.value)}
                      placeholder="Contoh: 50000"
                      className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1.5">
                      Tanggal
                    </label>
                    <input
                      type="date"
                      value={debtDate}
                      onChange={(e) => setDebtDate(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">
                    Catatan / Keterangan (opsional)
                  </label>
                  <input
                    type="text"
                    value={debtNote}
                    onChange={(e) => setDebtNote(e.target.value)}
                    placeholder="Misal: talangin makan"
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-white/10 text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-sky-500 hover:from-indigo-400 hover:to-sky-400 text-white text-sm font-semibold shadow-lg shadow-indigo-500/20 transition cursor-pointer"
                >
                  Simpan Catatan
                </button>
              </form>

              <div className="lg:col-span-7 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-white">
                    Daftar Riwayat
                  </h3>
                  <div className="flex gap-1.5">
                    {[
                      { key: "all", label: "Semua" },
                      { key: "unpaid", label: "Belum Lunas" },
                      { key: "paid", label: "Lunas" },
                    ].map((tab) => (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setDebtFilter(tab.key)}
                        className={`px-3 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
                          debtFilter === tab.key
                            ? "bg-white text-slate-950"
                            : "bg-slate-800/80 text-slate-400 hover:text-white"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredDebts.length === 0 ? (
                  <div className="text-center py-12 rounded-2xl bg-slate-950/40 border border-white/5 text-slate-500 text-sm">
                    Belum ada catatan utang/piutang di filter ini.
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                    {filteredDebts.map((item) => (
                      <div
                        key={item.id}
                        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border transition ${
                          item.isPaid
                            ? "bg-slate-950/30 border-white/5 opacity-65"
                            : "bg-slate-950/70 border-white/10 hover:border-white/20"
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`font-semibold text-sm ${
                                item.isPaid
                                  ? "line-through text-slate-400"
                                  : "text-white"
                              }`}
                            >
                              {item.person}
                            </span>
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                                item.type === "owe"
                                  ? "bg-rose-500/15 text-rose-300 border-rose-500/25"
                                  : "bg-sky-500/15 text-sky-300 border-sky-500/25"
                              }`}
                            >
                              {item.type === "owe"
                                ? "Aku Ngutang"
                                : "Teman Ngutang"}
                            </span>
                            {item.isPaid && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                                Lunas
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-400">
                            {item.note} • {item.date}
                          </p>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-3">
                          <span
                            className={`text-sm font-bold ${
                              item.isPaid
                                ? "text-slate-500 line-through"
                                : item.type === "owe"
                                ? "text-rose-400"
                                : "text-sky-400"
                            }`}
                          >
                            {formatRupiah(item.amount)}
                          </span>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleToggleDebtPaid(item.id)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                                item.isPaid
                                  ? "bg-slate-800 text-slate-300 hover:bg-slate-700"
                                  : "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25"
                              }`}
                              title={
                                item.isPaid
                                  ? "Ubah ke Belum Lunas"
                                  : "Tandai Lunas"
                              }
                            >
                              {item.isPaid ? (
                                <>
                                  <RotateCcw className="w-3.5 h-3.5" /> Batal
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5" /> Lunas
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteDebt(item.id)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                              title="Hapus"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}
      </div>

      {/* Bottom Navigation Bar (Khusus Mobile / HP) */}
      <nav className="flex md:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#0B0F19]/90 backdrop-blur-xl border-t border-white/10 px-2 py-2">
        <div className="grid grid-cols-3 w-full max-w-md mx-auto gap-1">
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`flex flex-col items-center justify-center gap-1 py-2 rounded-xl text-[11px] font-semibold transition cursor-pointer ${
                  isActive
                    ? "bg-indigo-500/20 text-indigo-300 border border-indigo-400/20"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Icon
                  className={`w-5 h-5 ${isActive ? "text-indigo-400" : ""}`}
                />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}