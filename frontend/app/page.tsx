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
  ArrowUpRight,
  ArrowDownLeft,
  Users,
  Building2,
  RefreshCw,
  LogOut,
  Calendar,
  AlertTriangle,
  BookOpen,
  Edit2,
  Trash2,
  Sliders,
} from "lucide-react";
import { api, DashboardData, ApprovalItem, DailyPnLEntry, LedgerEntryView } from "../lib/api";

export default function Home() {
  const [user, setUser] = useState<{ id: string; email: string; display_name: string } | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Auth Form State
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);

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
    try {
      const res = await api.auth.login({ email, password });
      localStorage.setItem("tradesync_token", res.session_token);
      setUser(res.user);
      setToken(res.session_token);
      await checkUser();
    } catch (err: any) {
      setAuthError(err.message);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      const res = await api.auth.register({ email, password, display_name: displayName });
      localStorage.setItem("tradesync_token", res.session_token);
      setUser(res.user);
      setToken(res.session_token);
      await checkUser();
    } catch (err: any) {
      setAuthError(err.message);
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

  // Preview calculations for Quick Modal
  const numProfit = parseFloat(grossProfit) || 0;
  const numLoss = parseFloat(grossLoss) || 0;
  const numCharges = parseFloat(charges) || 0;
  const previewNet = numProfit - numLoss - numCharges;
  const previewShareA = (previewNet * 0.5).toFixed(2);
  const previewShareB = (previewNet * 0.5).toFixed(2);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0f1419] text-slate-300">
        <div className="flex items-center gap-3">
          <RefreshCw className="animate-spin w-6 h-6 text-teal-300" />
          <span className="text-lg tracking-wide font-medium">Loading TradeSync...</span>
        </div>
      </div>
    );
  }

  // Not Logged In View
  if (!user) {
    return (
      <main className="min-h-screen flex flex-col justify-center items-center px-4 py-12 bg-[#0f1419] text-slate-100">
        <div className="w-full max-w-md bg-[#171e26] border border-[#26303d] rounded-2xl p-8 shadow-2xl">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/25 flex items-center justify-center text-teal-300">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white">TradeSync</h1>
              <p className="text-xs text-slate-400">Private F&O Record Book for 2 Partners</p>
            </div>
          </div>

          <div className="flex border-b border-[#26303d] mb-6">
            <button
              onClick={() => { setAuthMode("login"); setAuthError(null); }}
              className={`flex-1 pb-3 text-sm font-semibold border-b-2 transition-colors ${
                authMode === "login" ? "border-teal-500/60 text-teal-300" : "border-transparent text-slate-400 hover:text-slate-200"
              }`}
            >
              Sign In
            </button>
            <button
              onClick={() => { setAuthMode("register"); setAuthError(null); }}
              className={`flex-1 pb-3 text-sm font-semibold border-b-2 transition-colors ${
                authMode === "register" ? "border-teal-500/60 text-teal-300" : "border-transparent text-slate-400 hover:text-slate-200"
              }`}
            >
              Register
            </button>
          </div>

          {authError && (
            <div className="mb-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={authMode === "login" ? handleLogin : handleRegister} className="space-y-4">
            {authMode === "register" && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Display Name</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Partner A"
                  className="w-full bg-[#0f1419] border border-[#26303d] rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-teal-500/60"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="partner@example.com"
                className="w-full bg-[#0f1419] border border-[#26303d] rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-teal-500/60"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢"
                className="w-full bg-[#0f1419] border border-[#26303d] rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-teal-500/60"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 mt-2 rounded-lg bg-teal-600/90 hover:bg-teal-500/90 text-slate-50 font-semibold text-sm transition-colors shadow-lg shadow-teal-900/25"
            >
              {authMode === "login" ? "Sign In" : "Create Account"}
            </button>
          </form>
        </div>
      </main>
    );
  }

  // Logged In but No Active Partnership View
  if (!dashboard && partnerships.length === 0) {
    return (
      <div className="min-h-screen bg-[#0f1419] text-slate-100 flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-lg bg-[#171e26] border border-[#26303d] rounded-2xl p-8 text-center">
          <Building2 className="w-12 h-12 text-teal-300 mx-auto mb-4" />
          <h2 className="text-2xl font-bold mb-2">Welcome, {user.display_name}!</h2>
          <p className="text-slate-400 text-sm mb-6">
            You don't belong to any partnership yet. Create a new partnership with your friend or accept an invitation token.
          </p>

          <div className="space-y-4">
            <button
              onClick={() => setShowCreatePartModal(true)}
              className="w-full py-3 rounded-xl bg-teal-600/90 hover:bg-teal-500/90 text-slate-50 font-semibold text-sm transition-colors shadow-lg shadow-teal-900/25"
            >
              Create New Partnership (â‚¹5,000 each)
            </button>

            <div className="relative my-4">
              <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-[#26303d]"></div></div>
              <div className="relative flex justify-center text-xs uppercase"><span className="bg-[#171e26] px-2 text-slate-500">Or Join</span></div>
            </div>

            <form onSubmit={handleAcceptInvite} className="flex gap-2">
              <input
                type="text"
                required
                value={acceptTokenInput}
                onChange={(e) => setAcceptTokenInput(e.target.value)}
                placeholder="Paste Invitation Token..."
                className="flex-1 bg-[#0f1419] border border-[#26303d] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-teal-500/60"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#26303d] hover:bg-slate-700 text-white font-medium text-sm transition-colors"
              >
                Accept
              </button>
            </form>
          </div>

          <button onClick={handleLogout} className="mt-8 text-xs text-slate-500 hover:text-slate-300 flex items-center gap-1 mx-auto">
            <LogOut className="w-3.5 h-3.5" /> Log Out
          </button>
        </div>

        {/* Create Partnership Modal */}
        {showCreatePartModal && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="w-full max-w-md bg-[#171e26] border border-[#26303d] rounded-2xl p-6 shadow-2xl">
              <h3 className="text-lg font-bold text-white mb-4">Create Partnership</h3>
              <form onSubmit={handleCreatePartnership} className="space-y-4">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Partnership Name</label>
                  <input
                    type="text"
                    required
                    value={partName}
                    onChange={(e) => setPartName(e.target.value)}
                    className="w-full bg-[#0f1419] border border-[#26303d] rounded-lg px-3 py-2 text-sm text-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Partner A Capital (â‚¹)</label>
                    <input
                      type="number"
                      value={capA}
                      onChange={(e) => setCapA(e.target.value)}
                      className="w-full bg-[#0f1419] border border-[#26303d] rounded-lg px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Partner B Capital (â‚¹)</label>
                    <input
                      type="number"
                      value={capB}
                      onChange={(e) => setCapB(e.target.value)}
                      className="w-full bg-[#0f1419] border border-[#26303d] rounded-lg px-3 py-2 text-sm text-white"
                    />
                  </div>
                </div>
                <div className="text-xs text-slate-400 bg-[#0f1419] p-3 rounded-lg border border-[#26303d]/60">
                  Default split: 50.00% / 50.00% â€¢ Total initial: â‚¹{(parseFloat(capA) || 0) + (parseFloat(capB) || 0)}
                </div>
                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCreatePartModal(false)}
                    className="flex-1 py-2 rounded-lg bg-[#26303d] text-slate-300 text-sm hover:bg-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2 rounded-lg bg-teal-600/90 text-slate-50 font-semibold text-sm hover:bg-teal-500/90"
                  >
                    Create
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

  return (
    <div className="min-h-screen bg-[#0f1419] text-slate-100 flex flex-col font-sans">
      {/* Top Header */}
      <header className="border-b border-[#26303d] bg-[#171e26]/80 backdrop-blur sticky top-0 z-40 px-6 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-teal-500/10 border border-teal-500/25 flex items-center justify-center text-teal-300 font-bold">
              TS
            </div>
            <div>
              <span className="font-bold text-base tracking-tight text-white block">TradeSync</span>
              <span className="text-[10px] text-teal-300 uppercase tracking-widest font-semibold">
                {dashboard?.partnership_name}
              </span>
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav className="hidden md:flex items-center gap-1 bg-[#0f1419] p-1 rounded-xl border border-[#26303d]">
            <button
              onClick={() => setActiveTab("dashboard")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                activeTab === "dashboard" ? "bg-[#171e26] text-white shadow-sm" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Dashboard
            </button>
            <button
              onClick={() => setActiveTab("journal")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                activeTab === "journal" ? "bg-[#171e26] text-white shadow-sm" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Journal ({dailyPnLs.length})
            </button>
            <button
              onClick={() => setActiveTab("approvals")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all relative ${
                activeTab === "approvals" ? "bg-[#171e26] text-white shadow-sm" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Approvals
              {approvals.length > 0 && (
                <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-amber-400/20 text-amber-200/80 text-[10px] font-bold">
                  {approvals.length}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab("ledger")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                activeTab === "ledger" ? "bg-[#171e26] text-white shadow-sm" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Ledger ({ledger.length})
            </button>
          </nav>
        </div>

        {/* Header Right Actions */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => activePartnershipId && loadData(activePartnershipId)}
            title="Refresh Data"
            className="p-2 rounded-lg bg-[#0f1419] border border-[#26303d] text-slate-400 hover:text-white transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin text-teal-300" : ""}`} />
          </button>

          <button
            onClick={() => setShowInviteModal(true)}
            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0f1419] border border-[#26303d] hover:border-slate-500 text-xs font-medium text-slate-300 transition-colors"
          >
            <Users className="w-3.5 h-3.5 text-sky-400" />
            <span>Invite Partner</span>
          </button>

          <button
            onClick={() => {
              if (dashboard?.partner_balances?.length) {
                setCapMemberId(dashboard.partner_balances[0].user_id);
              }
              setShowCapitalModal(true);
            }}
            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0f1419] border border-[#26303d] hover:border-slate-500 text-xs font-medium text-slate-300 transition-colors"
          >
            <Wallet className="w-3.5 h-3.5 text-indigo-300/85" />
            <span>Capital</span>
          </button>

          <button
            onClick={() => setShowQuickModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-teal-600/90 hover:bg-teal-500/90 text-slate-50 text-xs font-bold transition-all shadow-md shadow-teal-900/25"
          >
            <PlusCircle className="w-4 h-4" />
            <span>+ Daily P&L</span>
          </button>

          {/* User Profile Badge */}
          <div className="flex items-center gap-2 pl-2 border-l border-[#26303d]">
            <div className="w-7 h-7 rounded-full bg-slate-700 flex items-center justify-center text-xs font-semibold text-white">
              {user.display_name.charAt(0).toUpperCase()}
            </div>
            <span className="hidden lg:inline text-xs font-medium text-slate-300">{user.display_name}</span>
            <button
              onClick={handleLogout}
              title="Sign Out"
              className="text-slate-500 hover:text-slate-300 transition-colors p-1"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Alerts / Feedback */}
        {actionSuccess && (
          <div className="p-3.5 rounded-xl bg-teal-500/10 border border-teal-500/25 text-emerald-300 text-xs flex items-center justify-between shadow-lg">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-teal-300" />
              <span className="font-medium">{actionSuccess}</span>
            </div>
            <button onClick={() => setActionSuccess(null)} className="text-teal-300 hover:text-white font-bold ml-2">âœ•</button>
          </div>
        )}
        {actionError && (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-400/20 text-rose-300 text-xs flex items-center justify-between shadow-lg">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-300/90" />
              <span className="font-medium">{actionError}</span>
            </div>
            <button onClick={() => setActionError(null)} className="text-rose-300/90 hover:text-white font-bold ml-2">âœ•</button>
          </div>
        )}

        {/* Tab 1: Dashboard Overview */}
        {activeTab === "dashboard" && (
          <div className="space-y-6">
            {/* Top Stat Cards */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              <div className="bg-[#171e26] border border-[#26303d] rounded-xl p-4">
                <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block mb-1">
                  Recorded Equity
                </span>
                <span className="text-2xl font-bold text-white tracking-tight">
                  â‚¹{dashboard?.recorded_equity}
                </span>
                <span className="text-[10px] text-slate-500 block mt-1">Sum of member balances</span>
              </div>

              <div className="bg-[#171e26] border border-[#26303d] rounded-xl p-4">
                <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block mb-1">
                  Net Trading P&L
                </span>
                <span className={`text-2xl font-bold tracking-tight ${isPositive ? "text-teal-300" : "text-rose-300/90"}`}>
                  {isPositive ? "+" : ""}â‚¹{dashboard?.net_pnl}
                </span>
                <span className="text-[10px] text-slate-500 block mt-1">Approved trading total</span>
              </div>

              <div className="bg-[#171e26] border border-[#26303d] rounded-xl p-4">
                <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block mb-1">
                  Gross Profit
                </span>
                <span className="text-xl font-bold text-teal-300 tracking-tight">
                  â‚¹{dashboard?.gross_profit}
                </span>
                <span className="text-[10px] text-slate-500 block mt-1">Winning trades</span>
              </div>

              <div className="bg-[#171e26] border border-[#26303d] rounded-xl p-4">
                <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block mb-1">
                  Gross Loss
                </span>
                <span className="text-xl font-bold text-rose-300/90 tracking-tight">
                  â‚¹{dashboard?.gross_loss}
                </span>
                <span className="text-[10px] text-slate-500 block mt-1">Losing trades</span>
              </div>

              <div className="bg-[#171e26] border border-[#26303d] rounded-xl p-4">
                <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block mb-1">
                  Broker Charges
                </span>
                <span className="text-xl font-bold text-amber-200/85 tracking-tight">
                  â‚¹{dashboard?.charges}
                </span>
                <span className="text-[10px] text-slate-500 block mt-1">Itemized fees</span>
              </div>

              <div className="bg-[#171e26] border border-[#26303d] rounded-xl p-4">
                <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block mb-1">
                  Withdrawals
                </span>
                <span className="text-xl font-bold text-indigo-300/85 tracking-tight">
                  â‚¹{dashboard?.withdrawals}
                </span>
                <span className="text-[10px] text-slate-500 block mt-1">Capital outflows</span>
              </div>
            </div>

            {/* Partner Balance Cards (2 Partners) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {dashboard?.partner_balances?.map((partner, idx) => (
                <div key={partner.user_id} className="bg-[#171e26] border border-[#26303d] rounded-2xl p-5 shadow-lg relative overflow-hidden">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-base text-white">
                        {partner.display_name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-semibold text-white text-base">{partner.display_name}</h4>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-semibold border border-slate-700">
                            Partner {idx === 0 ? "A" : "B"} (50%)
                          </span>
                        </div>
                        <span className="text-xs text-slate-400">{partner.email}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-xs text-slate-400 block">Available Balance</span>
                      <span className="text-2xl font-extrabold text-white">â‚¹{partner.balance}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2 pt-3 border-t border-[#26303d]/80 text-xs text-center">
                    <div className="bg-[#0f1419] p-2.5 rounded-xl border border-[#26303d]/50">
                      <span className="text-[10px] text-slate-400 block mb-0.5">Capital Contributed</span>
                      <span className="font-semibold text-white">â‚¹{partner.total_contributions}</span>
                    </div>
                    <div className="bg-[#0f1419] p-2.5 rounded-xl border border-[#26303d]/50">
                      <span className="text-[10px] text-slate-400 block mb-0.5">Allocated Net P&L</span>
                      <span className={`font-semibold ${parseFloat(partner.allocated_net_pnl) >= 0 ? "text-teal-300" : "text-rose-300/90"}`}>
                        {parseFloat(partner.allocated_net_pnl) >= 0 ? "+" : ""}â‚¹{partner.allocated_net_pnl}
                      </span>
                    </div>
                    <div className="bg-[#0f1419] p-2.5 rounded-xl border border-[#26303d]/50">
                      <span className="text-[10px] text-slate-400 block mb-0.5">Withdrawals</span>
                      <span className="font-semibold text-indigo-200/85">â‚¹{partner.withdrawals}</span>
                    </div>
                    <div className="bg-[#0f1419] p-2.5 rounded-xl border border-[#26303d]/50">
                      <span className="text-[10px] text-slate-400 block mb-0.5">Charges Borne</span>
                      <span className="font-semibold text-amber-200/80">â‚¹{partner.allocated_charges}</span>
                    </div>
                  </div>

                  {/* Edit Option for Opening Capital */}
                  <div className="mt-3.5 pt-2.5 border-t border-[#26303d]/60 flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">Opening term: â‚¹{partner.opening_capital}</span>
                    <button
                      onClick={() => {
                        if (dashboard?.partner_balances?.length >= 2) {
                          setEditCapA(dashboard.partner_balances[0].opening_capital);
                          setEditCapB(dashboard.partner_balances[1].opening_capital);
                        }
                        setShowEditAgreementModal(true);
                      }}
                      className="px-2 py-1 rounded bg-[#0f1419] hover:bg-slate-800 text-slate-300 border border-[#26303d] flex items-center gap-1 font-medium transition-colors"
                    >
                      <Edit2 className="w-3 h-3 text-teal-300" />
                      <span>Edit Terms / Initial Capital</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Pending Approvals Queue Banner with EDIT & CANCEL options */}
            {approvals.length > 0 && (
              <div className="bg-amber-500/[0.06] border border-amber-400/20 rounded-2xl p-5 shadow-lg">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-amber-200/85" />
                    <h3 className="font-bold text-white text-sm">
                      Pending Approvals & Submissions ({approvals.length})
                    </h3>
                  </div>
                  <button
                    onClick={() => setActiveTab("approvals")}
                    className="text-xs text-amber-200/80 hover:text-amber-200 underline font-medium"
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
                        className="bg-[#171e26] border border-[#26303d] rounded-xl p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-white uppercase bg-slate-800 px-2 py-0.5 rounded border border-slate-700">
                              {app.source_type.replace("_", " ")}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              submitted by <strong className="text-slate-200">{app.submitter_name}</strong>
                              {isSelf && <span className="ml-1 text-teal-300 font-semibold">(You)</span>}
                            </span>
                          </div>
                          <div className="text-xs text-slate-300 mt-1">
                            {app.source_type === "daily_pnl" && (
                              <span>
                                Date: {app.details.trading_date} â€¢ Net P&L:{" "}
                                <strong className={parseFloat(app.details.net_pnl || "0") >= 0 ? "text-teal-300" : "text-rose-300/90"}>
                                  â‚¹{app.details.net_pnl}
                                </strong>{" "}
                                (Profit: â‚¹{app.details.gross_profit}, Loss: â‚¹{app.details.gross_loss}, Charges: â‚¹{app.details.charges})
                              </span>
                            )}
                            {app.source_type === "capital_transaction" && (
                              <span>
                                {app.details.kind}: <strong className="text-white text-sm">â‚¹{app.details.amount}</strong> on {app.details.transaction_date}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Actions: Edit / Cancel if self, Approve / Reject if partner */}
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
                                  className="px-2.5 py-1.5 rounded-lg bg-[#26303d] hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1 border border-slate-600 transition-colors"
                                >
                                  <Edit2 className="w-3.5 h-3.5 text-sky-400" />
                                  <span>Edit Amount</span>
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
                                className="px-2.5 py-1.5 rounded-lg bg-rose-500/12 hover:bg-rose-500/30 text-rose-300 text-xs font-semibold flex items-center gap-1 border border-rose-400/20 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Cancel / Delete</span>
                              </button>
                            </div>
                          ) : (
                            <>
                              <button
                                onClick={() => handleApprove(app.id)}
                                className="px-3.5 py-1.5 rounded-lg bg-teal-600/90 hover:bg-teal-500/90 text-slate-50 text-xs font-bold transition-colors"
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => handleReject(app.id)}
                                className="px-3.5 py-1.5 rounded-lg bg-rose-500/12 hover:bg-rose-500/30 text-rose-300 text-xs font-semibold border border-rose-400/20 transition-colors"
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
            <div className="bg-[#171e26] border border-[#26303d] rounded-2xl p-5 shadow-lg">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-white text-base">Recent Daily Records</h3>
                <button
                  onClick={() => setActiveTab("journal")}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  View Full Journal
                </button>
              </div>

              {dailyPnLs.length === 0 ? (
                <div className="text-center py-8 text-slate-400 text-xs">
                  No trading days recorded yet. Click <strong className="text-teal-300">+ Daily P&L</strong> to record your first trading session.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#26303d] text-slate-400 uppercase text-[10px]">
                        <th className="pb-2.5">Date</th>
                        <th className="pb-2.5">Mode</th>
                        <th className="pb-2.5">Gross Profit</th>
                        <th className="pb-2.5">Gross Loss</th>
                        <th className="pb-2.5">Charges</th>
                        <th className="pb-2.5">Net P&L</th>
                        <th className="pb-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#26303d]/50">
                      {dailyPnLs.slice(0, 5).map((d) => (
                        <tr key={d.id} className="hover:bg-slate-800/20">
                          <td className="py-3 font-semibold text-white">{d.trading_date}</td>
                          <td className="py-3 capitalize text-slate-300">{d.source_mode}</td>
                          <td className="py-3 text-teal-300 font-semibold">â‚¹{d.gross_profit}</td>
                          <td className="py-3 text-rose-300/90 font-semibold">â‚¹{d.gross_loss}</td>
                          <td className="py-3 text-amber-200/80">â‚¹{d.charges}</td>
                          <td className={`py-3 font-bold ${parseFloat(d.net_pnl) >= 0 ? "text-teal-300" : "text-rose-300/90"}`}>
                            {parseFloat(d.net_pnl) >= 0 ? "+" : ""}â‚¹{d.net_pnl}
                          </td>
                          <td className="py-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                                d.status === "approved"
                                  ? "bg-emerald-500/20 text-emerald-300 border border-teal-500/25"
                                  : d.status === "pending_approval"
                                  ? "bg-amber-500/20 text-amber-200/80 border border-amber-400/20"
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
          <div className="bg-[#171e26] border border-[#26303d] rounded-2xl p-6 shadow-lg">
            <h3 className="font-bold text-white text-lg mb-4">Trading Journal & Daily P&L</h3>
            {dailyPnLs.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-sm">No records found.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#26303d] text-slate-400 uppercase text-[10px]">
                      <th className="pb-3">Date</th>
                      <th className="pb-3">Source</th>
                      <th className="pb-3">Gross Profit</th>
                      <th className="pb-3">Gross Loss</th>
                      <th className="pb-3">Charges</th>
                      <th className="pb-3">Net P&L</th>
                      <th className="pb-3">Partner A Share</th>
                      <th className="pb-3">Partner B Share</th>
                      <th className="pb-3">Status</th>
                      <th className="pb-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#26303d]/50">
                    {dailyPnLs.map((d) => {
                      const half = (parseFloat(d.net_pnl) * 0.5).toFixed(2);
                      const isOwner = d.submitted_by_id === user.id;
                      const canDelete = isOwner && d.status === "pending_approval";
                      return (
                        <tr key={d.id} className="hover:bg-slate-800/30">
                          <td className="py-3.5 font-semibold text-white">{d.trading_date}</td>
                          <td className="py-3.5 capitalize text-slate-300">{d.source_mode}</td>
                          <td className="py-3.5 text-teal-300 font-semibold">â‚¹{d.gross_profit}</td>
                          <td className="py-3.5 text-rose-300/90 font-semibold">â‚¹{d.gross_loss}</td>
                          <td className="py-3.5 text-amber-200/80">â‚¹{d.charges}</td>
                          <td className={`py-3.5 font-bold ${parseFloat(d.net_pnl) >= 0 ? "text-teal-300" : "text-rose-300/90"}`}>
                            {parseFloat(d.net_pnl) >= 0 ? "+" : ""}â‚¹{d.net_pnl}
                          </td>
                          <td className="py-3.5 text-slate-300">â‚¹{half}</td>
                          <td className="py-3.5 text-slate-300">â‚¹{half}</td>
                          <td className="py-3.5">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase ${
                                d.status === "approved"
                                  ? "bg-emerald-500/20 text-emerald-300 border border-teal-500/25"
                                  : "bg-amber-500/20 text-amber-200/80 border border-amber-400/20"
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
                                className="p-1 rounded bg-rose-500/10 text-rose-300/90 hover:bg-rose-500/12 border border-rose-500/20"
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
          <div className="bg-[#171e26] border border-[#26303d] rounded-2xl p-6 shadow-lg space-y-4">
            <h3 className="font-bold text-white text-lg">Approvals & Pending Queue</h3>
            {approvals.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-sm">
                No pending approval requests. Everything is up to date!
              </div>
            ) : (
              <div className="space-y-3">
                {approvals.map((app) => {
                  const isSelf = app.submitter_id === user.id;
                  return (
                    <div
                      key={app.id}
                      className="bg-[#0f1419] border border-[#26303d] rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs font-bold text-white uppercase bg-slate-800 px-2 py-0.5 rounded border border-slate-700">
                            {app.source_type.replace("_", " ")}
                          </span>
                          <span className="text-xs text-slate-400">
                            Submitted by <strong className="text-slate-200">{app.submitter_name}</strong>
                            {isSelf && <span className="ml-1 text-teal-300 font-semibold">(You)</span>}
                          </span>
                        </div>
                        <div className="text-xs text-slate-300 space-y-0.5">
                          {app.source_type === "daily_pnl" && (
                            <div>
                              Trading Date: <strong>{app.details.trading_date}</strong> â€¢ Gross Profit: â‚¹{app.details.gross_profit} â€¢ Gross Loss: â‚¹{app.details.gross_loss} â€¢ Charges: â‚¹{app.details.charges} â€¢ Net:{" "}
                              <strong className={parseFloat(app.details.net_pnl || "0") >= 0 ? "text-teal-300" : "text-rose-300/90"}>
                                â‚¹{app.details.net_pnl}
                              </strong>
                            </div>
                          )}
                          {app.source_type === "capital_transaction" && (
                            <div>
                              Transaction: <strong>{app.details.kind}</strong> of <strong className="text-white text-sm">â‚¹{app.details.amount}</strong> on {app.details.transaction_date}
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
                                className="px-3 py-1.5 rounded-lg bg-[#171e26] hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 border border-slate-600 transition-colors"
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
                              className="px-3 py-1.5 rounded-lg bg-rose-500/12 hover:bg-rose-500/30 text-rose-300 text-xs font-semibold flex items-center gap-1.5 border border-rose-400/20 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Cancel</span>
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              onClick={() => handleApprove(app.id)}
                              className="flex-1 sm:flex-none px-4 py-2 rounded-lg bg-teal-600/90 hover:bg-teal-500/90 text-slate-50 text-xs font-bold transition-colors"
                            >
                              Approve & Post
                            </button>
                            <button
                              onClick={() => handleReject(app.id)}
                              className="flex-1 sm:flex-none px-4 py-2 rounded-lg bg-rose-500/12 hover:bg-rose-500/30 text-rose-300 text-xs font-semibold border border-rose-400/20 transition-colors"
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
            )}
          </div>
        )}

        {/* Tab 4: Ledger & Double-Entry */}
        {activeTab === "ledger" && (
          <div className="bg-[#171e26] border border-[#26303d] rounded-2xl p-6 shadow-lg space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-white text-lg">General Ledger (Double-Entry)</h3>
                <p className="text-xs text-slate-400">Strictly balanced debits and credits posted only after mutual approval.</p>
              </div>
            </div>

            {ledger.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-sm">No ledger entries posted yet.</div>
            ) : (
              <div className="space-y-4">
                {ledger.map((tx) => (
                  <div key={tx.id} className="bg-[#0f1419] border border-[#26303d] rounded-xl p-4">
                    <div className="flex items-center justify-between border-b border-[#26303d] pb-2 mb-3">
                      <div>
                        <span className="text-xs font-bold text-white">{tx.description}</span>
                        <span className="text-[11px] text-slate-400 block">Effective Date: {tx.effective_date}</span>
                      </div>
                      <span className="text-[10px] uppercase font-semibold text-teal-300 bg-teal-500/10 px-2 py-0.5 rounded border border-teal-500/25">
                        {tx.source_type}
                      </span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs mb-3">
                        <thead>
                          <tr className="text-slate-400 uppercase text-[10px]">
                            <th className="pb-1">Account</th>
                            <th className="pb-1">Type</th>
                            <th className="pb-1 text-right">Debit (â‚¹)</th>
                            <th className="pb-1 text-right">Credit (â‚¹)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#26303d]/40">
                          {tx.entries.map((e) => (
                            <tr key={e.id}>
                              <td className="py-1.5 font-medium text-white">{e.account_name}</td>
                              <td className="py-1.5 text-slate-400">{e.account_type}</td>
                              <td className="py-1.5 text-right font-mono text-slate-200">{parseFloat(e.debit) > 0 ? e.debit : "-"}</td>
                              <td className="py-1.5 text-right font-mono text-slate-200">{parseFloat(e.credit) > 0 ? e.credit : "-"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {tx.allocations?.length > 0 && (
                      <div className="pt-2 border-t border-[#26303d]/40 text-[11px] text-slate-400 flex items-center gap-4">
                        <span className="font-semibold text-slate-300">Partner Allocations:</span>
                        {tx.allocations.map((a, i) => (
                          <span key={i} className="bg-[#171e26] px-2 py-0.5 rounded border border-[#26303d]">
                            Partner {i === 0 ? "A" : "B"}: <strong className="text-white">â‚¹{a.net_amount}</strong>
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
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-lg bg-[#171e26] border border-[#26303d] rounded-2xl p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-white mb-1">Quick Daily P&L Entry</h3>
            <p className="text-xs text-slate-400 mb-4">Enter realized summary for the trading session.</p>

            <form onSubmit={handleQuickPnLSubmit} className="space-y-4">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Trading Date</label>
                <input
                  type="date"
                  required
                  value={tradingDate}
                  onChange={(e) => setTradingDate(e.target.value)}
                  className="w-full bg-[#0f1419] border border-[#26303d] rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Gross Profit (â‚¹)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={grossProfit}
                    onChange={(e) => setGrossProfit(e.target.value)}
                    className="w-full bg-[#0f1419] border border-[#26303d] rounded-lg px-3 py-2 text-sm text-teal-300 font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Gross Loss (â‚¹)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={grossLoss}
                    onChange={(e) => setGrossLoss(e.target.value)}
                    className="w-full bg-[#0f1419] border border-[#26303d] rounded-lg px-3 py-2 text-sm text-rose-300/90 font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Charges (â‚¹)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={charges}
                    onChange={(e) => setCharges(e.target.value)}
                    className="w-full bg-[#0f1419] border border-[#26303d] rounded-lg px-3 py-2 text-sm text-amber-200/80 font-bold"
                  />
                </div>
              </div>

              {/* Live Preview Box */}
              <div className="bg-[#0f1419] border border-[#26303d] rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Calculated Net P&L:</span>
                  <span className={`font-bold text-sm ${previewNet >= 0 ? "text-teal-300" : "text-rose-300/90"}`}>
                    {previewNet >= 0 ? "+" : ""}â‚¹{previewNet.toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-400 pt-1 border-t border-[#26303d]/60">
                  <span>Partner A Share (50%): <strong className="text-white">â‚¹{previewShareA}</strong></span>
                  <span>Partner B Share (50%): <strong className="text-white">â‚¹{previewShareB}</strong></span>
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">Notes / Trade Context (Optional)</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Nifty expiry expiry day trades..."
                  className="w-full bg-[#0f1419] border border-[#26303d] rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500"
                ></textarea>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowQuickModal(false)}
                  className="flex-1 py-2.5 rounded-lg bg-[#26303d] text-slate-300 text-xs font-semibold hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-lg bg-teal-600/90 text-slate-50 text-xs font-bold hover:bg-teal-500/90 transition-colors"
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
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-md bg-[#171e26] border border-[#26303d] rounded-2xl p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-white mb-1">Capital Transaction</h3>
            <p className="text-xs text-slate-400 mb-4">Record partner deposits or withdrawals.</p>

            <form onSubmit={handleCapitalSubmit} className="space-y-4">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Partner</label>
                <select
                  value={capMemberId}
                  onChange={(e) => setCapMemberId(e.target.value)}
                  className="w-full bg-[#0f1419] border border-[#26303d] rounded-lg px-3 py-2 text-sm text-white"
                >
                  {dashboard?.partner_balances?.map((p) => (
                    <option key={p.user_id} value={p.user_id}>
                      {p.display_name} (Current Balance: â‚¹{p.balance})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Kind</label>
                  <select
                    value={capKind}
                    onChange={(e) => setCapKind(e.target.value as any)}
                    className="w-full bg-[#0f1419] border border-[#26303d] rounded-lg px-3 py-2 text-sm text-white"
                  >
                    <option value="DEPOSIT">Deposit</option>
                    <option value="WITHDRAWAL">Withdrawal</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Amount (â‚¹)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={capAmount}
                    onChange={(e) => setCapAmount(e.target.value)}
                    className="w-full bg-[#0f1419] border border-[#26303d] rounded-lg px-3 py-2 text-sm text-white font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">Notes / Reference</label>
                <input
                  type="text"
                  value={capNotes}
                  onChange={(e) => setCapNotes(e.target.value)}
                  placeholder="e.g. Bank transfer ref..."
                  className="w-full bg-[#0f1419] border border-[#26303d] rounded-lg px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCapitalModal(false)}
                  className="flex-1 py-2 rounded-lg bg-[#26303d] text-slate-300 text-xs hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-lg bg-indigo-600/85 text-white text-xs font-bold hover:bg-indigo-500/85"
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
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-md bg-[#171e26] border border-[#26303d] rounded-2xl p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-white mb-1">Edit Pending Capital Transaction</h3>
            <p className="text-xs text-slate-400 mb-4">Adjust the amount or type before your partner reviews it.</p>

            <form onSubmit={handleUpdateCapital} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Kind</label>
                  <select
                    value={editingCapTx.kind}
                    onChange={(e) => setEditingCapTx({ ...editingCapTx, kind: e.target.value as any })}
                    className="w-full bg-[#0f1419] border border-[#26303d] rounded-lg px-3 py-2 text-sm text-white"
                  >
                    <option value="DEPOSIT">Deposit</option>
                    <option value="WITHDRAWAL">Withdrawal</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Amount (â‚¹)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={editingCapTx.amount}
                    onChange={(e) => setEditingCapTx({ ...editingCapTx, amount: e.target.value })}
                    className="w-full bg-[#0f1419] border border-[#26303d] rounded-lg px-3 py-2 text-sm text-white font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">Notes / Reason for Edit</label>
                <input
                  type="text"
                  value={editingCapTx.notes}
                  onChange={(e) => setEditingCapTx({ ...editingCapTx, notes: e.target.value })}
                  placeholder="e.g. Corrected amount..."
                  className="w-full bg-[#0f1419] border border-[#26303d] rounded-lg px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => { setShowEditCapitalModal(false); setEditingCapTx(null); }}
                  className="flex-1 py-2 rounded-lg bg-[#26303d] text-slate-300 text-xs hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-lg bg-sky-600/85 text-white text-xs font-bold hover:bg-sky-500/85"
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
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-md bg-[#171e26] border border-[#26303d] rounded-2xl p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-white mb-1">Edit Initial Capital Terms</h3>
            <p className="text-xs text-slate-400 mb-4">
              Correct opening contributions if you haven't given any money yet or typed the wrong amount.
            </p>

            <form onSubmit={handleUpdateAgreementCapital} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Partner A Capital (â‚¹)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={editCapA}
                    onChange={(e) => setEditCapA(e.target.value)}
                    className="w-full bg-[#0f1419] border border-[#26303d] rounded-lg px-3 py-2 text-sm text-white font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Partner B Capital (â‚¹)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={editCapB}
                    onChange={(e) => setEditCapB(e.target.value)}
                    className="w-full bg-[#0f1419] border border-[#26303d] rounded-lg px-3 py-2 text-sm text-white font-bold"
                  />
                </div>
              </div>

              <div className="p-3 bg-[#0f1419] rounded-xl border border-[#26303d] text-xs text-slate-400">
                New Total Initial Capital: <strong className="text-white">â‚¹{(parseFloat(editCapA) || 0) + (parseFloat(editCapB) || 0)}</strong>. The double-entry general ledger will be automatically updated to reflect this adjustment.
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEditAgreementModal(false)}
                  className="flex-1 py-2 rounded-lg bg-[#26303d] text-slate-300 text-xs hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-lg bg-teal-600/90 text-slate-50 text-xs font-bold hover:bg-teal-500/90"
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
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-md bg-[#171e26] border border-[#26303d] rounded-2xl p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-white mb-1">Invite Second Partner</h3>
            <p className="text-xs text-slate-400 mb-4">Generate a secure single-use invitation token.</p>

            <form onSubmit={handleSendInvite} className="space-y-4">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Partner Email</label>
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="partner2@example.com"
                  className="w-full bg-[#0f1419] border border-[#26303d] rounded-lg px-3 py-2 text-sm text-white"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-sky-600/85 hover:bg-sky-500/85 text-[#0f1419] font-bold text-xs"
              >
                Generate Invitation Token
              </button>
            </form>

            {generatedInviteToken && (
              <div className="mt-4 p-3 rounded-xl bg-[#0f1419] border border-[#26303d] space-y-2">
                <span className="text-[11px] text-slate-400 block font-semibold">Share this single-use token:</span>
                <div className="p-2 bg-slate-900 rounded font-mono text-xs text-teal-300 break-all select-all">
                  {generatedInviteToken}
                </div>
                <p className="text-[10px] text-slate-500">Your partner can paste this token to join the partnership.</p>
              </div>
            )}

            <button
              onClick={() => { setShowInviteModal(false); setGeneratedInviteToken(null); }}
              className="w-full mt-4 py-2 rounded-lg bg-[#26303d] text-slate-300 text-xs hover:bg-slate-700"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
