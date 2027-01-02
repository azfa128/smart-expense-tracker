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
  Sun,
  Moon,
} from "lucide-react";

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

// Deteksi otomatis tema berdasarkan jam perangkat (06.00 - 17.59 cerah, 18.00 - 05.59 gelap)
const getAutoDarkMode = () => {
  const hour = new Date().getHours();
  return hour >= 18 || hour < 6;
};

export default function App() {
  const [isDark, setIsDark] = useState(getAutoDarkMode);

  // Cek otomatis setiap 1 menit jika jam melewati 06.00 atau 18.00
  useEffect(() => {
    const interval = setInterval(() => {
      setIsDark(getAutoDarkMode());
    }, 60000);
    return () => clearInterval(interval);
  }, []);

  const [transactions, setTransactions] = useState(() => {
    const saved = localStorage.getItem("smart_tracker_data");
    return saved ? JSON.parse(saved) : [];
  });

  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth()); // 0–11
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());

  // State Form Catat Transaksi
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
  const [debts, setDebts] = useState(() => {
    const saved = localStorage.getItem("debt_tracker_data");
    return saved ? JSON.parse(saved) : [];
  });
  const [debtType, setDebtType] = useState("owe");
  const [debtPerson, setDebtPerson] = useState("");
  const [debtAmount, setDebtAmount] = useState("");
  const [debtNote, setDebtNote] = useState("");
  const [debtDate, setDebtDate] = useState(
    () => new Date().toISOString().split("T")[0]
  );
  const [debtFilter, setDebtFilter] = useState("all");

  // Navigasi tab responsif
  const [activeTab, setActiveTab] = useState("transaksi");

  // Ref untuk input file Import JSON tersembunyi
  const fileInputRef = useRef(null);

  useEffect(() => {
    localStorage.setItem("smart_tracker_data", JSON.stringify(transactions));
  }, [transactions]);

  useEffect(() => {
    localStorage.setItem("debt_tracker_data", JSON.stringify(debts));
  }, [debts]);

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

    setTransactions([newTx, ...transactions]);
    setAmount("");
    setNote("");
  };

  const handleDelete = (id) => {
    setTransactions(transactions.filter((tx) => tx.id !== id));
  };

  const getEmoji = (subCatName) => {
    for (const grp of Object.values(SUB_CATEGORIES)) {
      const found = grp.find((c) => c.name === subCatName);
      if (found) return found.emoji;
    }
    return "📦";
  };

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

  // Perhitungan Utama Bulanan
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

  const getSubTotal = (groupKey, subName) =>
    monthlyTransactions
      .filter((t) => getTxGroup(t) === groupKey && t.category === subName)
      .reduce((acc, t) => acc + t.amount, 0);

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

  const formatRp = (num) => {
    const val = Math.round(num || 0);
    return val < 0
      ? `-Rp${Math.abs(val).toLocaleString("id-ID")}`
      : `Rp${val.toLocaleString("id-ID")}`;
  };

  const formatPct = (num) =>
    `${(Number.isFinite(num) ? num : 0).toFixed(2).replace(".", ",")}%`;

  const currentBalance = labaDitahan;

  // Logika Cek Kelayakan Beli (Aturan 10x)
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

  // Utang & Piutang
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

    setDebts([newDebt, ...debts]);
    setDebtPerson("");
    setDebtAmount("");
    setDebtNote("");
    setDebtDate(new Date().toISOString().split("T")[0]);
  };

  const handleToggleDebtPaid = (id) => {
    setDebts(
      debts.map((item) =>
        item.id === id ? { ...item, isPaid: !item.isPaid } : item
      )
    );
  };

  const handleDeleteDebt = (id) => {
    setDebts(debts.filter((item) => item.id !== id));
  };

  const handleSettlePerson = (normalizedKey) => {
    setDebts(
      debts.map((item) =>
        item.person.trim().toLowerCase() === normalizedKey && !item.isPaid
          ? { ...item, isPaid: true }
          : item
      )
    );
  };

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

  // Export & Import JSON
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

  const handleImportData = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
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
          "Data saat ini akan diganti dengan data dari file backup. Lanjutkan?"
        );
        if (!confirmRestore) return;

        const nextTransactions = hasValidTransactions
          ? parsed.smart_tracker_data
          : [];
        const nextDebts = hasValidDebts ? parsed.debt_tracker_data : [];

        setTransactions(nextTransactions);
        setDebts(nextDebts);
        localStorage.setItem(
          "smart_tracker_data",
          JSON.stringify(nextTransactions)
        );
        localStorage.setItem("debt_tracker_data", JSON.stringify(nextDebts));

        alert(
          `Data berhasil dipulihkan! (${nextTransactions.length} transaksi & ${nextDebts.length} catatan utang-piutang).`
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

  // Palet Warna Tema (Warm Day & Charcoal Night)
  const theme = {
    page: isDark
      ? "bg-gradient-to-br from-[#1A1916] via-[#151412] to-[#12110F] text-stone-100"
      : "bg-gradient-to-br from-[#F4F1EA] via-[#EFECE5] to-[#E7E2D8] text-stone-900",
    glow1: isDark ? "bg-amber-600/12" : "bg-amber-200/45",
    glow2: isDark ? "bg-emerald-600/10" : "bg-emerald-200/35",
    glow3: isDark ? "bg-stone-500/10" : "bg-stone-300/35",
    card: isDark
      ? "bg-stone-900/75 border-white/10"
      : "bg-white/75 border-stone-200/90 shadow-sm",
    subCard: isDark
      ? "bg-stone-950/60 border-white/10"
      : "bg-stone-50/90 border-stone-200/80",
    textMain: isDark ? "text-stone-100" : "text-stone-900",
    textMuted: isDark ? "text-stone-400" : "text-stone-500",
    textSubtle: isDark ? "text-stone-500" : "text-stone-400",
    input: isDark
      ? "bg-stone-950/75 border-white/10 text-stone-100 placeholder-stone-500"
      : "bg-white border-stone-300/80 text-stone-900 placeholder-stone-400",
    selectOption: isDark ? "bg-stone-900 text-stone-100" : "bg-white text-stone-900",
    btnHeader: isDark
      ? "bg-stone-900/80 hover:bg-stone-800 border-white/10 text-stone-200 hover:text-white"
      : "bg-white/80 hover:bg-white border-stone-300/80 text-stone-700 hover:text-stone-950 shadow-sm",
    pillBar: isDark
      ? "bg-stone-900/80 border-white/10"
      : "bg-white/80 border-stone-200/90 shadow-sm",
    pillActive: isDark
      ? "bg-stone-100 text-stone-950 shadow"
      : "bg-[#232320] text-stone-50 shadow",
    pillInactive: isDark
      ? "text-stone-400 hover:text-stone-100 hover:bg-white/5"
      : "text-stone-600 hover:text-stone-900 hover:bg-stone-200/60",
    filterActive: isDark
      ? "bg-stone-100 text-stone-950"
      : "bg-[#232320] text-stone-50",
    filterInactive: isDark
      ? "bg-stone-800/80 text-stone-400 hover:text-stone-100"
      : "bg-stone-200/70 text-stone-600 hover:text-stone-900",
    incomeText: isDark ? "text-emerald-400" : "text-emerald-700",
    operasionalText: isDark ? "text-sky-400" : "text-sky-700",
    dividenText: isDark ? "text-amber-400" : "text-amber-700",
    primaryBtn: isDark
      ? "bg-stone-100 hover:bg-white text-stone-950"
      : "bg-[#232320] hover:bg-stone-800 text-stone-50",
    navMobile: isDark
      ? "bg-[#151412]/90 border-white/10"
      : "bg-[#F4F1EA]/95 border-stone-300/70",
  };

  return (
    <div
      className={`min-h-screen p-4 pb-24 md:p-8 md:pb-8 font-sans transition-colors duration-500 selection:bg-amber-500/25 ${theme.page}`}
    >
      {/* Efek cahaya hangat latar belakang */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div
          className={`absolute -top-40 -left-40 w-96 h-96 rounded-full blur-3xl transition-colors duration-500 ${theme.glow1}`}
        />
        <div
          className={`absolute top-1/3 -right-40 w-96 h-96 rounded-full blur-3xl transition-colors duration-500 ${theme.glow2}`}
        />
        <div
          className={`absolute -bottom-40 left-1/3 w-96 h-96 rounded-full blur-3xl transition-colors duration-500 ${theme.glow3}`}
        />
      </div>

      <div className="relative max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
          <div>
            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-medium mb-2 ${
                isDark
                  ? "bg-amber-500/10 border-amber-400/25 text-amber-300"
                  : "bg-amber-600/10 border-amber-600/20 text-amber-800"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" /> Smart Money Detector
            </div>
            <h1
              className={`text-3xl font-bold tracking-tight ${theme.textMain}`}
            >
              Expense{" "}
              <span
                className={
                  isDark
                    ? "text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-stone-200 to-emerald-300"
                    : "text-transparent bg-clip-text bg-gradient-to-r from-stone-700 via-amber-700 to-emerald-700"
                }
              >
                & Saving Tracker
              </span>
            </h1>
            <p className={`text-sm mt-1 ${theme.textMuted}`}>
              Lacak pemasukan, pengeluaran, dan tabungan bulananmu secara rapi.
            </p>
          </div>

          <div className="flex flex-col sm:items-end gap-3">
            {/* Tombol Mode Cerah/Gelap + Export & Import JSON */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsDark(!isDark)}
                className={`inline-flex items-center justify-center p-2 rounded-xl border backdrop-blur-md transition cursor-pointer ${theme.btnHeader}`}
                title={
                  isDark
                    ? "Ganti ke Tampilan Cerah (Warm Day)"
                    : "Ganti ke Tampilan Gelap (Charcoal Night)"
                }
              >
                {isDark ? (
                  <Sun className="w-3.5 h-3.5 text-amber-300" />
                ) : (
                  <Moon className="w-3.5 h-3.5 text-stone-700" />
                )}
              </button>

              <button
                type="button"
                onClick={handleExportData}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium backdrop-blur-md transition cursor-pointer ${theme.btnHeader}`}
                title="Backup data ke file JSON"
              >
                <Download className={`w-3.5 h-3.5 ${theme.incomeText}`} />
                Export
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium backdrop-blur-md transition cursor-pointer ${theme.btnHeader}`}
                title="Pulihkan data dari file JSON"
              >
                <Upload className={`w-3.5 h-3.5 ${theme.operasionalText}`} />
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
          <p className={`text-xs font-medium ${theme.textMuted}`}>
            Rekap Periode:{" "}
            <strong className={theme.textMain}>
              {MONTH_NAMES[selectedMonth]} {selectedYear}
            </strong>
          </p>
          <div className="flex items-center gap-2">
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className={`px-3 py-1.5 rounded-xl border text-xs font-medium focus:outline-none focus:ring-2 focus:ring-amber-500/50 ${theme.input}`}
            >
              {MONTH_NAMES.map((m, idx) => (
                <option key={m} value={idx} className={theme.selectOption}>
                  {m}
                </option>
              ))}
            </select>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className={`px-3 py-1.5 rounded-xl border text-xs font-medium focus:outline-none focus:ring-2 focus:ring-amber-500/50 ${theme.input}`}
            >
              {availableYears.map((yr) => (
                <option key={yr} value={yr} className={theme.selectOption}>
                  {yr}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Bento Grid: 4 Kartu Ringkasan Atas */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          {/* 1. Pendapatan */}
          <div
            className={`p-4 md:p-5 rounded-2xl border backdrop-blur-md transition ${theme.card}`}
          >
            <div className="flex items-center justify-between mb-2 md:mb-3">
              <span
                className={`text-[11px] md:text-xs font-medium ${theme.textMuted}`}
              >
                Pendapatan
              </span>
              <div
                className={`p-1.5 md:p-2 rounded-xl ${
                  isDark
                    ? "bg-emerald-500/15 text-emerald-400"
                    : "bg-emerald-700/10 text-emerald-700"
                }`}
              >
                <ArrowUpRight className="w-3.5 h-3.5 md:w-4 md:h-4" />
              </div>
            </div>
            <p
              className={`text-lg md:text-2xl font-bold tracking-tight ${theme.incomeText}`}
            >
              {formatRp(totalPendapatan)}
            </p>
            <p className={`text-[10px] md:text-xs mt-1 ${theme.textSubtle}`}>
              Uang Saku & Freelance
            </p>
          </div>

          {/* 2. Biaya Operasional */}
          <div
            className={`p-4 md:p-5 rounded-2xl border backdrop-blur-md transition ${theme.card}`}
          >
            <div className="flex items-center justify-between mb-2 md:mb-3">
              <span
                className={`text-[11px] md:text-xs font-medium ${theme.textMuted}`}
              >
                Biaya Operasional
              </span>
              <div
                className={`p-1.5 md:p-2 rounded-xl ${
                  isDark
                    ? "bg-sky-500/15 text-sky-400"
                    : "bg-sky-700/10 text-sky-700"
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 md:w-4 md:h-4" />
              </div>
            </div>
            <p
              className={`text-lg md:text-2xl font-bold tracking-tight ${theme.textMain}`}
            >
              {formatRp(totalOperasional)}
            </p>
            <p className={`text-[10px] md:text-xs mt-1 ${theme.textSubtle}`}>
              Kebutuhan rutin bulanan
            </p>
          </div>

          {/* 3. Dividen (Hadiah) */}
          <div
            className={`p-4 md:p-5 rounded-2xl border backdrop-blur-md transition ${
              isDark
                ? "bg-gradient-to-br from-amber-500/15 to-stone-900/80 border-amber-500/30"
                : "bg-gradient-to-br from-amber-100/80 to-white/80 border-amber-300/70 shadow-sm"
            }`}
          >
            <div className="flex items-center justify-between mb-2 md:mb-3">
              <span
                className={`text-[11px] md:text-xs font-medium ${
                  isDark ? "text-amber-300" : "text-amber-800"
                }`}
              >
                Dividen (Hadiah)
              </span>
              <div
                className={`p-1.5 md:p-2 rounded-xl ${
                  isDark
                    ? "bg-amber-500/20 text-amber-400"
                    : "bg-amber-600/15 text-amber-700"
                }`}
              >
                <ArrowDownRight className="w-3.5 h-3.5 md:w-4 md:h-4" />
              </div>
            </div>
            <p
              className={`text-lg md:text-2xl font-bold tracking-tight ${theme.dividenText}`}
            >
              {formatRp(totalDividen)}
            </p>
            <p
              className={`text-[10px] md:text-xs mt-1 ${
                isDark ? "text-amber-200/70" : "text-amber-800/70"
              }`}
            >
              Shoping, Jajan, Games
            </p>
          </div>

          {/* 4. Laba Ditahan & Margin */}
          <div
            className={`p-4 md:p-5 rounded-2xl border backdrop-blur-md transition ${
              isNormalSavingRate
                ? isDark
                  ? "bg-emerald-500/10 border-emerald-500/35"
                  : "bg-emerald-50/90 border-emerald-300/80 shadow-sm"
                : theme.card
            }`}
          >
            <div className="flex items-center justify-between mb-2 md:mb-3">
              <span
                className={`text-[11px] md:text-xs font-medium ${theme.textMuted}`}
              >
                Laba Ditahan
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  isNormalSavingRate
                    ? isDark
                      ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                      : "bg-emerald-700/15 text-emerald-800 border-emerald-600/25"
                    : isDark
                    ? "bg-stone-800 text-stone-300 border-white/10"
                    : "bg-stone-200 text-stone-700 border-stone-300"
                }`}
              >
                {formatPct(savingRate)}
              </span>
            </div>
            <p
              className={`text-lg md:text-2xl font-bold tracking-tight ${
                labaDitahan < 0
                  ? isDark
                    ? "text-rose-400"
                    : "text-rose-600"
                  : isNormalSavingRate
                  ? theme.incomeText
                  : theme.textMain
              }`}
            >
              {formatRp(labaDitahan)}
            </p>
            <p className={`text-[10px] md:text-xs mt-1 ${theme.textSubtle}`}>
              Saving Rate (60–70% Normal)
            </p>
          </div>
        </div>

        {/* Navigasi Tab Desktop (Pill Tabs) */}
        <div
          className={`hidden md:flex items-center gap-2 p-1.5 rounded-2xl border backdrop-blur-md w-fit ${theme.pillBar}`}
        >
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                  isActive ? theme.pillActive : theme.pillInactive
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
            {/* POSISI ATAS: Form Input & Riwayat Transaksi */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Form Catat Transaksi */}
              <form
                onSubmit={handleAdd}
                className={`lg:col-span-4 p-6 rounded-3xl border backdrop-blur-md space-y-4 h-fit ${theme.card}`}
              >
                <h2
                  className={`text-base font-semibold flex items-center gap-2 ${theme.textMain}`}
                >
                  <span
                    className={`p-1.5 rounded-lg ${
                      isDark
                        ? "bg-amber-500/20 text-amber-300"
                        : "bg-stone-200 text-stone-800"
                    }`}
                  >
                    <Plus className="w-4 h-4" />
                  </span>
                  Catat Transaksi
                </h2>

                <div>
                  <label className={`block text-xs mb-1.5 ${theme.textMuted}`}>
                    Tanggal
                  </label>
                  <input
                    type="date"
                    value={txDate}
                    onChange={(e) => setTxDate(e.target.value)}
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50 ${theme.input}`}
                    required
                  />
                </div>

                <div>
                  <label className={`block text-xs mb-1.5 ${theme.textMuted}`}>
                    Kelompok
                  </label>
                  <select
                    value={txGroup}
                    onChange={(e) => handleGroupChange(e.target.value)}
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50 ${theme.input}`}
                  >
                    {GROUPS.map((grp) => (
                      <option
                        key={grp.key}
                        value={grp.key}
                        className={theme.selectOption}
                      >
                        {grp.emoji} {grp.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={`block text-xs mb-1.5 ${theme.textMuted}`}>
                    Sub-Kategori
                  </label>
                  <select
                    value={txSubCategory}
                    onChange={(e) => setTxSubCategory(e.target.value)}
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50 ${theme.input}`}
                  >
                    {SUB_CATEGORIES[txGroup].map((sub) => (
                      <option
                        key={sub.name}
                        value={sub.name}
                        className={theme.selectOption}
                      >
                        {sub.emoji} {sub.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={`block text-xs mb-1.5 ${theme.textMuted}`}>
                    Nominal (Rp)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="Contoh: 25000"
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50 ${theme.input}`}
                    required
                  />
                </div>

                <div>
                  <label className={`block text-xs mb-1.5 ${theme.textMuted}`}>
                    Catatan (opsional)
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Misal: Nasi goreng depan kos"
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50 ${theme.input}`}
                  />
                </div>

                <button
                  type="submit"
                  className={`w-full py-3 rounded-xl text-sm font-semibold shadow-md transition cursor-pointer ${theme.primaryBtn}`}
                >
                  Simpan Transaksi
                </button>
              </form>

              {/* Daftar Riwayat Bulan Terpilih */}
              <div
                className={`lg:col-span-8 p-6 rounded-3xl border backdrop-blur-md ${theme.card}`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                  <h2 className={`text-base font-semibold ${theme.textMain}`}>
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
                            ? theme.filterActive
                            : theme.filterInactive
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredTransactions.length === 0 ? (
                  <div className={`text-center py-14 ${theme.textSubtle}`}>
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
                          className={`group flex items-center justify-between p-3.5 rounded-2xl border transition ${theme.subCard}`}
                        >
                          <div className="flex items-center gap-3.5">
                            <div
                              className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg ${
                                isDark ? "bg-stone-800/80" : "bg-stone-200/70"
                              }`}
                            >
                              {getEmoji(tx.category)}
                            </div>
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`font-semibold text-sm ${theme.textMain}`}
                                >
                                  {tx.note}
                                </span>
                                <span
                                  className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                                    grp === "Pendapatan"
                                      ? isDark
                                        ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/20"
                                        : "bg-emerald-100 text-emerald-800 border-emerald-200"
                                      : grp === "Dividen (Hadiah)"
                                      ? isDark
                                        ? "bg-amber-500/15 text-amber-300 border-amber-500/20"
                                        : "bg-amber-100 text-amber-800 border-amber-200"
                                      : isDark
                                      ? "bg-sky-500/15 text-sky-300 border-sky-500/20"
                                      : "bg-sky-100 text-sky-800 border-sky-200"
                                  }`}
                                >
                                  {grp}
                                </span>
                              </div>
                              <p className={`text-xs mt-0.5 ${theme.textMuted}`}>
                                {tx.category} • {tx.date}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <span
                              className={`text-sm font-bold ${
                                grp === "Pendapatan"
                                  ? theme.incomeText
                                  : theme.textMain
                              }`}
                            >
                              {grp === "Pendapatan" ? "+" : "-"}
                              {formatRp(tx.amount)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDelete(tx.id)}
                              className={`p-1.5 rounded-lg transition cursor-pointer ${
                                isDark
                                  ? "text-stone-500 hover:text-rose-400 hover:bg-rose-500/10"
                                  : "text-stone-400 hover:text-rose-600 hover:bg-rose-50"
                              }`}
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

            {/* POSISI BAWAH: Tabel Rekap Bulanan */}
            <div
              className={`p-6 rounded-3xl border backdrop-blur-md space-y-4 ${theme.card}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className={`text-base font-semibold ${theme.textMain}`}>
                    Rekap Bulanan
                  </h2>
                  <p className={`text-xs ${theme.textMuted}`}>
                    Ringkasan pemasukan, pengeluaran, dan tabungan periode{" "}
                    {MONTH_NAMES[selectedMonth]} {selectedYear}.
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                    isDark
                      ? "bg-stone-800 text-stone-200 border-white/10"
                      : "bg-stone-200/80 text-stone-800 border-stone-300"
                  }`}
                >
                  {MONTH_NAMES[selectedMonth].slice(0, 3)} {selectedYear}
                </span>
              </div>

              <div
                className={`overflow-x-auto rounded-2xl border ${
                  isDark ? "border-white/10" : "border-stone-200"
                }`}
              >
                <table className="w-full text-sm text-left border-collapse">
                  <thead>
                    <tr
                      className={`border-b ${
                        isDark
                          ? "bg-stone-950/90 text-stone-300 border-white/10"
                          : "bg-stone-200/70 text-stone-800 border-stone-300"
                      }`}
                    >
                      <th className="py-2.5 px-4 font-semibold">
                        {selectedYear}
                      </th>
                      <th
                        className={`py-2.5 px-4 font-semibold text-right ${theme.dividenText}`}
                      >
                        {MONTH_NAMES[selectedMonth].slice(0, 3)}
                      </th>
                    </tr>
                  </thead>
                  <tbody
                    className={`divide-y ${
                      isDark ? "divide-white/5" : "divide-stone-200/80"
                    }`}
                  >
                    {GROUPS.map((grp) => {
                      const grpTotal =
                        grp.key === "Pendapatan"
                          ? totalPendapatan
                          : grp.key === "Biaya Operasional"
                          ? totalOperasional
                          : totalDividen;

                      return (
                        <React.Fragment key={grp.key}>
                          <tr
                            className={`font-bold ${
                              isDark
                                ? "bg-stone-800/80 text-white"
                                : "bg-stone-100 text-stone-900"
                            }`}
                          >
                            <td className="py-2 px-4">{grp.label}</td>
                            <td className="py-2 px-4 text-right">
                              {formatRp(grpTotal)}
                            </td>
                          </tr>
                          {SUB_CATEGORIES[grp.key].map((sub) => (
                            <tr
                              key={sub.name}
                              className={
                                isDark
                                  ? "bg-stone-950/40 hover:bg-stone-800/40 text-stone-300"
                                  : "bg-white/60 hover:bg-stone-50 text-stone-700"
                              }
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

                    {/* Baris Laba Ditahan */}
                    <tr
                      className={`font-bold border-t ${
                        isDark
                          ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                          : "bg-emerald-100/80 text-emerald-900 border-emerald-300"
                      }`}
                    >
                      <td className="py-2.5 px-4">
                        Laba Ditahan (Uang bersih atau tabung)
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {formatRp(labaDitahan)}
                      </td>
                    </tr>

                    {/* Baris Margin (Saving Rate) */}
                    <tr
                      className={`font-bold border-t ${
                        isDark
                          ? "bg-amber-500/15 border-amber-500/30"
                          : "bg-amber-100/80 border-amber-300"
                      }`}
                    >
                      <td
                        className={`py-2.5 px-4 ${
                          isDark ? "text-amber-200" : "text-amber-900"
                        }`}
                      >
                        Margin (Saving Rate (60-70% Normal))
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right ${
                          isNormalSavingRate
                            ? theme.incomeText
                            : theme.dividenText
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
          <section
            className={`p-6 rounded-3xl border backdrop-blur-md space-y-5 ${theme.card}`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`p-2.5 rounded-2xl border ${
                    isDark
                      ? "bg-amber-500/15 text-amber-300 border-amber-400/20"
                      : "bg-stone-200/80 text-stone-800 border-stone-300"
                  }`}
                >
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <div>
                  <h2 className={`text-base font-semibold ${theme.textMain}`}>
                    Cek Kelayakan Beli (Aturan 10x)
                  </h2>
                  <p className={`text-xs ${theme.textMuted}`}>
                    Idealnya tabunganmu minimal 10× lipat harga barang agar aman
                    dibeli.
                  </p>
                </div>
              </div>

              {parsedPrice > 0 && (
                <div
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border ${
                    isLayak
                      ? isDark
                        ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                        : "bg-emerald-100 text-emerald-800 border-emerald-300"
                      : isDark
                      ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                      : "bg-amber-100 text-amber-800 border-amber-300"
                  }`}
                >
                  {isLayak ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : (
                    <AlertTriangle className="w-4 h-4" />
                  )}
                  {isLayak ? "LAYAK BELI" : "BELUM LAYAK"}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className={`block text-xs mb-1.5 ${theme.textMuted}`}>
                  Nama Barang
                </label>
                <input
                  type="text"
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="Misal: Sepatu lari"
                  className={`w-full px-4 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50 ${theme.input}`}
                />
              </div>

              <div>
                <label className={`block text-xs mb-1.5 ${theme.textMuted}`}>
                  Harga Barang (Rp)
                </label>
                <input
                  type="number"
                  min="0"
                  value={itemPrice}
                  onChange={(e) => setItemPrice(e.target.value)}
                  placeholder="Contoh: 500000"
                  className={`w-full px-4 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50 ${theme.input}`}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className={`text-xs ${theme.textMuted}`}>
                    Total Tabungan
                  </label>
                  <button
                    type="button"
                    onClick={() => setUseManualSaving(!useManualSaving)}
                    className={`text-[11px] font-medium transition cursor-pointer ${
                      isDark
                        ? "text-amber-300 hover:text-amber-200"
                        : "text-amber-800 hover:text-amber-900"
                    }`}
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
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50 ${theme.input}`}
                  />
                ) : (
                  <div
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm font-semibold ${theme.subCard} ${theme.textMain}`}
                  >
                    {formatRupiah(currentBalance)}
                  </div>
                )}
              </div>
            </div>

            {parsedPrice > 0 && (
              <div className={`p-4 rounded-2xl border space-y-3 ${theme.subCard}`}>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className={theme.textMuted}>
                    Target 10× {itemName ? `(${itemName})` : "harga barang"}:{" "}
                    <strong className={theme.textMain}>
                      {formatRupiah(targetTabungan)}
                    </strong>
                  </span>
                  <span className={`font-semibold ${theme.textMain}`}>
                    {persentase.toFixed(0)}% tercapai
                  </span>
                </div>

                <div
                  className={`h-3.5 w-full rounded-full overflow-hidden ${
                    isDark ? "bg-stone-800" : "bg-stone-200"
                  }`}
                >
                  <div
                    style={{ width: `${persentase}%` }}
                    className={`h-full transition-all duration-500 ${
                      isLayak
                        ? "bg-gradient-to-r from-emerald-600 to-teal-400"
                        : "bg-gradient-to-r from-amber-500 to-rose-500"
                    }`}
                  />
                </div>

                <p
                  className={`text-sm ${
                    isLayak ? theme.incomeText : theme.dividenText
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
          <section
            className={`p-6 rounded-3xl border backdrop-blur-md space-y-6 ${theme.card}`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`p-2.5 rounded-2xl border ${
                  isDark
                    ? "bg-amber-500/15 text-amber-300 border-amber-400/20"
                    : "bg-stone-200/80 text-stone-800 border-stone-300"
                }`}
              >
                <Handshake className="w-5 h-5" />
              </div>
              <div>
                <h2 className={`text-base font-semibold ${theme.textMain}`}>
                  Catatan Utang & Piutang
                </h2>
                <p className={`text-xs ${theme.textMuted}`}>
                  Pantau siapa yang harus kamu bayar dan uangmu yang masih di
                  teman.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div
                className={`p-5 rounded-2xl border ${
                  isDark
                    ? "bg-gradient-to-br from-rose-500/15 to-stone-950/70 border-rose-500/30"
                    : "bg-rose-50 border-rose-200"
                }`}
              >
                <p
                  className={`text-xs font-medium mb-1 ${
                    isDark ? "text-rose-300" : "text-rose-800"
                  }`}
                >
                  Total yang Harus Aku Bayar (Aku Ngutang)
                </p>
                <p
                  className={`text-2xl font-bold tracking-tight ${
                    isDark ? "text-rose-400" : "text-rose-700"
                  }`}
                >
                  {formatRupiah(totalIOwe)}
                </p>
                <p
                  className={`text-[11px] mt-1 ${
                    isDark ? "text-rose-200/60" : "text-rose-700/70"
                  }`}
                >
                  Hanya menghitung catatan berstatus belum lunas
                </p>
              </div>

              <div
                className={`p-5 rounded-2xl border ${
                  isDark
                    ? "bg-gradient-to-br from-sky-500/15 to-stone-950/70 border-sky-500/30"
                    : "bg-sky-50 border-sky-200"
                }`}
              >
                <p
                  className={`text-xs font-medium mb-1 ${
                    isDark ? "text-sky-300" : "text-sky-800"
                  }`}
                >
                  Total Uangku di Luar (Teman Ngutang)
                </p>
                <p
                  className={`text-2xl font-bold tracking-tight ${theme.operasionalText}`}
                >
                  {formatRupiah(totalOwedToMe)}
                </p>
                <p
                  className={`text-[11px] mt-1 ${
                    isDark ? "text-sky-200/60" : "text-sky-700/70"
                  }`}
                >
                  Hanya menghitung catatan berstatus belum lunas
                </p>
              </div>
            </div>

            {netBalanceByPerson.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className={`text-sm font-semibold ${theme.textMain}`}>
                    Ringkasan Saldo per Orang (Auto-Netting)
                  </h3>
                  <span className={`text-[11px] ${theme.textMuted}`}>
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
                            ? theme.subCard
                            : isIOweMore
                            ? isDark
                              ? "bg-rose-500/10 border-rose-500/30"
                              : "bg-rose-50 border-rose-200"
                            : isDark
                            ? "bg-emerald-500/10 border-emerald-500/30"
                            : "bg-emerald-50 border-emerald-200"
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`font-bold text-sm truncate ${theme.textMain}`}
                            >
                              {person.displayName}
                            </span>
                            {isImpas ? (
                              <span
                                className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border shrink-0 ${theme.filterInactive}`}
                              >
                                Impas / Lunas
                              </span>
                            ) : (
                              <span
                                className={`text-xs font-bold shrink-0 ${
                                  isIOweMore
                                    ? isDark
                                      ? "text-rose-400"
                                      : "text-rose-700"
                                    : theme.incomeText
                                }`}
                              >
                                {isIOweMore ? "-" : "+"}
                                {formatRupiah(Math.abs(person.saldoBersih))}
                              </span>
                            )}
                          </div>

                          <p className={`text-[11px] ${theme.textMuted}`}>
                            Utang: {formatRupiah(person.totalAkuNgutang)} |
                            Piutang: {formatRupiah(person.totalTemanNgutang)}
                          </p>

                          <p
                            className={`text-xs font-medium pt-1 ${
                              isImpas
                                ? theme.textMuted
                                : isIOweMore
                                ? isDark
                                  ? "text-rose-300"
                                  : "text-rose-800"
                                : theme.incomeText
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
                          className={`w-full py-2 rounded-xl text-[11px] font-semibold border transition cursor-pointer flex items-center justify-center gap-1.5 ${theme.btnHeader}`}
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
                className={`lg:col-span-5 p-5 rounded-2xl border space-y-4 h-fit ${theme.subCard}`}
              >
                <h3 className={`text-sm font-semibold ${theme.textMain}`}>
                  Tambah Catatan Baru
                </h3>

                <div
                  className={`grid grid-cols-2 p-1 rounded-xl border gap-1 ${
                    isDark
                      ? "bg-stone-900 border-white/5"
                      : "bg-stone-200/70 border-stone-300/60"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setDebtType("owe")}
                    className={`py-2 text-xs rounded-lg font-semibold transition cursor-pointer ${
                      debtType === "owe"
                        ? isDark
                          ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                          : "bg-rose-600 text-white shadow"
                        : theme.textMuted
                    }`}
                  >
                    Aku Ngutang
                  </button>
                  <button
                    type="button"
                    onClick={() => setDebtType("owed")}
                    className={`py-2 text-xs rounded-lg font-semibold transition cursor-pointer ${
                      debtType === "owed"
                        ? isDark
                          ? "bg-sky-500/20 text-sky-300 border border-sky-500/40"
                          : "bg-sky-700 text-white shadow"
                        : theme.textMuted
                    }`}
                  >
                    Teman Ngutang
                  </button>
                </div>

                <div>
                  <label className={`block text-xs mb-1.5 ${theme.textMuted}`}>
                    Nama Orang / Teman
                  </label>
                  <input
                    type="text"
                    list="daftar-nama-teman"
                    value={debtPerson}
                    onChange={(e) => setDebtPerson(e.target.value)}
                    placeholder="Contoh: Budi"
                    autoComplete="off"
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50 ${theme.input}`}
                    required
                  />
                  <datalist id="daftar-nama-teman">
                    {allUniqueDebtNames.map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>

                  {topDebtNames.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                      <span className={`text-[10px] mr-0.5 ${theme.textSubtle}`}>
                        Cepat:
                      </span>
                      {topDebtNames.map((name) => (
                        <button
                          key={name}
                          type="button"
                          onClick={() => setDebtPerson(name)}
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border transition cursor-pointer ${theme.btnHeader}`}
                        >
                          {name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={`block text-xs mb-1.5 ${theme.textMuted}`}>
                      Nominal (Rp)
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={debtAmount}
                      onChange={(e) => setDebtAmount(e.target.value)}
                      placeholder="Contoh: 50000"
                      className={`w-full px-4 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50 ${theme.input}`}
                      required
                    />
                  </div>
                  <div>
                    <label className={`block text-xs mb-1.5 ${theme.textMuted}`}>
                      Tanggal
                    </label>
                    <input
                      type="date"
                      value={debtDate}
                      onChange={(e) => setDebtDate(e.target.value)}
                      className={`w-full px-4 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50 ${theme.input}`}
                    />
                  </div>
                </div>

                <div>
                  <label className={`block text-xs mb-1.5 ${theme.textMuted}`}>
                    Catatan / Keterangan (opsional)
                  </label>
                  <input
                    type="text"
                    value={debtNote}
                    onChange={(e) => setDebtNote(e.target.value)}
                    placeholder="Misal: talangin makan"
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50 ${theme.input}`}
                  />
                </div>

                <button
                  type="submit"
                  className={`w-full py-2.5 rounded-xl text-sm font-semibold shadow-md transition cursor-pointer ${theme.primaryBtn}`}
                >
                  Simpan Catatan
                </button>
              </form>

              <div className="lg:col-span-7 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className={`text-sm font-semibold ${theme.textMain}`}>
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
                            ? theme.filterActive
                            : theme.filterInactive
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredDebts.length === 0 ? (
                  <div
                    className={`text-center py-12 rounded-2xl border text-sm ${theme.subCard} ${theme.textSubtle}`}
                  >
                    Belum ada catatan utang/piutang di filter ini.
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                    {filteredDebts.map((item) => (
                      <div
                        key={item.id}
                        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border transition ${
                          item.isPaid
                            ? `${theme.subCard} opacity-60`
                            : theme.subCard
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`font-semibold text-sm ${
                                item.isPaid
                                  ? `line-through ${theme.textMuted}`
                                  : theme.textMain
                              }`}
                            >
                              {item.person}
                            </span>
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                                item.type === "owe"
                                  ? isDark
                                    ? "bg-rose-500/15 text-rose-300 border-rose-500/25"
                                    : "bg-rose-100 text-rose-800 border-rose-200"
                                  : isDark
                                  ? "bg-sky-500/15 text-sky-300 border-sky-500/25"
                                  : "bg-sky-100 text-sky-800 border-sky-200"
                              }`}
                            >
                              {item.type === "owe"
                                ? "Aku Ngutang"
                                : "Teman Ngutang"}
                            </span>
                            {item.isPaid && (
                              <span
                                className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                                  isDark
                                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/25"
                                    : "bg-emerald-100 text-emerald-800 border-emerald-200"
                                }`}
                              >
                                Lunas
                              </span>
                            )}
                          </div>
                          <p className={`text-xs ${theme.textMuted}`}>
                            {item.note} • {item.date}
                          </p>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-3">
                          <span
                            className={`text-sm font-bold ${
                              item.isPaid
                                ? `${theme.textSubtle} line-through`
                                : item.type === "owe"
                                ? isDark
                                  ? "text-rose-400"
                                  : "text-rose-700"
                                : theme.operasionalText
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
                                  ? theme.filterInactive
                                  : isDark
                                  ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25"
                                  : "bg-emerald-100 text-emerald-800 border border-emerald-200 hover:bg-emerald-200"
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
                              className={`p-1.5 rounded-lg transition cursor-pointer ${
                                isDark
                                  ? "text-stone-500 hover:text-rose-400 hover:bg-rose-500/10"
                                  : "text-stone-400 hover:text-rose-600 hover:bg-rose-50"
                              }`}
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
      <nav
        className={`flex md:hidden fixed bottom-0 left-0 right-0 z-50 backdrop-blur-xl border-t px-2 py-2 ${theme.navMobile}`}
      >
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
                  isActive ? theme.pillActive : theme.pillInactive
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}