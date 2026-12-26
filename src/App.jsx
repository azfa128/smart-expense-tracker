import React, { useState, useEffect } from "react";
import {
  Plus,
  Trash2,
  Wallet,
  ShieldCheck,
  Flame,
  PiggyBank,
  Sparkles,
  ArrowUpRight,
  ArrowDownRight,
  Search,
  ShoppingBag,
  CheckCircle2,
  AlertTriangle,
  Handshake,
  RotateCcw,
} from "lucide-react";

const CATEGORIES = [
  { name: "Makan & Minum", emoji: "🍜" },
  { name: "Transport", emoji: "🛵" },
  { name: "Nongkrong", emoji: "☕" },
  { name: "Langganan", emoji: "📺" },
  { name: "Belanja", emoji: "🛍️" },
  { name: "Tagihan", emoji: "💡" },
  { name: "Lainnya", emoji: "📦" },
];

export default function App() {
  const [transactions, setTransactions] = useState(() => {
    const saved = localStorage.getItem("smart_tracker_data");
    return saved ? JSON.parse(saved) : [];
  });

  const [type, setType] = useState("expense");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Makan & Minum");
  const [priority, setPriority] = useState("want"); // "need" | "want"
  const [note, setNote] = useState("");
  const [cutPercent, setCutPercent] = useState(30);
  const [filterPriority, setFilterPriority] = useState("all"); // "all" | "income" | "need" | "want"

  // State untuk Cek Kelayakan Beli (Aturan 10x)
  const [itemName, setItemName] = useState("");
  const [itemPrice, setItemPrice] = useState("");
  const [useManualSaving, setUseManualSaving] = useState(false);
  const [manualSaving, setManualSaving] = useState("");

  // State untuk Catatan Utang & Piutang (localStorage terpisah: debt_tracker_data)
  const [debts, setDebts] = useState(() => {
    const saved = localStorage.getItem("debt_tracker_data");
    return saved ? JSON.parse(saved) : [];
  });
  const [debtType, setDebtType] = useState("owe"); // "owe" (Aku Ngutang) | "owed" (Teman Ngutang)
  const [debtPerson, setDebtPerson] = useState("");
  const [debtAmount, setDebtAmount] = useState("");
  const [debtNote, setDebtNote] = useState("");
  const [debtDate, setDebtDate] = useState(
    () => new Date().toISOString().split("T")[0]
  );
  const [debtFilter, setDebtFilter] = useState("all"); // "all" | "unpaid" | "paid"

  // State untuk navigasi tab responsif ("transaksi" | "cek10x" | "utang")
  const [activeTab, setActiveTab] = useState("transaksi");

  useEffect(() => {
    localStorage.setItem("smart_tracker_data", JSON.stringify(transactions));
  }, [transactions]);

  useEffect(() => {
    localStorage.setItem("debt_tracker_data", JSON.stringify(debts));
  }, [debts]);

  const handleAdd = (e) => {
    e.preventDefault();
    if (!amount || Number(amount) <= 0) return;

    const newTx = {
      id: Date.now(),
      type,
      amount: Number(amount),
      category: type === "income" ? "Pemasukan" : category,
      priority: type === "income" ? "income" : priority,
      note: note.trim() || (type === "income" ? "Pemasukan" : category),
      date: new Date().toISOString().split("T")[0],
    };

    setTransactions([newTx, ...transactions]);
    setAmount("");
    setNote("");
  };

  const handleDelete = (id) => {
    setTransactions(transactions.filter((tx) => tx.id !== id));
  };

  const getEmoji = (catName) => {
    if (catName === "Pemasukan") return "💰";
    const found = CATEGORIES.find((c) => c.name === catName);
    return found ? found.emoji : "📦";
  };

  // Perhitungan Utama
  const totalIncome = transactions
    .filter((t) => t.type === "income")
    .reduce((acc, t) => acc + t.amount, 0);

  const totalNeed = transactions
    .filter((t) => t.type === "expense" && t.priority === "need")
    .reduce((acc, t) => acc + t.amount, 0);

  const totalWant = transactions
    .filter((t) => t.type === "expense" && t.priority === "want")
    .reduce((acc, t) => acc + t.amount, 0);

  const totalExpense = totalNeed + totalWant;
  const currentBalance = totalIncome - totalExpense;
  const potentialExtraSaving = Math.round((totalWant * cutPercent) / 100);
  const projectedBalance = currentBalance + potentialExtraSaving;

  // Persentase untuk visual progress bar
  const needPct = totalExpense > 0 ? Math.round((totalNeed / totalExpense) * 100) : 0;
  const wantPct = totalExpense > 0 ? 100 - needPct : 0;

  // Cari kategori keinginan paling boros
  const wantByCategory = transactions
    .filter((t) => t.type === "expense" && t.priority === "want")
    .reduce((acc, t) => {
      acc[t.category] = (acc[t.category] || 0) + t.amount;
      return acc;
    }, {});

  const topLeak = Object.entries(wantByCategory).sort((a, b) => b[1] - a[1])[0];

  const filteredTransactions = transactions.filter((tx) => {
    if (filterPriority === "all") return true;
    return tx.priority === filterPriority;
  });

  const formatRp = (num) => "Rp " + num.toLocaleString("id-ID");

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

  // Ambil daftar nama teman unik (normalisasi .trim().toLowerCase(), simpan kapitalisasi pertama)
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

  // Semua nama unik untuk <datalist>
  const allUniqueDebtNames = Array.from(uniqueDebtNamesMap.values());

  // Maksimal 5 nama yang paling sering dipakai untuk tombol chip sekali klik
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

  // Handler untuk melunasi semua catatan belum lunas milik 1 orang (berdasarkan key normalisasi)
  const handleSettlePerson = (normalizedKey) => {
    setDebts(
      debts.map((item) =>
        item.person.trim().toLowerCase() === normalizedKey && !item.isPaid
          ? { ...item, isPaid: true }
          : item
      )
    );
  };

  // Logika Auto-Netting: kelompokkan catatan belum lunas per nama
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
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-white">
              Expense{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-sky-400 to-emerald-400">
                & Saving Tracker
              </span>
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Lacak kebocoran pengeluaran dan ubah jadi tabungan nyata.
            </p>
          </div>

          {topLeak && (
            <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-amber-500/10 border border-amber-500/25 backdrop-blur-md">
              <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400">
                <Flame className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-amber-300/80 font-semibold">
                  Paling Boros (Keinginan)
                </p>
                <p className="text-sm font-bold text-white">
                  {getEmoji(topLeak[0])} {topLeak[0]} •{" "}
                  <span className="text-amber-400">{formatRp(topLeak[1])}</span>
                </p>
              </div>
            </div>
          )}
        </header>

        {/* Bento Grid: Ringkasan Atas (Selalu tampil di semua tab) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          {/* Saldo Saat Ini */}
          <div className="p-4 md:p-5 rounded-2xl bg-slate-900/70 border border-white/10 backdrop-blur-md hover:border-white/20 transition">
            <div className="flex items-center justify-between mb-2 md:mb-3">
              <span className="text-[11px] md:text-xs font-medium text-slate-400">
                Sisa Uang Saat Ini
              </span>
              <div className="p-1.5 md:p-2 rounded-xl bg-sky-500/15 text-sky-400">
                <Wallet className="w-3.5 h-3.5 md:w-4 md:h-4" />
              </div>
            </div>
            <p
              className={`text-lg md:text-2xl font-bold tracking-tight ${
                currentBalance < 0 ? "text-rose-400" : "text-white"
              }`}
            >
              {formatRp(currentBalance)}
            </p>
            <p className="text-[10px] md:text-xs text-slate-500 mt-1">
              Pemasukan dikurangi keluar
            </p>
          </div>

          {/* Pemasukan */}
          <div className="p-4 md:p-5 rounded-2xl bg-slate-900/70 border border-white/10 backdrop-blur-md hover:border-emerald-500/30 transition">
            <div className="flex items-center justify-between mb-2 md:mb-3">
              <span className="text-[11px] md:text-xs font-medium text-slate-400">
                Total Pemasukan
              </span>
              <div className="p-1.5 md:p-2 rounded-xl bg-emerald-500/15 text-emerald-400">
                <ArrowUpRight className="w-3.5 h-3.5 md:w-4 md:h-4" />
              </div>
            </div>
            <p className="text-lg md:text-2xl font-bold tracking-tight text-emerald-400">
              {formatRp(totalIncome)}
            </p>
            <p className="text-[10px] md:text-xs text-slate-500 mt-1">
              Sumber dana masuk
            </p>
          </div>

          {/* Pengeluaran Wajib */}
          <div className="p-4 md:p-5 rounded-2xl bg-slate-900/70 border border-white/10 backdrop-blur-md hover:border-slate-500/30 transition">
            <div className="flex items-center justify-between mb-2 md:mb-3">
              <span className="text-[11px] md:text-xs font-medium text-slate-400">
                Pengeluaran Wajib
              </span>
              <div className="p-1.5 md:p-2 rounded-xl bg-slate-700/50 text-slate-300">
                <ShieldCheck className="w-3.5 h-3.5 md:w-4 md:h-4" />
              </div>
            </div>
            <p className="text-lg md:text-2xl font-bold tracking-tight text-slate-100">
              {formatRp(totalNeed)}
            </p>
            <p className="text-[10px] md:text-xs text-slate-500 mt-1">
              {needPct}% dari pengeluaran
            </p>
          </div>

          {/* Pengeluaran Keinginan */}
          <div className="p-4 md:p-5 rounded-2xl bg-gradient-to-br from-amber-500/15 to-slate-900/80 border border-amber-500/30 backdrop-blur-md hover:border-amber-400/50 transition">
            <div className="flex items-center justify-between mb-2 md:mb-3">
              <span className="text-[11px] md:text-xs font-medium text-amber-300">
                Keinginan (Target Cut)
              </span>
              <div className="p-1.5 md:p-2 rounded-xl bg-amber-500/20 text-amber-400">
                <ArrowDownRight className="w-3.5 h-3.5 md:w-4 md:h-4" />
              </div>
            </div>
            <p className="text-lg md:text-2xl font-bold tracking-tight text-amber-400">
              {formatRp(totalWant)}
            </p>
            <p className="text-[10px] md:text-xs text-amber-200/70 mt-1">
              {wantPct}% dari pengeluaran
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
          <>
            {/* Simulasi Pangkas & Rasio Pengeluaran */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Card Simulasi (Lebar 2 kolom) */}
              <div className="lg:col-span-2 p-6 rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-slate-900 border border-indigo-400/30 shadow-xl shadow-indigo-950/50 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2 text-indigo-100 font-semibold">
                      <div className="p-2 rounded-xl bg-white/10">
                        <PiggyBank className="w-5 h-5" />
                      </div>
                      Simulasi Pangkas Pengeluaran
                    </div>
                    <span className="px-3 py-1 rounded-full bg-white/15 text-white text-sm font-bold">
                      Cut {cutPercent}%
                    </span>
                  </div>
                  <p className="text-sm text-indigo-100/90 leading-relaxed mb-6">
                    Kalau kamu menahan{" "}
                    <strong className="text-white">{cutPercent}%</strong> dari
                    pengeluaran kategori{" "}
                    <strong className="text-amber-300">Keinginan</strong>, kamu
                    langsung menyelamatkan{" "}
                    <strong className="text-emerald-300">
                      {formatRp(potentialExtraSaving)}
                    </strong>{" "}
                    ekstra untuk masuk tabungan.
                  </p>
                </div>

                <div className="space-y-4">
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="5"
                    value={cutPercent}
                    onChange={(e) => setCutPercent(Number(e.target.value))}
                    className="w-full h-2 bg-indigo-950/80 rounded-lg appearance-none cursor-pointer accent-emerald-400"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs">
                    <span className="text-indigo-200">
                      Geser persentase untuk simulasi
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-indigo-200">
                        Proyeksi Total Tabungan:
                      </span>
                      <span className="text-base font-bold text-emerald-300">
                        {formatRp(projectedBalance)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Card Rasio Visual */}
              <div className="p-6 rounded-3xl bg-slate-900/70 border border-white/10 backdrop-blur-md flex flex-col justify-center">
                <h3 className="text-sm font-semibold text-white mb-1">
                  Komposisi Pengeluaran
                </h3>
                <p className="text-xs text-slate-400 mb-5">
                  Perbandingan Wajib vs. Keinginan
                </p>

                {/* Stacked Bar */}
                <div className="h-4 w-full rounded-full bg-slate-800 overflow-hidden flex mb-4">
                  <div
                    style={{ width: `${needPct}%` }}
                    className="bg-gradient-to-r from-sky-500 to-indigo-400 transition-all duration-500"
                  />
                  <div
                    style={{ width: `${wantPct}%` }}
                    className="bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-500"
                  />
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-slate-300">
                      <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />{" "}
                      Wajib (Need)
                    </span>
                    <span className="font-semibold text-white">{needPct}%</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-slate-300">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />{" "}
                      Keinginan (Want)
                    </span>
                    <span className="font-semibold text-amber-400">
                      {wantPct}%
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Bagian Bawah: Form & Riwayat */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Form Input */}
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

                {/* Segmented Toggle */}
                <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-950/80 border border-white/5">
                  <button
                    type="button"
                    onClick={() => setType("expense")}
                    className={`py-2 text-xs rounded-lg font-semibold transition ${
                      type === "expense"
                        ? "bg-slate-800 text-white shadow"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    Pengeluaran
                  </button>
                  <button
                    type="button"
                    onClick={() => setType("income")}
                    className={`py-2 text-xs rounded-lg font-semibold transition ${
                      type === "income"
                        ? "bg-emerald-600 text-white shadow"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    Pemasukan
                  </button>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">
                    Nominal (Rp)
                  </label>
                  <input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="Contoh: 25000"
                    className="w-full px-4 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
                    required
                  />
                </div>

                {type === "expense" && (
                  <>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1.5">
                        Kategori
                      </label>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
                      >
                        {CATEGORIES.map((cat) => (
                          <option
                            key={cat.name}
                            value={cat.name}
                            className="bg-slate-900"
                          >
                            {cat.emoji} {cat.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs text-slate-400 mb-1.5">
                        Sifat Pengeluaran
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setPriority("need")}
                          className={`py-2 text-xs rounded-xl border font-semibold transition ${
                            priority === "need"
                              ? "bg-sky-500/20 text-sky-300 border-sky-400/50"
                              : "bg-slate-950/50 text-slate-400 border-white/10 hover:border-white/20"
                          }`}
                        >
                          🛡️ Wajib
                        </button>
                        <button
                          type="button"
                          onClick={() => setPriority("want")}
                          className={`py-2 text-xs rounded-xl border font-semibold transition ${
                            priority === "want"
                              ? "bg-amber-500/20 text-amber-300 border-amber-400/50"
                              : "bg-slate-950/50 text-slate-400 border-white/10 hover:border-white/20"
                          }`}
                        >
                          🔥 Keinginan
                        </button>
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs text-slate-400 mb-1.5">
                    Catatan
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Misal: Es kopi susu"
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

              {/* Daftar Riwayat */}
              <div className="lg:col-span-8 p-6 rounded-3xl bg-slate-900/70 border border-white/10 backdrop-blur-md">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                  <h2 className="text-base font-semibold text-white">
                    Riwayat Transaksi
                  </h2>

                  {/* Filter Pill */}
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { key: "all", label: "Semua" },
                      { key: "want", label: "Keinginan" },
                      { key: "need", label: "Wajib" },
                      { key: "income", label: "Pemasukan" },
                    ].map((tab) => (
                      <button
                        key={tab.key}
                        onClick={() => setFilterPriority(tab.key)}
                        className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                          filterPriority === tab.key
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
                      Belum ada transaksi di filter ini.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                    {filteredTransactions.map((tx) => (
                      <div
                        key={tx.id}
                        className="group flex items-center justify-between p-3.5 rounded-2xl bg-slate-950/60 border border-white/5 hover:border-white/15 hover:bg-slate-800/40 transition"
                      >
                        <div className="flex items-center gap-3.5">
                          <div className="w-10 h-10 rounded-xl bg-slate-800/80 flex items-center justify-center text-lg">
                            {getEmoji(tx.category)}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-sm text-white">
                                {tx.note}
                              </span>
                              {tx.type === "expense" && (
                                <span
                                  className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                                    tx.priority === "want"
                                      ? "bg-amber-500/15 text-amber-300 border border-amber-500/20"
                                      : "bg-sky-500/15 text-sky-300 border border-sky-500/20"
                                  }`}
                                >
                                  {tx.priority === "want"
                                    ? "Keinginan"
                                    : "Wajib"}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {tx.category} • {tx.date}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <span
                            className={`text-sm font-bold ${
                              tx.type === "income"
                                ? "text-emerald-400"
                                : "text-slate-100"
                            }`}
                          >
                            {tx.type === "income" ? "+" : "-"}
                            {formatRp(tx.amount)}
                          </span>
                          <button
                            onClick={() => handleDelete(tx.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition"
                            title="Hapus"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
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

              {/* Badge Status */}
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

            {/* Input Grid */}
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

            {/* Hasil & Progress Bar */}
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

            {/* Kartu Ringkasan Atas */}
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

            {/* Ringkasan Saldo per Orang (Auto-Netting) */}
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

            {/* Form & Daftar Riwayat */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Form Tambah Catatan */}
              <form
                onSubmit={handleAddDebt}
                className="lg:col-span-5 p-5 rounded-2xl bg-slate-950/60 border border-white/10 space-y-4 h-fit"
              >
                <h3 className="text-sm font-semibold text-white">
                  Tambah Catatan Baru
                </h3>

                {/* Pilihan Jenis */}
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

                  {/* Chip Pilihan Cepat (Maks. 5 nama paling sering dipakai) */}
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

              {/* Daftar Riwayat */}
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