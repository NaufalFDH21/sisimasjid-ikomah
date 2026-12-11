"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, PlusCircle, Wallet } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { AccessGuardCard } from "@/components/AccessGuardCard";

interface KasTx {
  id: string;
  type: "INCOME" | "EXPENSE";
  category: string;
  amount: number;
  donorPseudonym: string;
  description: string;
  occurredAt: string;
}

export default function DkmKasPage() {
  const { user, loading } = useAuth();
  const [summary, setSummary] = useState({
    totalIncome: 0,
    totalExpense: 0,
    balance: 0,
  });
  const [transactions, setTransactions] = useState<KasTx[]>([]);
  const [type, setType] = useState<"INCOME" | "EXPENSE">("INCOME");
  const [category, setCategory] = useState("Infaq Jumat Kampus");
  const [amount, setAmount] = useState("500000");
  const [donorAliasHint, setDonorAliasHint] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const isAuthorized = user?.role === "SOSIAL_DKM";

  const loadKas = useCallback(async () => {
    const res = await fetch("/api/kas", { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as {
        summary: { totalIncome: number; totalExpense: number; balance: number };
        transactions: KasTx[];
      };
      setSummary(json.summary);
      setTransactions(json.transactions);
    }
  }, []);

  useEffect(() => {
    if (isAuthorized) {
      void loadKas();
    }
  }, [isAuthorized, loadKas]);

  async function handleCreateTx(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/kas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          category,
          amount: Number(amount),
          donorAliasHint: donorAliasHint.trim() || undefined,
          description,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        transaction?: KasTx;
      };
      if (!res.ok) {
        setFeedback(json.error || "Gagal mencatat transaksi kas.");
      } else {
        setDescription("");
        setDonorAliasHint("");
        setFeedback(
          `Transaksi tercatat. Identitas donatur disamarkan menjadi: ${json.transaction?.donorPseudonym}`
        );
        await loadKas();
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (!loading && !isAuthorized) {
    return (
      <AccessGuardCard
        title="Transparansi Kas"
        allowedRoles={["SOSIAL_DKM"]}
        apiEndpoint="/api/kas"
        explanation="Hanya petugas Divisi Sosial / Bendahara DKM yang dapat mencatat pemasukan serta penyaluran kas masjid."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-emerald-950">
          <Wallet className="h-6 w-6 text-emerald-700" />
          <span>Transparansi Kas</span>
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Catat pemasukan dan penyaluran kas masjid. Identitas donatur otomatis
          disamarkan agar keikhlasan dan privasi tetap terjaga.
        </p>
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
          {feedback}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-emerald-200 bg-white p-4">
          <span className="text-xs text-slate-500">Total Pemasukan</span>
          <p className="mt-1 text-xl font-extrabold text-emerald-800">
            Rp {summary.totalIncome.toLocaleString("id-ID")}
          </p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-white p-4">
          <span className="text-xs text-slate-500">Total Pengeluaran</span>
          <p className="mt-1 text-xl font-extrabold text-amber-700">
            Rp {summary.totalExpense.toLocaleString("id-ID")}
          </p>
        </div>
        <div className="rounded-2xl bg-emerald-950 p-4 text-white">
          <span className="text-xs text-emerald-200">Saldo Kas Saat Ini</span>
          <p className="mt-1 text-xl font-extrabold text-amber-300">
            Rp {summary.balance.toLocaleString("id-ID")}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleCreateTx}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5"
        >
          <h2 className="flex items-center gap-2 text-sm font-bold text-emerald-950">
            <PlusCircle className="h-4 w-4 text-emerald-700" />
            <span>Catat Transaksi Kas Baru</span>
          </h2>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setType("INCOME")}
              className={`rounded-xl py-2 text-xs font-bold ${
                type === "INCOME"
                  ? "bg-emerald-900 text-white"
                  : "border border-slate-200 text-slate-600"
              }`}
            >
              Pemasukan (Infaq/Zakat)
            </button>
            <button
              type="button"
              onClick={() => setType("EXPENSE")}
              className={`rounded-xl py-2 text-xs font-bold ${
                type === "EXPENSE"
                  ? "bg-amber-600 text-white"
                  : "border border-slate-200 text-slate-600"
              }`}
            >
              Penyaluran / Keluar
            </button>
          </div>

          <input
            type="text"
            required
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Kategori transaksi..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />

          <input
            type="number"
            required
            min={1000}
            step={1000}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Nominal (IDR)"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />

          {type === "INCOME" && (
            <div>
              <input
                type="text"
                value={donorAliasHint}
                onChange={(e) => setDonorAliasHint(e.target.value)}
                placeholder="Inisial donatur (opsional — otomatis disamarkan)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Sistem otomatis mengubah nama/inisial menjadi kode samaran
                (Muzakki-#XXXX).
              </p>
            </div>
          )}

          <textarea
            required
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Keterangan transaksi..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-emerald-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            {submitting ? "Menyimpan..." : "Simpan Transaksi"}
          </button>
        </form>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-7">
          <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold text-emerald-950">
            Riwayat Transaksi Kas Publik
          </div>
          {transactions.length === 0 ? (
            <p className="p-8 text-center text-xs text-slate-500">
              Belum ada catatan transaksi kas masjid.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                >
                  <div className="flex items-start gap-2.5">
                    {tx.type === "INCOME" ? (
                      <ArrowDownLeft className="mt-0.5 h-4 w-4 text-emerald-700" />
                    ) : (
                      <ArrowUpRight className="mt-0.5 h-4 w-4 text-amber-600" />
                    )}
                    <div>
                      <p className="font-bold text-slate-900">{tx.category}</p>
                      <p className="text-xs text-slate-500">{tx.description}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-emerald-800">
                        {tx.donorPseudonym}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 font-bold ${
                      tx.type === "INCOME"
                        ? "text-emerald-800"
                        : "text-amber-700"
                    }`}
                  >
                    {tx.type === "INCOME" ? "+" : "-"}Rp{" "}
                    {tx.amount.toLocaleString("id-ID")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
