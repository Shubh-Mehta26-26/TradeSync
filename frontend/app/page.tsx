"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  PlusCircle,
  Users,
  Building2,
  RefreshCw,
  LogOut,
  AlertTriangle,
  BookOpen,
  Edit2,
  Trash2,
  Eye,
  EyeOff,
  Copy,
  Check,
  LayoutDashboard,
  Clock,
  FileSpreadsheet,
  Sparkles,
  Receipt,
  ArrowDownUp,
  X,
} from "lucide-react";
import { api, DashboardData, ApprovalItem, DailyPnLEntry, LedgerEntryView } from "../lib/api";
import EquityChart from "../components/EquityChart";

export default function Home() {
  const [user, setUser] = useState<{ id: string; email: string; display_name: string } | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Auth Form State
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Partnership State
  const [partnerships, setPartnerships] = useState<any[]>([]);
  const [activePartnershipId, setActivePartnershipId] = useState<string | null>(null);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [approvals, setApprovals] = useState<ApprovalItem[]>([]);
  const [dailyPnLs, setDailyPnLs] = useState<DailyPnLEntry[]>([]);
  const [ledger, setLedger] = useState<LedgerEntryView[]>([]);

  // Modals & Tabs
  const [activeTab, setActiveTab] = useState<"dashboard" | "journal" | "approvals" | "ledger">("dashboard");
  const [showQuickModal, setShowQuickModal] = useState(false);
  const [showCapitalModal, setShowCapitalModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showCreatePartModal, setShowCreatePartModal] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);

  // Edit Modals
  const [showEditCapitalModal, setShowEditCapitalModal] = useState(false);
  const [editingCapTx, setEditingCapTx] = useState<{ id: string; amount: string; kind: "DEPOSIT" | "WITHDRAWAL"; notes: string } | null>(null);

  const [showEditAgreementModal, setShowEditAgreementModal] = useState(false);
  const [editCapA, setEditCapA] = useState("5000");
  const [editCapB, setEditCapB] = useState("5000");

  // Quick Daily Form
  const [tradingDate, setTradingDate] = useState(new Date().toISOString().slice(0, 10));
  const [grossProfit, setGrossProfit] = useState<string>("0");
  const [grossLoss, setGrossLoss] = useState<string>("0");
  const [charges, setCharges] = useState<string>("0");
  const [notes, setNotes] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Capital Form
  const [capMemberId, setCapMemberId] = useState("");
  const [capKind, setCapKind] = useState<"DEPOSIT" | "WITHDRAWAL">("DEPOSIT");
  const [capAmount, setCapAmount] = useState<string>("1000");
  const [capNotes, setCapNotes] = useState("");

  // Invitation Form
  const [inviteEmail, setInviteEmail] = useState("");
  const [generatedInviteToken, setGeneratedInviteToken] = useState<string | null>(null);
  const [acceptTokenInput, setAcceptTokenInput] = useState("");

  // Create Partnership Form
  const [partName, setPartName] = useState("TradeSync Capital");
  const [capA, setCapA] = useState("5000");
  const [capB, setCapB] = useState("5000");

  const loadData = useCallback(async (partId: string) => {
    try {
      setRefreshing(true);
      const [dash, apps, pnl, ledg] = await Promise.all([
        api.dashboard.get(partId),
        api.approvals.list(partId),
        api.trades.list(partId),
        api.ledger.get(partId),
      ]);
      setDashboard(dash);
      setApprovals(apps);
      setDailyPnLs(pnl);
      setLedger(ledg);
    } catch (e: any) {
      console.error(e);
    } finally {
      setRefreshing(false);
    }
  }, []);

  const checkUser = useCallback(async () => {
    const savedToken = localStorage.getItem("tradesync_token");
    if (!savedToken) {
      setLoading(false);
      return;
    }
    try {
      const me = await api.auth.me();
      setUser(me);
      setToken(savedToken);
      const partList = await api.partnerships.list();
      setPartnerships(partList);
      if (partList.length > 0) {
        const id = partList[0].id;
        setActivePartnershipId(id);
        await loadData(id);
      }
    } catch {
      localStorage.removeItem("tradesync_token");
      setUser(null);
      setToken(null);
    } finally {
      setLoading(false);
    }
  }, [loadData]);

  useEffect(() => {
    checkUser();
  }, [checkUser]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const res = await api.auth.login({ email, password });
      localStorage.setItem("tradesync_token", res.session_token);
      setUser(res.user);
      setToken(res.session_token);
      await checkUser();
    } catch (err: any) {
      setAuthError(err.message);
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const res = await api.auth.register({ email, password, display_name: displayName });
      localStorage.setItem("tradesync_token", res.session_token);
      setUser(res.user);
      setToken(res.session_token);
      await checkUser();
    } catch (err: any) {
      setAuthError(err.message);
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await api.auth.logout();
    } catch {}
    localStorage.removeItem("tradesync_token");
    setUser(null);
    setToken(null);
    setDashboard(null);
    setPartnerships([]);
  };

  const handleQuickPnLSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePartnershipId) return;
    setActionError(null);
    try {
      await api.trades.quick(activePartnershipId, {
        trading_date: tradingDate,
        gross_profit: parseFloat(grossProfit) || 0,
        gross_loss: parseFloat(grossLoss) || 0,
        charges: parseFloat(charges) || 0,
        notes: notes || undefined,
      });
      setShowQuickModal(false);
      setGrossProfit("0");
      setGrossLoss("0");
      setCharges("0");
      setNotes("");
      setActionSuccess("Daily P&L submitted for approval!");
      setTimeout(() => setActionSuccess(null), 4000);
      await loadData(activePartnershipId);
    } catch (err: any) {
      setActionError(err.message);
    }
  };

  const handleCapitalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePartnershipId || !capMemberId) return;
    setActionError(null);
    try {
      await api.capital.submit(activePartnershipId, {
        member_id: capMemberId,
        kind: capKind,
        amount: parseFloat(capAmount) || 0,
        transaction_date: new Date().toISOString().slice(0, 10),
        notes: capNotes || undefined,
      });
      setShowCapitalModal(false);
      setCapNotes("");
      setActionSuccess(`${capKind} submitted for approval!`);
      setTimeout(() => setActionSuccess(null), 4000);
      await loadData(activePartnershipId);
    } catch (err: any) {
      setActionError(err.message);
    }
  };

  const handleCancelCapital = async (transactionId: string) => {
    if (!activePartnershipId) return;
    setActionError(null);
    try {
      await api.capital.cancel(activePartnershipId, transactionId);
      setActionSuccess("Capital transaction cancelled and removed successfully!");
      setTimeout(() => setActionSuccess(null), 4000);
      await loadData(activePartnershipId);
    } catch (err: any) {
      setActionError(err.message);
    }
  };

  const handleUpdateCapital = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePartnershipId || !editingCapTx) return;
    setActionError(null);
    try {
      await api.capital.update(activePartnershipId, editingCapTx.id, {
        amount: parseFloat(editingCapTx.amount) || 0,
        kind: editingCapTx.kind,
        notes: editingCapTx.notes || undefined,
      });
      setShowEditCapitalModal(false);
      setEditingCapTx(null);
      setActionSuccess("Capital transaction updated successfully!");
      setTimeout(() => setActionSuccess(null), 4000);
      await loadData(activePartnershipId);
    } catch (err: any) {
      setActionError(err.message);
    }
  };

  const handleCancelDaily = async (dailyId: string) => {
    if (!activePartnershipId) return;
    setActionError(null);
    try {
      await api.trades.delete(activePartnershipId, dailyId);
      setActionSuccess("Daily P&L entry deleted successfully!");
      setTimeout(() => setActionSuccess(null), 4000);
      await loadData(activePartnershipId);
    } catch (err: any) {
      setActionError(err.message);
    }
  };

  const handleUpdateAgreementCapital = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePartnershipId) return;
    setActionError(null);
    try {
      await api.partnerships.updateAgreementCapital(activePartnershipId, {
        capital_a: parseFloat(editCapA) || 0,
        capital_b: parseFloat(editCapB) || 0,
      });
      setShowEditAgreementModal(false);
      setActionSuccess("Initial terms updated and ledger adjusted successfully!");
      setTimeout(() => setActionSuccess(null), 4000);
      await loadData(activePartnershipId);
    } catch (err: any) {
      setActionError(err.message);
    }
  };

  const handleApprove = async (approvalId: string) => {
    if (!activePartnershipId) return;
    setActionError(null);
    try {
      await api.approvals.approve(activePartnershipId, approvalId);
      setActionSuccess("Request approved and posted to double-entry ledger!");
      setTimeout(() => setActionSuccess(null), 4000);
      await loadData(activePartnershipId);
    } catch (err: any) {
      setActionError(err.message);
    }
  };

  const handleReject = async (approvalId: string) => {
    if (!activePartnershipId) return;
    setActionError(null);
    try {
      await api.approvals.reject(activePartnershipId, approvalId);
      setActionSuccess("Request rejected.");
      setTimeout(() => setActionSuccess(null), 4000);
      await loadData(activePartnershipId);
    } catch (err: any) {
      setActionError(err.message);
    }
  };

  const handleCreatePartnership = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    try {
      await api.partnerships.create({
        name: partName,
        currency: "INR",
        timezone: "Asia/Kolkata",
        start_date: new Date().toISOString().slice(0, 10),
        capital_a: parseFloat(capA) || 5000,
        capital_b: parseFloat(capB) || 5000,
        ratio_a: 0.5,
        ratio_b: 0.5,
        notes: "Equal 50:50 partnership",
      });
      setShowCreatePartModal(false);
      await checkUser();
    } catch (err: any) {
      setActionError(err.message);
    }
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePartnershipId) return;
    setActionError(null);
    try {
      const res = await api.partnerships.invite(activePartnershipId, inviteEmail);
      setGeneratedInviteToken(res.invitation_token);
      setInviteEmail("");
    } catch (err: any) {
      setActionError(err.message);
    }
  };

  const handleAcceptInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    try {
      const res = await api.partnerships.acceptInvite(acceptTokenInput.trim());
      await api.partnerships.confirmAgreement(res.partnership_id);
      setAcceptTokenInput("");
      setActionSuccess("Joined partnership and confirmed terms!");
      setTimeout(() => setActionSuccess(null), 4000);
      await checkUser();
    } catch (err: any) {
      setActionError(err.message);
    }
  };

  const handleCopyToken = async () => {
    if (!generatedInviteToken) return;
    try {
      await navigator.clipboard.writeText(generatedInviteToken);
      setCopiedToken(true);
      setTimeout(() => setCopiedToken(false), 2000);
    } catch {}
  };

  // Preview calculations for Quick Modal
  const numProfit = parseFloat(grossProfit) || 0;
  const numLoss = parseFloat(grossLoss) || 0;
  const numCharges = parseFloat(charges) || 0;
  const previewNet = numProfit - numLoss - numCharges;
  const previewShareA = (previewNet * 0.5).toFixed(2);
  const previewShareB = (previewNet * 0.5).toFixed(2);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#070c16] text-slate-300 relative overflow-hidden">
        <div className="absolute w-72 h-72 bg-emerald-500/10 rounded-full blur-3xl animate-float-slow" />
        <div className="relative z-10 flex flex-col items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center shadow-lg shadow-emerald-500/10">
            <RefreshCw className="animate-spin w-7 h-7 text-emerald-400" />
          </div>
          <div className="text-center">
            <p className="text-base font-bold text-white tracking-tight">TradeSync</p>
            <p className="text-xs text-slate-400 mt-0.5">Syncing partnership ledger...</p>
          </div>
        </div>
      </div>
    );
  }

  // Not Logged In View
  if (!user) {
    return (
      <main className="min-h-screen flex flex-col justify-center items-center px-4 py-12 bg-[#070c16] text-slate-100 relative overflow-hidden">
        {/* Ambient Background Glows */}
        <div className="pointer-events-none absolute -top-32 -left-32 w-96 h-96 bg-emerald-500/15 rounded-full blur-3xl animate-float-slow" />
        <div className="pointer-events-none absolute -bottom-32 -right-32 w-96 h-96 bg-sky-500/10 rounded-full blur-3xl animate-float-slow" />

        <div className="w-full max-w-md bg-[#0d1526]/90 backdrop-blur-2xl border border-slate-800/90 rounded-3xl p-8 shadow-2xl relative z-10 animate-fade-in-up">
          <div className="flex items-center gap-3.5 mb-7">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-400/20 to-sky-400/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-lg shadow-emerald-500/10">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-white">TradeSync</h1>
              <p className="text-xs text-slate-400">Private F&amp;O Record Book for 2 Partners</p>
            </div>
          </div>

          <div className="grid grid-cols-2 p-1 bg-[#070c16] rounded-xl border border-slate-800 mb-6">
            <button
              type="button"
              onClick={() => { setAuthMode("login"); setAuthError(null); }}
              className={`py-2 text-xs font-semibold rounded-lg transition-all duration-200 ${
                authMode === "login"
                  ? "bg-slate-800 text-white shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setAuthMode("register"); setAuthError(null); }}
              className={`py-2 text-xs font-semibold rounded-lg transition-all duration-200 ${
                authMode === "register"
                  ? "bg-slate-800 text-white shadow-sm"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Register
            </button>
          </div>

          {authError && (
            <div className="mb-5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs flex items-start gap-2.5 animate-fade-in">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span className="leading-relaxed">{authError}</span>
            </div>
          )}

          <form onSubmit={authMode === "login" ? handleLogin : handleRegister} className="space-y-4">
            {authMode === "register" && (
              <div className="animate-fade-in">
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Display Name</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Shubham Mehta"
                  className="w-full bg-[#070c16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400/30 transition-all"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="partner@example.com"
                className="w-full bg-[#070c16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400/30 transition-all"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-[#070c16] border border-slate-800 rounded-xl px-3.5 py-2.5 pr-10 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400/30 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-3 mt-2 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-400 hover:from-emerald-400 hover:to-emerald-300 disabled:opacity-60 text-[#070c16] font-bold text-sm transition-all shadow-lg shadow-emerald-500/20 active:scale-[0.99] flex items-center justify-center gap-2"
            >
              {authSubmitting && <RefreshCw className="w-4 h-4 animate-spin" />}
              <span>{authMode === "login" ? "Sign In to Ledger" : "Create Partner Account"}</span>
            </button>
          </form>

          <div className="mt-7 pt-5 border-t border-slate-800/80 grid grid-cols-3 gap-2 text-center text-[11px] text-slate-400">
            <div className="bg-[#070c16]/60 rounded-lg p-2 border border-slate-800/60">
              <span className="text-emerald-400 font-semibold block">50:50</span>
              Equal Split
            </div>
            <div className="bg-[#070c16]/60 rounded-lg p-2 border border-slate-800/60">
              <span className="text-sky-400 font-semibold block">2-Partner</span>
              Mutual Approval
            </div>
            <div className="bg-[#070c16]/60 rounded-lg p-2 border border-slate-800/60">
              <span className="text-purple-400 font-semibold block">IST</span>
              Double-Entry
            </div>
          </div>
        </div>
      </main>
    );
  }

  // Logged In but No Active Partnership View
  if (!dashboard && partnerships.length === 0) {
    return (
      <div className="min-h-screen bg-[#070c16] text-slate-100 flex flex-col items-center justify-center p-6 relative overflow-hidden">
        <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[500px] h-64 bg-emerald-500/10 rounded-full blur-3xl" />

        <div className="w-full max-w-lg bg-[#0d1526]/90 backdrop-blur-2xl border border-slate-800 rounded-3xl p-8 text-center shadow-2xl relative z-10 animate-fade-in-up">
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mx-auto mb-5 text-emerald-400">
            <Building2 className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-extrabold text-white mb-2">Welcome, {user.display_name}!</h2>
          <p className="text-slate-400 text-sm mb-7 leading-relaxed">
            You&apos;re signed in{token ? "" : ""}. Start a new 2-partner F&amp;O ledger or paste an invitation token from your partner.
          </p>

          {actionError && (
            <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs flex items-center gap-2 text-left">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{actionError}</span>
            </div>
          )}

          <div className="space-y-5">
            <button
              onClick={() => setShowCreatePartModal(true)}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-400 hover:from-emerald-400 hover:to-emerald-300 text-[#070c16] font-bold text-sm transition-all shadow-lg shadow-emerald-500/20 active:scale-[0.99]"
            >
              Create New Partnership
            </button>

            <div className="relative my-2">
              <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-800"></div></div>
              <div className="relative flex justify-center text-[11px] uppercase tracking-wider"><span className="bg-[#0d1526] px-3 text-slate-500">Or Join Existing</span></div>
            </div>

            <form onSubmit={handleAcceptInvite} className="flex gap-2">
              <input
                type="text"
                required
                value={acceptTokenInput}
                onChange={(e) => setAcceptTokenInput(e.target.value)}
                placeholder="Paste invitation token..."
                className="flex-1 bg-[#070c16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400 transition-all"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm transition-colors border border-slate-700"
              >
                Join
              </button>
            </form>
          </div>

          <button onClick={handleLogout} className="mt-8 text-xs text-slate-500 hover:text-slate-300 flex items-center gap-1.5 mx-auto transition-colors">
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>

        {/* Create Partnership Modal */}
        {showCreatePartModal && (
          <div
            onClick={() => setShowCreatePartModal(false)}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-[#0d1526] border border-slate-800 rounded-2xl p-6 shadow-2xl animate-modal-pop"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-white">Create Partnership</h3>
                <button onClick={() => setShowCreatePartModal(false)} className="text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
              </div>
              <form onSubmit={handleCreatePartnership} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Partnership Name</label>
                  <input
                    type="text"
                    required
                    value={partName}
                    onChange={(e) => setPartName(e.target.value)}
                    className="w-full bg-[#070c16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">Partner A Capital (₹)</label>
                    <input
                      type="number"
                      min="0"
                      value={capA}
                      onChange={(e) => setCapA(e.target.value)}
                      className="w-full bg-[#070c16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white font-mono-num focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">Partner B Capital (₹)</label>
                    <input
                      type="number"
                      min="0"
                      value={capB}
                      onChange={(e) => setCapB(e.target.value)}
                      className="w-full bg-[#070c16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white font-mono-num focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                </div>
                <div className="text-xs text-slate-400 bg-[#070c16] p-3.5 rounded-xl border border-slate-800 flex items-center justify-between">
                  <span>Equal 50:50 Split</span>
                  <span className="font-mono-num text-white font-semibold">Total: ₹{(parseFloat(capA) || 0) + (parseFloat(capB) || 0)}</span>
                </div>
                <div className="flex gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCreatePartModal(false)}
                    className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold hover:bg-slate-700 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-xl bg-emerald-500 text-[#070c16] font-bold text-xs hover:bg-emerald-400 transition-colors"
                  >
                    Create Ledger
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  const netNum = parseFloat(dashboard?.net_pnl || "0");
  const isPositive = netNum >= 0;
  const totalEquityNum = parseFloat(dashboard?.recorded_equity || "0") || 1;

  const navItems: { id: "dashboard" | "journal" | "approvals" | "ledger"; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: "dashboard", label: "Dashboard", icon: <LayoutDashboard className="w-3.5 h-3.5" /> },
    { id: "journal", label: "Journal", icon: <BookOpen className="w-3.5 h-3.5" />, badge: dailyPnLs.length > 0 ? dailyPnLs.length : undefined },
    { id: "approvals", label: "Approvals", icon: <Clock className="w-3.5 h-3.5" />, badge: approvals.length > 0 ? approvals.length : undefined },
    { id: "ledger", label: "Ledger", icon: <FileSpreadsheet className="w-3.5 h-3.5" />, badge: ledger.length > 0 ? ledger.length : undefined },
  ];

  return (
    <div className="min-h-screen bg-[#070c16] text-slate-100 flex flex-col font-sans pb-20 md:pb-8 relative">
      {/* Subtle Top Ambient Backdrop */}
      <div className="pointer-events-none fixed inset-x-0 top-0 h-80 bg-gradient-to-b from-emerald-500/[0.04] via-sky-500/[0.02] to-transparent z-0" />

      {/* Top Header */}
      <header className="border-b border-slate-800/80 bg-[#0d1526]/80 backdrop-blur-xl sticky top-0 z-40 px-4 sm:px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500/20 to-sky-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-extrabold text-sm shadow-sm">
              TS
            </div>
            <div>
              <span className="font-extrabold text-base tracking-tight text-white block leading-none">TradeSync</span>
              <span className="text-[10px] text-emerald-400 uppercase tracking-widest font-semibold mt-0.5 block">
                {dashboard?.partnership_name}
              </span>
            </div>
          </div>

          {/* Desktop Navigation Tabs */}
          <nav className="hidden md:flex items-center gap-1 bg-[#070c16] p-1 rounded-xl border border-slate-800">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 ${
                    active
                      ? "bg-slate-800 text-white shadow-sm"
                      : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40"
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span
                      className={`ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                        item.id === "approvals"
                          ? "bg-amber-400/20 text-amber-300 animate-pulse"
                          : "bg-slate-700/80 text-slate-300"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Header Right Actions */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          <button
            onClick={() => activePartnershipId && loadData(activePartnershipId)}
            title="Refresh Data"
            className="p-2 rounded-xl bg-[#070c16] border border-slate-800 text-slate-400 hover:text-white hover:border-slate-700 transition-all active:scale-95"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin text-emerald-400" : ""}`} />
          </button>

          <button
            onClick={() => setShowInviteModal(true)}
            className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#070c16] border border-slate-800 hover:border-slate-700 text-xs font-semibold text-slate-300 hover:text-white transition-all active:scale-95"
          >
            <Users className="w-3.5 h-3.5 text-sky-400" />
            <span>Invite</span>
          </button>

          <button
            onClick={() => {
              if (dashboard?.partner_balances?.length) {
                setCapMemberId(dashboard.partner_balances[0].user_id);
              }
              setShowCapitalModal(true);
            }}
            className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#070c16] border border-slate-800 hover:border-slate-700 text-xs font-semibold text-slate-300 hover:text-white transition-all active:scale-95"
          >
            <Wallet className="w-3.5 h-3.5 text-purple-400" />
            <span>Capital</span>
          </button>

          <button
            onClick={() => setShowQuickModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-400 hover:from-emerald-400 hover:to-emerald-300 text-[#070c16] text-xs font-bold transition-all shadow-md shadow-emerald-500/20 active:scale-95"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Daily P&amp;L</span>
          </button>

          {/* User Profile Badge */}
          <div className="flex items-center gap-2 pl-2 border-l border-slate-800">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-slate-700 to-slate-800 border border-slate-700 flex items-center justify-center text-xs font-bold text-white">
              {user.display_name.charAt(0).toUpperCase()}
            </div>
            <span className="hidden lg:inline text-xs font-semibold text-slate-200">{user.display_name}</span>
            <button
              onClick={handleLogout}
              title="Sign Out"
              className="text-slate-500 hover:text-rose-400 transition-colors p-1.5 rounded-lg hover:bg-slate-800/50"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-3 inset-x-3 z-40 bg-[#0d1526]/95 backdrop-blur-xl border border-slate-800 rounded-2xl p-1.5 grid grid-cols-4 gap-1 shadow-2xl">
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center py-2 rounded-xl text-[10px] font-semibold transition-all relative ${
                active ? "bg-slate-800 text-emerald-400" : "text-slate-400"
              }`}
            >
              {item.icon}
              <span className="mt-1">{item.label}</span>
              {item.badge !== undefined && (
                <span
                  className={`absolute top-1 right-2 px-1.5 rounded-full text-[9px] font-bold ${
                    item.id === "approvals" ? "bg-amber-400 text-[#070c16]" : "bg-slate-700 text-slate-200"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6 relative z-10">
        {/* Mobile Quick Action Pills */}
        <div className="flex sm:hidden items-center gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => {
              if (dashboard?.partner_balances?.length) {
                setCapMemberId(dashboard.partner_balances[0].user_id);
              }
              setShowCapitalModal(true);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0d1526] border border-slate-800 text-xs font-semibold text-slate-300 shrink-0"
          >
            <Wallet className="w-3.5 h-3.5 text-purple-400" />
            <span>Capital Deposit/Withdraw</span>
          </button>
          <button
            onClick={() => setShowInviteModal(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0d1526] border border-slate-800 text-xs font-semibold text-slate-300 shrink-0"
          >
            <Users className="w-3.5 h-3.5 text-sky-400" />
            <span>Invite Partner</span>
          </button>
        </div>

        {/* Alerts / Toast Feedback */}
        {actionSuccess && (
          <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center justify-between shadow-lg animate-fade-in-up">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="font-semibold">{actionSuccess}</span>
            </div>
            <button onClick={() => setActionSuccess(null)} className="text-emerald-400 hover:text-white font-bold ml-2">✕</button>
          </div>
        )}
        {actionError && (
          <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between shadow-lg animate-fade-in-up">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span className="font-semibold">{actionError}</span>
            </div>
            <button onClick={() => setActionError(null)} className="text-rose-400 hover:text-white font-bold ml-2">✕</button>
          </div>
        )}

        {/* Tab 1: Dashboard Overview */}
        {activeTab === "dashboard" && (
          <div className="space-y-6">
            {/* Top Stat Cards */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
              <div className="bg-[#0d1526]/90 backdrop-blur-xl border border-slate-800/90 hover:border-slate-700 rounded-2xl p-4 transition-all duration-200 hover:-translate-y-0.5 shadow-lg animate-fade-in-up">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Recorded Equity</span>
                  <Sparkles className="w-3.5 h-3.5 text-sky-400" />
                </div>
                <span className="text-xl sm:text-2xl font-extrabold text-white tracking-tight font-mono-num block">
                  ₹{dashboard?.recorded_equity}
                </span>
                <span className="text-[10px] text-slate-500 block mt-1">Sum of partner balances</span>
              </div>

              <div className="bg-[#0d1526]/90 backdrop-blur-xl border border-slate-800/90 hover:border-slate-700 rounded-2xl p-4 transition-all duration-200 hover:-translate-y-0.5 shadow-lg animate-fade-in-up">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Net Trading P&amp;L</span>
                  {isPositive ? <TrendingUp className="w-3.5 h-3.5 text-emerald-400" /> : <TrendingDown className="w-3.5 h-3.5 text-rose-400" />}
                </div>
                <span className={`text-xl sm:text-2xl font-extrabold tracking-tight font-mono-num block ${isPositive ? "text-emerald-400" : "text-rose-400"}`}>
                  {isPositive ? "+" : ""}₹{dashboard?.net_pnl}
                </span>
                <span className="text-[10px] text-slate-500 block mt-1">Approved trading total</span>
              </div>

              <div className="bg-[#0d1526]/90 backdrop-blur-xl border border-slate-800/90 hover:border-slate-700 rounded-2xl p-4 transition-all duration-200 hover:-translate-y-0.5 shadow-lg animate-fade-in-up">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Gross Profit</span>
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                </div>
                <span className="text-xl font-bold text-emerald-400 tracking-tight font-mono-num block">
                  ₹{dashboard?.gross_profit}
                </span>
                <span className="text-[10px] text-slate-500 block mt-1">Winning sessions</span>
              </div>

              <div className="bg-[#0d1526]/90 backdrop-blur-xl border border-slate-800/90 hover:border-slate-700 rounded-2xl p-4 transition-all duration-200 hover:-translate-y-0.5 shadow-lg animate-fade-in-up">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Gross Loss</span>
                  <TrendingDown className="w-3.5 h-3.5 text-rose-400" />
                </div>
                <span className="text-xl font-bold text-rose-400 tracking-tight font-mono-num block">
                  ₹{dashboard?.gross_loss}
                </span>
                <span className="text-[10px] text-slate-500 block mt-1">Losing sessions</span>
              </div>

              <div className="bg-[#0d1526]/90 backdrop-blur-xl border border-slate-800/90 hover:border-slate-700 rounded-2xl p-4 transition-all duration-200 hover:-translate-y-0.5 shadow-lg animate-fade-in-up">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Broker Charges</span>
                  <Receipt className="w-3.5 h-3.5 text-amber-400" />
                </div>
                <span className="text-xl font-bold text-amber-400 tracking-tight font-mono-num block">
                  ₹{dashboard?.charges}
                </span>
                <span className="text-[10px] text-slate-500 block mt-1">STT, brokerage &amp; fees</span>
              </div>

              <div className="bg-[#0d1526]/90 backdrop-blur-xl border border-slate-800/90 hover:border-slate-700 rounded-2xl p-4 transition-all duration-200 hover:-translate-y-0.5 shadow-lg animate-fade-in-up">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Withdrawals</span>
                  <ArrowDownUp className="w-3.5 h-3.5 text-purple-400" />
                </div>
                <span className="text-xl font-bold text-purple-400 tracking-tight font-mono-num block">
                  ₹{dashboard?.withdrawals}
                </span>
                <span className="text-[10px] text-slate-500 block mt-1">Capital outflows</span>
              </div>
            </div>

            {/* Interactive Cumulative P&L Chart */}
            <EquityChart dailyPnLs={dailyPnLs} />

            {/* Partner Balance Cards (2 Partners) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {dashboard?.partner_balances?.map((partner, idx) => {
                const balNum = parseFloat(partner.balance || "0");
                const sharePct = totalEquityNum > 0 ? Math.max(0, Math.min(100, (balNum / totalEquityNum) * 100)) : 50;
                const partnerPnl = parseFloat(partner.allocated_net_pnl || "0");
                return (
                  <div
                    key={partner.user_id}
                    className="bg-[#0d1526]/90 backdrop-blur-xl border border-slate-800/90 hover:border-slate-700 rounded-2xl p-5 shadow-xl relative overflow-hidden transition-all duration-200 animate-fade-in-up"
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-11 h-11 rounded-2xl flex items-center justify-center font-extrabold text-base text-white shadow-inner border ${
                            idx === 0
                              ? "bg-gradient-to-br from-emerald-500/20 to-teal-500/10 border-emerald-500/30 text-emerald-300"
                              : "bg-gradient-to-br from-sky-500/20 to-indigo-500/10 border-sky-500/30 text-sky-300"
                          }`}
                        >
                          {partner.display_name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-bold text-white text-base">{partner.display_name}</h4>
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-semibold border border-slate-700">
                              Partner {idx === 0 ? "A" : "B"} • 50%
                            </span>
                          </div>
                          <span className="text-xs text-slate-400">{partner.email}</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-[11px] text-slate-400 block">Available Balance</span>
                        <span className="text-2xl font-extrabold text-white font-mono-num">₹{partner.balance}</span>
                      </div>
                    </div>

                    {/* Visual Share Progress Bar */}
                    <div className="mb-4">
                      <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                        <span>Equity Share</span>
                        <span className="font-mono-num text-slate-300">{sharePct.toFixed(1)}%</span>
                      </div>
                      <div className="h-1.5 w-full bg-[#070c16] rounded-full overflow-hidden border border-slate-800">
                        <div
                          className={`h-full rounded-full transition-all duration-700 ${
                            idx === 0 ? "bg-gradient-to-r from-emerald-500 to-teal-400" : "bg-gradient-to-r from-sky-500 to-indigo-400"
                          }`}
                          style={{ width: `${sharePct}%` }}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-slate-800/80 text-xs text-center">
                      <div className="bg-[#070c16]/80 p-2.5 rounded-xl border border-slate-800/70">
                        <span className="text-[10px] text-slate-400 block mb-0.5">Contributed</span>
                        <span className="font-semibold text-white font-mono-num">₹{partner.total_contributions}</span>
                      </div>
                      <div className="bg-[#070c16]/80 p-2.5 rounded-xl border border-slate-800/70">
                        <span className="text-[10px] text-slate-400 block mb-0.5">Net P&amp;L</span>
                        <span className={`font-semibold font-mono-num ${partnerPnl >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                          {partnerPnl >= 0 ? "+" : ""}₹{partner.allocated_net_pnl}
                        </span>
                      </div>
                      <div className="bg-[#070c16]/80 p-2.5 rounded-xl border border-slate-800/70">
                        <span className="text-[10px] text-slate-400 block mb-0.5">Withdrawals</span>
                        <span className="font-semibold text-purple-300 font-mono-num">₹{partner.withdrawals}</span>
                      </div>
                      <div className="bg-[#070c16]/80 p-2.5 rounded-xl border border-slate-800/70">
                        <span className="text-[10px] text-slate-400 block mb-0.5">Charges</span>
                        <span className="font-semibold text-amber-300 font-mono-num">₹{partner.allocated_charges}</span>
                      </div>
                    </div>

                    {/* Edit Option for Opening Capital */}
                    <div className="mt-3.5 pt-3 border-t border-slate-800/60 flex items-center justify-between text-[11px]">
                      <span className="text-slate-400">
                        Opening term: <strong className="text-slate-200 font-mono-num">₹{partner.opening_capital}</strong>
                      </span>
                      <button
                        onClick={() => {
                          if (dashboard?.partner_balances?.length >= 2) {
                            setEditCapA(dashboard.partner_balances[0].opening_capital);
                            setEditCapB(dashboard.partner_balances[1].opening_capital);
                          }
                          setShowEditAgreementModal(true);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#070c16] hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 flex items-center gap-1.5 font-medium transition-colors"
                      >
                        <Edit2 className="w-3 h-3 text-emerald-400" />
                        <span>Edit Terms</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pending Approvals Queue Banner */}
            {approvals.length > 0 && (
              <div className="bg-amber-500/[0.07] border border-amber-500/30 rounded-2xl p-5 shadow-lg animate-fade-in-up">
                <div className="flex items-center justify-between mb-3.5">
                  <div className="flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping" />
                    <h3 className="font-bold text-white text-sm">
                      Pending Approvals &amp; Submissions ({approvals.length})
                    </h3>
                  </div>
                  <button
                    onClick={() => setActiveTab("approvals")}
                    className="text-xs text-amber-300 hover:text-amber-200 underline font-semibold"
                  >
                    View All
                  </button>
                </div>

                <div className="space-y-2.5">
                  {approvals.slice(0, 3).map((app) => {
                    const isSelf = app.submitter_id === user.id;
                    return (
                      <div
                        key={app.id}
                        className="bg-[#0d1526] border border-slate-800 rounded-xl p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 transition-colors hover:border-slate-700"
                      >
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[10px] font-bold text-white uppercase bg-slate-800 px-2 py-0.5 rounded-md border border-slate-700">
                              {app.source_type.replace("_", " ")}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              Submitted by <strong className="text-slate-200">{app.submitter_name}</strong>
                              {isSelf ? (
                                <span className="ml-1.5 text-amber-400 font-semibold">(Waiting on Partner)</span>
                              ) : (
                                <span className="ml-1.5 text-emerald-400 font-semibold">(Action Required)</span>
                              )}
                            </span>
                          </div>
                          <div className="text-xs text-slate-300 mt-1.5 font-mono-num">
                            {app.source_type === "daily_pnl" && (
                              <span>
                                {app.details.trading_date} • Net:{" "}
                                <strong className={parseFloat(app.details.net_pnl || "0") >= 0 ? "text-emerald-400" : "text-rose-400"}>
                                  ₹{app.details.net_pnl}
                                </strong>{" "}
                                <span className="text-slate-400">(+₹{app.details.gross_profit} / -₹{app.details.gross_loss} / Fee ₹{app.details.charges})</span>
                              </span>
                            )}
                            {app.source_type === "capital_transaction" && (
                              <span>
                                {app.details.kind}: <strong className="text-white text-sm">₹{app.details.amount}</strong> on {app.details.transaction_date}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {isSelf ? (
                            <div className="flex items-center gap-2">
                              {app.source_type === "capital_transaction" && (
                                <button
                                  onClick={() => {
                                    setEditingCapTx({
                                      id: app.source_id,
                                      amount: app.details.amount || "0",
                                      kind: (app.details.kind as any) || "DEPOSIT",
                                      notes: "",
                                    });
                                    setShowEditCapitalModal(true);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1 border border-slate-700 transition-colors"
                                >
                                  <Edit2 className="w-3.5 h-3.5 text-sky-400" />
                                  <span>Edit</span>
                                </button>
                              )}
                              <button
                                onClick={() => {
                                  if (app.source_type === "capital_transaction") {
                                    handleCancelCapital(app.source_id);
                                  } else if (app.source_type === "daily_pnl") {
                                    handleCancelDaily(app.source_id);
                                  }
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-semibold flex items-center gap-1 border border-rose-500/30 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Cancel</span>
                              </button>
                            </div>
                          ) : (
                            <>
                              <button
                                onClick={() => handleApprove(app.id)}
                                className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#070c16] text-xs font-bold transition-all active:scale-95"
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => handleReject(app.id)}
                                className="px-3.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-semibold border border-rose-500/30 transition-colors"
                              >
                                Reject
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Recent Daily PnLs */}
            <div className="bg-[#0d1526]/90 backdrop-blur-xl border border-slate-800/90 rounded-2xl p-5 shadow-xl animate-fade-in-up">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-white text-base">Recent Daily Sessions</h3>
                <button
                  onClick={() => setActiveTab("journal")}
                  className="text-xs text-sky-400 hover:text-sky-300 font-medium"
                >
                  View Full Journal →
                </button>
              </div>

              {dailyPnLs.length === 0 ? (
                <div className="text-center py-8 text-slate-400 text-xs">
                  No trading days recorded yet. Click <strong className="text-emerald-400">+ Daily P&amp;L</strong> to record your first session.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 uppercase text-[10px] tracking-wider">
                        <th className="pb-3">Date</th>
                        <th className="pb-3">Mode</th>
                        <th className="pb-3">Gross Profit</th>
                        <th className="pb-3">Gross Loss</th>
                        <th className="pb-3">Charges</th>
                        <th className="pb-3">Net P&amp;L</th>
                        <th className="pb-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {dailyPnLs.slice(0, 5).map((d) => (
                        <tr key={d.id} className="hover:bg-slate-800/30 transition-colors">
                          <td className="py-3 font-semibold text-white font-mono-num">{d.trading_date}</td>
                          <td className="py-3 capitalize text-slate-300">{d.source_mode}</td>
                          <td className="py-3 text-emerald-400 font-semibold font-mono-num">₹{d.gross_profit}</td>
                          <td className="py-3 text-rose-400 font-semibold font-mono-num">₹{d.gross_loss}</td>
                          <td className="py-3 text-amber-300 font-mono-num">₹{d.charges}</td>
                          <td className={`py-3 font-bold font-mono-num ${parseFloat(d.net_pnl) >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                            {parseFloat(d.net_pnl) >= 0 ? "+" : ""}₹{d.net_pnl}
                          </td>
                          <td className="py-3">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                                d.status === "approved"
                                  ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                                  : d.status === "pending_approval"
                                  ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                                  : "bg-slate-800 text-slate-400 border border-slate-700"
                              }`}
                            >
                              {d.status.replace("_", " ")}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Journal */}
        {activeTab === "journal" && (
          <div className="bg-[#0d1526]/90 backdrop-blur-xl border border-slate-800 rounded-2xl p-6 shadow-xl animate-fade-in-up">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="font-bold text-white text-lg">Trading Journal &amp; Daily P&amp;L</h3>
                <p className="text-xs text-slate-400 mt-0.5">Complete chronological log of all submitted and approved sessions.</p>
              </div>
              <button
                onClick={() => setShowQuickModal(true)}
                className="px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#070c16] text-xs font-bold transition-all"
              >
                + Add Session
              </button>
            </div>
            {dailyPnLs.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-sm">No records found.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 uppercase text-[10px] tracking-wider">
                      <th className="pb-3">Date</th>
                      <th className="pb-3">Source</th>
                      <th className="pb-3">Gross Profit</th>
                      <th className="pb-3">Gross Loss</th>
                      <th className="pb-3">Charges</th>
                      <th className="pb-3">Net P&amp;L</th>
                      <th className="pb-3">Partner A</th>
                      <th className="pb-3">Partner B</th>
                      <th className="pb-3">Status</th>
                      <th className="pb-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {dailyPnLs.map((d) => {
                      const half = (parseFloat(d.net_pnl) * 0.5).toFixed(2);
                      const isOwner = d.submitted_by_id === user.id;
                      const canDelete = isOwner && d.status === "pending_approval";
                      return (
                        <tr key={d.id} className="hover:bg-slate-800/30 transition-colors">
                          <td className="py-3.5 font-semibold text-white font-mono-num">{d.trading_date}</td>
                          <td className="py-3.5 capitalize text-slate-300">{d.source_mode}</td>
                          <td className="py-3.5 text-emerald-400 font-semibold font-mono-num">₹{d.gross_profit}</td>
                          <td className="py-3.5 text-rose-400 font-semibold font-mono-num">₹{d.gross_loss}</td>
                          <td className="py-3.5 text-amber-300 font-mono-num">₹{d.charges}</td>
                          <td className={`py-3.5 font-bold font-mono-num ${parseFloat(d.net_pnl) >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                            {parseFloat(d.net_pnl) >= 0 ? "+" : ""}₹{d.net_pnl}
                          </td>
                          <td className="py-3.5 text-slate-300 font-mono-num">₹{half}</td>
                          <td className="py-3.5 text-slate-300 font-mono-num">₹{half}</td>
                          <td className="py-3.5">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase ${
                                d.status === "approved"
                                  ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                                  : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                              }`}
                            >
                              {d.status.replace("_", " ")}
                            </span>
                          </td>
                          <td className="py-3.5 text-right">
                            {canDelete && (
                              <button
                                onClick={() => handleCancelDaily(d.id)}
                                title="Cancel pending entry"
                                className="p-1.5 rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 border border-rose-500/20 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Approvals Queue */}
        {activeTab === "approvals" && (
          <div className="bg-[#0d1526]/90 backdrop-blur-xl border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4 animate-fade-in-up">
            <div>
              <h3 className="font-bold text-white text-lg">Approvals &amp; Pending Queue</h3>
              <p className="text-xs text-slate-400 mt-0.5">Mutual verification ensures neither partner can post entries unilaterally.</p>
            </div>
            {approvals.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-sm flex flex-col items-center gap-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-400/70" />
                <span>No pending approval requests. Everything is settled!</span>
              </div>
            ) : (
              <div className="space-y-3">
                {approvals.map((app) => {
                  const isSelf = app.submitter_id === user.id;
                  return (
                    <div
                      key={app.id}
                      className="bg-[#070c16] border border-slate-800 hover:border-slate-700 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 transition-colors"
                    >
                      <div>
                        <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                          <span className="text-[10px] font-bold text-white uppercase bg-slate-800 px-2.5 py-0.5 rounded-md border border-slate-700">
                            {app.source_type.replace("_", " ")}
                          </span>
                          <span className="text-xs text-slate-400">
                            Submitted by <strong className="text-slate-200">{app.submitter_name}</strong>
                            {isSelf ? (
                              <span className="ml-1.5 text-amber-400 font-semibold">(Waiting on Partner)</span>
                            ) : (
                              <span className="ml-1.5 text-emerald-400 font-semibold">(Ready for your review)</span>
                            )}
                          </span>
                        </div>
                        <div className="text-xs text-slate-300 space-y-0.5 font-mono-num">
                          {app.source_type === "daily_pnl" && (
                            <div>
                              Date: <strong>{app.details.trading_date}</strong> • Profit: ₹{app.details.gross_profit} • Loss: ₹{app.details.gross_loss} • Charges: ₹{app.details.charges} • Net:{" "}
                              <strong className={parseFloat(app.details.net_pnl || "0") >= 0 ? "text-emerald-400" : "text-rose-400"}>
                                ₹{app.details.net_pnl}
                              </strong>
                            </div>
                          )}
                          {app.source_type === "capital_transaction" && (
                            <div>
                              Transaction: <strong>{app.details.kind}</strong> of <strong className="text-white text-sm">₹{app.details.amount}</strong> on {app.details.transaction_date}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 w-full sm:w-auto">
                        {isSelf ? (
                          <div className="flex items-center gap-2">
                            {app.source_type === "capital_transaction" && (
                              <button
                                onClick={() => {
                                  setEditingCapTx({
                                    id: app.source_id,
                                    amount: app.details.amount || "0",
                                    kind: (app.details.kind as any) || "DEPOSIT",
                                    notes: "",
                                  });
                                  setShowEditCapitalModal(true);
                                }}
                                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 border border-slate-700 transition-colors"
                              >
                                <Edit2 className="w-3.5 h-3.5 text-sky-400" />
                                <span>Edit</span>
                              </button>
                            )}
                            <button
                              onClick={() => {
                                if (app.source_type === "capital_transaction") {
                                  handleCancelCapital(app.source_id);
                                } else if (app.source_type === "daily_pnl") {
                                  handleCancelDaily(app.source_id);
                                }
                              }}
                              className="px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-semibold flex items-center gap-1.5 border border-rose-500/30 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Cancel</span>
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              onClick={() => handleApprove(app.id)}
                              className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#070c16] text-xs font-bold transition-all active:scale-95"
                            >
                              Approve &amp; Post
                            </button>
                            <button
                              onClick={() => handleReject(app.id)}
                              className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-semibold border border-rose-500/30 transition-colors flex items-center justify-center gap-1"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Reject</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab 4: Ledger & Double-Entry */}
        {activeTab === "ledger" && (
          <div className="bg-[#0d1526]/90 backdrop-blur-xl border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4 animate-fade-in-up">
            <div>
              <h3 className="font-bold text-white text-lg">General Ledger (Double-Entry)</h3>
              <p className="text-xs text-slate-400 mt-0.5">Strictly balanced debits and credits posted only after mutual approval.</p>
            </div>

            {ledger.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-sm">No ledger entries posted yet.</div>
            ) : (
              <div className="space-y-4">
                {ledger.map((tx) => (
                  <div key={tx.id} className="bg-[#070c16] border border-slate-800 rounded-xl p-4 hover:border-slate-700 transition-colors">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2.5 mb-3">
                      <div>
                        <span className="text-xs font-bold text-white">{tx.description}</span>
                        <span className="text-[11px] text-slate-400 block font-mono-num mt-0.5">Effective Date: {tx.effective_date}</span>
                      </div>
                      <span className="text-[10px] uppercase font-semibold text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/30">
                        {tx.source_type}
                      </span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs mb-3">
                        <thead>
                          <tr className="text-slate-400 uppercase text-[10px] tracking-wider">
                            <th className="pb-1.5">Account</th>
                            <th className="pb-1.5">Type</th>
                            <th className="pb-1.5 text-right">Debit (₹)</th>
                            <th className="pb-1.5 text-right">Credit (₹)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60">
                          {tx.entries.map((e) => (
                            <tr key={e.id}>
                              <td className="py-1.5 font-medium text-white">{e.account_name}</td>
                              <td className="py-1.5 text-slate-400">{e.account_type}</td>
                              <td className="py-1.5 text-right font-mono-num text-slate-200">{parseFloat(e.debit) > 0 ? e.debit : "-"}</td>
                              <td className="py-1.5 text-right font-mono-num text-slate-200">{parseFloat(e.credit) > 0 ? e.credit : "-"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {tx.allocations?.length > 0 && (
                      <div className="pt-2.5 border-t border-slate-800/60 text-[11px] text-slate-400 flex items-center flex-wrap gap-3">
                        <span className="font-semibold text-slate-300">Partner Allocations:</span>
                        {tx.allocations.map((a, i) => (
                          <span key={i} className="bg-[#0d1526] px-2.5 py-1 rounded-lg border border-slate-800 font-mono-num">
                            Partner {i === 0 ? "A" : "B"}: <strong className="text-white">₹{a.net_amount}</strong>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Modal 1: Quick Daily P&L */}
      {showQuickModal && (
        <div
          onClick={() => setShowQuickModal(false)}
          className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-[#0d1526] border border-slate-800 rounded-2xl p-6 shadow-2xl animate-modal-pop"
          >
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-lg font-bold text-white">Quick Daily P&amp;L Entry</h3>
              <button onClick={() => setShowQuickModal(false)} className="text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-xs text-slate-400 mb-5">Enter realized summary for the trading session.</p>

            <form onSubmit={handleQuickPnLSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Trading Date</label>
                <input
                  type="date"
                  required
                  value={tradingDate}
                  onChange={(e) => setTradingDate(e.target.value)}
                  className="w-full bg-[#070c16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white font-mono-num focus:outline-none focus:border-emerald-400"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Gross Profit (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={grossProfit}
                    onChange={(e) => setGrossProfit(e.target.value)}
                    className="w-full bg-[#070c16] border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-emerald-400 font-bold font-mono-num focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Gross Loss (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={grossLoss}
                    onChange={(e) => setGrossLoss(e.target.value)}
                    className="w-full bg-[#070c16] border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-rose-400 font-bold font-mono-num focus:outline-none focus:border-rose-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Charges (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={charges}
                    onChange={(e) => setCharges(e.target.value)}
                    className="w-full bg-[#070c16] border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-amber-300 font-bold font-mono-num focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              {/* Live Preview Box */}
              <div className="bg-[#070c16] border border-slate-800 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Calculated Net P&amp;L:</span>
                  <span className={`font-extrabold text-base font-mono-num ${previewNet >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                    {previewNet >= 0 ? "+" : ""}₹{previewNet.toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-slate-800/80 font-mono-num">
                  <span>Partner A (50%): <strong className="text-white">₹{previewShareA}</strong></span>
                  <span>Partner B (50%): <strong className="text-white">₹{previewShareB}</strong></span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Notes / Trade Context (Optional)</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Nifty expiry day trades..."
                  className="w-full bg-[#070c16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400"
                ></textarea>
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowQuickModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold hover:bg-slate-700 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-emerald-500 text-[#070c16] text-xs font-bold hover:bg-emerald-400 transition-colors"
                >
                  Submit for Approval
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Capital Transaction */}
      {showCapitalModal && (
        <div
          onClick={() => setShowCapitalModal(false)}
          className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#0d1526] border border-slate-800 rounded-2xl p-6 shadow-2xl animate-modal-pop"
          >
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-lg font-bold text-white">Capital Transaction</h3>
              <button onClick={() => setShowCapitalModal(false)} className="text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-xs text-slate-400 mb-5">Record partner deposits or withdrawals.</p>

            <form onSubmit={handleCapitalSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Partner</label>
                <select
                  value={capMemberId}
                  onChange={(e) => setCapMemberId(e.target.value)}
                  className="w-full bg-[#070c16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-purple-400"
                >
                  {dashboard?.partner_balances?.map((p) => (
                    <option key={p.user_id} value={p.user_id}>
                      {p.display_name} (Balance: ₹{p.balance})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Type</label>
                  <select
                    value={capKind}
                    onChange={(e) => setCapKind(e.target.value as any)}
                    className="w-full bg-[#070c16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-purple-400"
                  >
                    <option value="DEPOSIT">Deposit</option>
                    <option value="WITHDRAWAL">Withdrawal</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Amount (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={capAmount}
                    onChange={(e) => setCapAmount(e.target.value)}
                    className="w-full bg-[#070c16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white font-bold font-mono-num focus:outline-none focus:border-purple-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Notes / Reference</label>
                <input
                  type="text"
                  value={capNotes}
                  onChange={(e) => setCapNotes(e.target.value)}
                  placeholder="e.g. UPI / Bank transfer ref..."
                  className="w-full bg-[#070c16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-purple-400"
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCapitalModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold hover:bg-slate-700 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-purple-500 text-white text-xs font-bold hover:bg-purple-400 transition-colors"
                >
                  Submit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 3: Edit Capital Transaction */}
      {showEditCapitalModal && editingCapTx && (
        <div
          onClick={() => { setShowEditCapitalModal(false); setEditingCapTx(null); }}
          className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#0d1526] border border-slate-800 rounded-2xl p-6 shadow-2xl animate-modal-pop"
          >
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-lg font-bold text-white">Edit Pending Capital</h3>
              <button onClick={() => { setShowEditCapitalModal(false); setEditingCapTx(null); }} className="text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-xs text-slate-400 mb-5">Adjust the amount or type before your partner reviews it.</p>

            <form onSubmit={handleUpdateCapital} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Type</label>
                  <select
                    value={editingCapTx.kind}
                    onChange={(e) => setEditingCapTx({ ...editingCapTx, kind: e.target.value as any })}
                    className="w-full bg-[#070c16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white"
                  >
                    <option value="DEPOSIT">Deposit</option>
                    <option value="WITHDRAWAL">Withdrawal</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Amount (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={editingCapTx.amount}
                    onChange={(e) => setEditingCapTx({ ...editingCapTx, amount: e.target.value })}
                    className="w-full bg-[#070c16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white font-bold font-mono-num"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Notes / Reason for Edit</label>
                <input
                  type="text"
                  value={editingCapTx.notes}
                  onChange={(e) => setEditingCapTx({ ...editingCapTx, notes: e.target.value })}
                  placeholder="e.g. Corrected amount..."
                  className="w-full bg-[#070c16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white"
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => { setShowEditCapitalModal(false); setEditingCapTx(null); }}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-sky-500 text-white text-xs font-bold hover:bg-sky-400"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 4: Edit Opening Terms / Capital */}
      {showEditAgreementModal && (
        <div
          onClick={() => setShowEditAgreementModal(false)}
          className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#0d1526] border border-slate-800 rounded-2xl p-6 shadow-2xl animate-modal-pop"
          >
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-lg font-bold text-white">Edit Initial Capital Terms</h3>
              <button onClick={() => setShowEditAgreementModal(false)} className="text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-xs text-slate-400 mb-5">
              Correct opening contributions if you haven&apos;t given any money yet or typed the wrong amount.
            </p>

            <form onSubmit={handleUpdateAgreementCapital} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Partner A Capital (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={editCapA}
                    onChange={(e) => setEditCapA(e.target.value)}
                    className="w-full bg-[#070c16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white font-bold font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Partner B Capital (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={editCapB}
                    onChange={(e) => setEditCapB(e.target.value)}
                    className="w-full bg-[#070c16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white font-bold font-mono-num"
                  />
                </div>
              </div>

              <div className="p-3.5 bg-[#070c16] rounded-xl border border-slate-800 text-xs text-slate-400">
                New Total Initial Capital: <strong className="text-white font-mono-num">₹{(parseFloat(editCapA) || 0) + (parseFloat(editCapB) || 0)}</strong>. The double-entry general ledger will automatically adjust.
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEditAgreementModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-emerald-500 text-[#070c16] text-xs font-bold hover:bg-emerald-400"
                >
                  Update Capital
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 5: Invite Partner */}
      {showInviteModal && (
        <div
          onClick={() => { setShowInviteModal(false); setGeneratedInviteToken(null); }}
          className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#0d1526] border border-slate-800 rounded-2xl p-6 shadow-2xl animate-modal-pop"
          >
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-lg font-bold text-white">Invite Second Partner</h3>
              <button onClick={() => { setShowInviteModal(false); setGeneratedInviteToken(null); }} className="text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-xs text-slate-400 mb-5">Generate a secure single-use invitation token.</p>

            <form onSubmit={handleSendInvite} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Partner Email</label>
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="partner2@example.com"
                  className="w-full bg-[#070c16] border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-sky-400"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-[#070c16] font-bold text-xs transition-colors"
              >
                Generate Invitation Token
              </button>
            </form>

            {generatedInviteToken && (
              <div className="mt-4 p-3.5 rounded-xl bg-[#070c16] border border-slate-800 space-y-2 animate-fade-in">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-slate-400 font-semibold">Share this single-use token:</span>
                  <button
                    type="button"
                    onClick={handleCopyToken}
                    className="text-[11px] text-emerald-400 hover:text-emerald-300 flex items-center gap-1 font-semibold"
                  >
                    {copiedToken ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedToken ? "Copied!" : "Copy"}</span>
                  </button>
                </div>
                <div className="p-2.5 bg-slate-900 rounded-lg font-mono text-xs text-emerald-400 break-all select-all">
                  {generatedInviteToken}
                </div>
                <p className="text-[10px] text-slate-500">Your partner can paste this token after signing in to join the partnership.</p>
              </div>
            )}

            <button
              onClick={() => { setShowInviteModal(false); setGeneratedInviteToken(null); }}
              className="w-full mt-4 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold hover:bg-slate-700"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
